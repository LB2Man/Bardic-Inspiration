// Keep YouTube effects separate from the board's music player.
const effectTabs=new Map();
const externalEffect=t=>t.type==='effect'&&t.src==='youtube';
function closeEffect(id){
 const tab=effectTabs.get(id);
 effectTabs.delete(id);
 if(tab&&!tab.closed)tab.close()
}
function toggleEffectTab(t){
 if(effectTabs.get(t.id)&&!effectTabs.get(t.id).closed){
  closeEffect(t.id)
 }else{
  const link=new URL('https://www.youtube.com/watch');
  link.searchParams.set('v',t.ytid);
  if(t.start)link.searchParams.set('t',t.start+'s');
  link.searchParams.set('autoplay','1');
  const tab=window.open('about:blank','_blank');
  if(!tab){notify('Allow pop-ups for Bardic Inspiration to open YouTube effects.');return}
  tab.opener=null;
  tab.location.replace(link.href);
  effectTabs.set(t.id,tab)
 }
 renderPlayback()
}
function checkEffectTabs(){
 let changed=false;
 for(const [id,tab] of effectTabs)if(tab.closed){effectTabs.delete(id);changed=true}
 if(changed)renderPlayback()
}
window.addEventListener('focus',checkEffectTabs);
setInterval(checkEffectTabs,700);
S.folders??=[]
const folderById=id=>S.folders.find(f=>f.id===id)
const inView=t=>t.type==='music'&&(!S.view||(t.folder||'none')===S.view)
const visibleMusic=()=>S.tracks.filter(inView)
function fillFolders(select,value,browse){
 const options=browse?[new Option('All music','')]:[]
 options.push(new Option('Unfiled',browse?'none':''))
 for(const f of S.folders)options.push(new Option(f.name,f.id))
 if(!browse)options.push(new Option('＋ New folder','new'))
 select.replaceChildren(...options)
 select.value=value||''
}
const linkDetails=$('#linkDetails'),nickname=$('#nickname'),linkFolder=$('#linkFolder')
function showLinkDetails(){
 linkDetails.hidden=!$('#url').value.trim()
 if(linkDetails.hidden)nickname.value=''
 linkFolder.parentElement.hidden=$('#kind').value!=='music'
}
$('#url').addEventListener('input',showLinkDetails)
$('#kind').addEventListener('change',showLinkDetails)
linkFolder.onchange=()=>{
 if(linkFolder.value==='new'){
  linkFolder.value=folderById(S.view)?.id||''
  openFolderDialog(null)
  return
 }
 S.view=linkFolder.value||'none'
 save();draw()
}
function drawFolders(){
 fillFolders(linkFolder,folderById(S.view)?.id,false)
 showLinkDetails()
 $('#folders').hidden=false
 fillFolders($('#folderView'),S.view,true)
 $('#folderEdit').hidden=!folderById(S.view)
}
let folderTarget,fromTrack
function openFolderDialog(target,fromEdit=false){
 folderTarget=target;fromTrack=fromEdit
 $('#folderHeading').textContent=target?'Edit folder':'New folder'
 $('#folderSubmit').textContent=target?'Save':'Create'
 $('#folderDelete').hidden=!target
 $('#folderError').textContent=''
 $('#folderName').value=target?.name||''
 $('#folderDialog').showModal()
 $('#folderName').select()
}
$('#folderNew').onclick=()=>openFolderDialog(null)
$('#folderEdit').onclick=()=>openFolderDialog(folderById(S.view))
$('#folderCancel').onclick=()=>$('#folderDialog').close()
$('#folderView').onchange=e=>{S.view=e.target.value;save();draw()}
$('#trackFolder').onchange=e=>{
 if(e.target.value==='new'){
  e.target.value=editing.folder||''
  openFolderDialog(null,true)
 }
}
$('#folderForm').onsubmit=e=>{
 e.preventDefault()
 const name=$('#folderName').value.trim()
 if(!name||['all music','unfiled'].includes(name.toLowerCase())||S.folders.some(f=>f!==folderTarget&&f.name.toLowerCase()===name.toLowerCase())){
  $('#folderError').textContent='Choose a unique folder name.';return
 }
 const f=folderTarget||{id:uid()}
 f.name=name
 if(!folderTarget)S.folders.push(f)
 if(fromTrack)fillFolders($('#trackFolder'),f.id,false)
 else S.view=f.id
 $('#folderDialog').close();save();draw()
}
function askDelete(title,description,action){
 const dialog=document.createElement('dialog')
 dialog.id='decision'
 dialog.setAttribute('aria-labelledby','decisionTitle')
 dialog.setAttribute('aria-describedby','decisionText')
 dialog.innerHTML=`<form method="dialog">
 <h2 id="decisionTitle"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M9 6V3h6v3M5 6l1 14q0 1 1 1h10q1 0 1-1l1-14M10 10v7m4-7v7"/></svg><span></span></h2>
 <p id="decisionText"></p>
 <footer><button autofocus value="cancel">Cancel</button><button value="delete"></button></footer>
 </form>`
 dialog.querySelector('span').textContent=title
 dialog.querySelector('p').textContent=description
 dialog.querySelector('[value="delete"]').textContent=action
 document.body.append(dialog)
 return new Promise(resolve=>{
  dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue==='delete')}
  dialog.showModal()
 })
}
$('#folderDelete').onclick=async()=>{
 const f=folderTarget
 if(!f||!await askDelete('Delete folder?', '“'+f.name+'” will be removed. Its music will move to Unfiled.', 'Delete folder'))return
 for(const t of items('music'))if(t.folder===f.id)delete t.folder
 S.folders=S.folders.filter(x=>x!==f);S.view=''
 $('#folderDialog').close();save();draw()
}
let dragging=false;
function draw(){
 if(dragging)return;
 drawFolders();
 if($('#clearLibrary'))$('#clearLibrary').hidden=!S.tracks.length&&!S.folders.length;
 for(const k of ['music','effect']){
  const rows=k==='music'?visibleMusic():items(k)
  $('#'+k).innerHTML=rows.map(t=>'<article><button data-play="'+t.id+'">'+esc(t.title)+'</button>'+(k==='music'&&rows.length>1?'<button class="grip" title="Drag or use arrow keys to reorder" aria-label="Move '+esc(t.title)+'" data-move="'+t.id+'">⠿</button>':'')+'<button aria-label="Edit '+esc(t.title)+'" data-edit="'+t.id+'">Edit</button></article>').join('')
 }
 $('#guide').hidden=!!visibleMusic().length;
 $('#guide').textContent=S.view?'Add music above or move a track here from All music using Edit.':'Upload a song or add a YouTube link above.'
 $('#tip').textContent=items('effect').some(externalEffect)?'YouTube effects open in a new tab. Close that tab to stop the sound.':items('effect').length?'Click an effect to play it over music. Click again to stop it.':'Choose Sound effects above, then upload a file or add a link.'
 $('#fade').value=S.seconds;$('#volume').value=S.master;renderPlayback()
}
function renderPlayback(){
 const t=current()
 $('#stop').hidden=!live.size&&!effectTabs.size;$('#player').hidden=!t
 if(t){
 $('#now').textContent=t.title;$('#loop').checked=t.loop
 $('#toggle').textContent=music&&!music.paused?'Pause':'Play'
 }
 $$('[data-play]').forEach(b=>{let v=active(b.dataset.play)||effectTabs.get(b.dataset.play);b.setAttribute('aria-pressed',!!v&&!v.paused);let sound=track(b.dataset.play);if(sound.type==='effect')b.textContent=(externalEffect(sound)?(v?'Close tab  |  ':'YouTube ↗  '):(v?'Stop  |  ':''))+sound.title})
 progress()
}
function progress(){
 const d=current()?.duration||0,n=position()
 $('#time').textContent=fmt(n)+' / '+fmt(d)
 if(!$('#seek').matches(':active'))$('#seek').value=d?n/d*1000:0
}
setInterval(()=>{if(music)progress()},250)
function create(type,src,title){return {type,src,title,folder:type==='music'?folderById(S.view)?.id:undefined,id:uid(),loop:type==='music',mode:'one',vol:85}}
function insert(t){
 if(!folderById(t.folder))delete t.folder
 S.tracks.push(t);if(!current()&&t.type==='music')S.current=t.id;save();draw()
}
$('#upload').onclick=()=>$('#files').click()
$('#files').onchange=async e=>{
 const type=$('#kind').value,files=[...e.target.files];e.target.value=''
 const batch=S; for(let file of files){if(batch!==S)break;
 try{let t=create(type,'file',file.name.replace(/\.[^.]+$/,''));t.duration=await fileDuration(file);await fileDB('put',t.id,file);if(batch!==S){await discard([t]);break}insert(t)}
 catch{notify('Could not save '+file.name+'. Check the file format and free space.')}
 }
}
$('#add').onclick=async()=>{
 let raw=$('#url').value.trim(),id=youTubeId(raw)
 if(!id)return notify('Paste a YouTube video link first.')
 const name=nickname.value.trim()
 let t=create($('#kind').value,'youtube',name||'YouTube - '+id)
 t.ytid=id;t.start=timeCode(raw);$('#url').value='';nickname.value='';insert(t)
 $('#url').focus()
 if(name)return
 let title=await fetchTitle(id);if(title&&track(t.id)&&t.title==='YouTube - '+id){t.title=title;save();draw()}
}
nickname.onkeydown=$('#url').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#add').click()}
$('#toggle').onclick=toggleMusic;$('#stop').onclick=()=>{for(const id of effectTabs.keys())closeEffect(id);stopAll(true)}
$('#seek').oninput=e=>seekTo(e.target.value*current().duration/1000)
$('#loop').onchange=e=>{let t=current();t.loop=e.target.checked;if(active(t.id))setLoop(active(t.id));save()}
$('#volume').oninput=e=>{S.master=+e.target.value;updateLevels();save()}
$('#fade').onchange=e=>{S.seconds=+e.target.value;save();draw()}
let editing
document.onclick=e=>{
 const {play,edit}=e.target.dataset
 if(play){let t=track(play);if(externalEffect(t))toggleEffectTab(t);else if(t.type==='effect'&&active(play))stopLayer(t,0);else trigger(t)}
 if(edit){editing=track(edit);
 $('#destination').hidden=editing.type!=='music'
 if(editing.type==='music')fillFolders($('#trackFolder'),editing.folder,false)
 $('#repeat').parentElement.hidden=externalEffect(editing);$('#title').value=editing.title;$('#repeat').checked=editing.loop;$('#edit').showModal()}
}
$('#cancel').onclick=()=>$('#edit').close()
$('#save').onclick=()=>{
 if(editing.type==='music'&&(editing.folder||'')!==$('#trackFolder').value){
  editing.folder=$('#trackFolder').value
  notify('Moved to '+(folderById(editing.folder)?.name||'Unfiled'))
 }
 editing.title=$('#title').value.trim()||editing.title;editing.loop=$('#repeat').checked
 if(active(editing.id))setLoop(active(editing.id))
 $('#edit').close();save();draw()
}
$('#remove').onclick=async()=>{
 if(!await askDelete(editing.type==='music'?'Remove track?':'Remove sound effect?', 'Remove “'+editing.title+'” from your library?', 'Remove'))return
 let t=editing;closeEffect(t.id);$('#edit').close();if(changing)cancelChange();stopLayer(t,0)
 S.tracks=S.tracks.filter(x=>x!==t);if(S.current===t.id)S.current=items('music')[0]?.id
 S.history=S.history.filter(id=>id!==t.id)
 const saved=save();draw()
 if(saved)await discard([t])
}
async function discard(tracks){
 try{
  await Promise.all(tracks.filter(t=>t.src==='file').map(t=>{
   if(urls.has(t.id))URL.revokeObjectURL(urls.get(t.id))
   urls.delete(t.id)
   return fileDB('delete',t.id)
  }))
 }catch{notify('Some audio files could not be removed from browser storage.')}
}
if($('#clearLibrary'))$('#clearLibrary').onclick=async()=>{
 if(!await askDelete('Clear library?', 'This will delete all folders, music and sound effects saved in this browser. You can’t undo this.', 'Clear library'))return
 const previous=S
 S={...S,folders:[],view:'',tracks:[],history:[],current:null}
 if(!save()){S=previous;return}
 for(const id of effectTabs.keys())closeEffect(id)
 $('#music').replaceChildren();$('#effect').replaceChildren()
 stopAll(true);draw();await discard(previous.tracks)
}
const list=$('#music')
function saveOrder(){
 const order=[...list.children].map(row=>track(row.querySelector('[data-play]').dataset.play))
 let i=0
 S.tracks=S.tracks.map(t=>inView(t)?order[i++]:t)
 save();draw()
}
function moveRow(row,before){
 const positions=new Map([...list.children].map(r=>[r,r.getBoundingClientRect().top]))
 list.insertBefore(row,before)
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 for(const [r,y] of positions){
  if(r===row)continue
  const delta=y-r.getBoundingClientRect().top
  if(delta)r.animate([{transform:'translateY('+delta+'px)'},{transform:'none'}],{duration:165,easing:'ease-out'})
 }
}
list.onkeydown=e=>{
 const id=e.target.dataset.move
 if(!id||!['ArrowUp','ArrowDown'].includes(e.key))return
 e.preventDefault()
 const row=e.target.parentElement,up=e.key==='ArrowUp'
 if(up?!row.previousElementSibling:!row.nextElementSibling)return
 moveRow(row,up?row.previousElementSibling:row.nextElementSibling.nextElementSibling)
 saveOrder();list.querySelector('[data-move="'+id+'"]').focus()
}
list.onpointerdown=e=>{
 if(!e.target.dataset.move||e.button!==0||dragging)return
 e.preventDefault()
 const row=e.target.parentElement,offset=e.clientY-row.getBoundingClientRect().top
 list.setPointerCapture(e.pointerId);dragging=true;row.classList.add('moving')
 let y=e.clientY,frame
 function update(){
  const rect=list.getBoundingClientRect()
  const top=Math.max(rect.top,Math.min(y-offset,rect.bottom-row.offsetHeight))
  const center=top+row.offsetHeight/2
  const before=[...list.children].find(r=>r!==row&&center<rect.top+r.offsetTop+r.offsetHeight/2)||null
  if(before!==row.nextElementSibling)moveRow(row,before)
  row.style.transform='translateY('+(top-rect.top-row.offsetTop)+'px)'
  if(y<45||y>innerHeight-45)window.scrollBy(0,y<45?-10:10)
  frame=requestAnimationFrame(update)
 }
 list.onpointermove=ev=>{if(ev.pointerId===e.pointerId)y=ev.clientY}
 list.onlostpointercapture=ev=>{
  if(ev.pointerId!==e.pointerId)return
  cancelAnimationFrame(frame);dragging=false
  list.onpointermove=list.onlostpointercapture=null
  if(ev.type==='pointercancel')draw();else saveOrder()
  list.onpointercancel=null
 }
 list.onpointercancel=list.onlostpointercapture
 update()
}
if(typeof migrate==='function'&&legacy&&!snapshot){
 $('#upload').disabled=$('#add').disabled=true
 migrate().finally(()=>{$('#upload').disabled=$('#add').disabled=false;draw()})
}else draw()
