function draw(){
 for(const k of ['music','effect']){
  $('#'+k).innerHTML=items(k).map(t=>'<article><button data-play="'+t.id+'">'+esc(t.title)+'</button><button aria-label="Edit '+esc(t.title)+'" data-edit="'+t.id+'">Edit</button></article>').join('')
 }
 $('#guide').textContent=!items('music').length?'Upload a song or add a YouTube link above.':S.seconds?'Click another song to crossfade automatically. Two YouTube tracks fade one after the other.':'Click a song to play it immediately.'
 $('#tip').textContent=items('effect').length?'Click an effect to play it over music. Click again to stop it.':'Choose Sound effects above, then upload a file or add a link.'
 $('#fade').value=S.seconds;$('#volume').value=S.master;renderPlayback()
}
function renderPlayback(){
 const t=current()
 $('#stop').hidden=!live.size;$('#player').hidden=!t
 if(t){
 $('#now').textContent=t.title;$('#loop').checked=t.loop
 $('#toggle').textContent=music&&!music.paused?'Pause':'Play'
 }
 $$('[data-play]').forEach(b=>{let v=active(b.dataset.play);b.setAttribute('aria-pressed',!!v&&!v.paused);let sound=track(b.dataset.play);if(sound.type==='effect')b.textContent=(v?'Stop  |  ':'')+sound.title})
 progress()
}
function progress(){
 const d=current()?.duration||0,n=position()
 $('#time').textContent=fmt(n)+' / '+fmt(d)
 if(!$('#seek').matches(':active'))$('#seek').value=d?n/d*1000:0
}
setInterval(()=>{if(music)progress()},250)
function create(type,src,title){return {type,src,title,id:uid(),loop:type==='music',mode:'one',vol:85}}
function insert(t){
 S.tracks.push(t);if(!current()&&t.type==='music')S.current=t.id;save();draw()
}
$('#upload').onclick=()=>$('#files').click()
$('#files').onchange=async e=>{
 const type=$('#kind').value,files=[...e.target.files];e.target.value=''
 for(let file of files){
 try{let t=create(type,'file',file.name.replace(/\.[^.]+$/,''));t.duration=await fileDuration(file);await fileDB('put',t.id,file);insert(t)}
 catch{notify('Could not save '+file.name+'. Check the file format and free space.')}
 }
}
$('#add').onclick=async()=>{
 let raw=$('#url').value.trim(),id=youTubeId(raw)
 if(!id)return notify('Paste a YouTube video link first.')
 let t=create($('#kind').value,'youtube','YouTube - '+id)
 t.ytid=id;t.start=timeCode(raw);$('#url').value='';insert(t)
 let title=await fetchTitle(id);if(title&&t.title==='YouTube - '+id){t.title=title;save();draw()}
}
$('#url').onkeydown=e=>{if(e.key==='Enter')$('#add').click()}
$('#toggle').onclick=toggleMusic;$('#stop').onclick=()=>stopAll(true)
$('#seek').oninput=e=>seekTo(e.target.value*current().duration/1000)
$('#loop').onchange=e=>{let t=current();t.loop=e.target.checked;if(active(t.id))setLoop(active(t.id));save()}
$('#volume').oninput=e=>{S.master=+e.target.value;updateLevels();save()}
$('#fade').onchange=e=>{S.seconds=+e.target.value;save();draw()}
let editing
document.onclick=e=>{
 const {play,edit}=e.target.dataset
 if(play){let t=track(play);if(t.type==='effect'&&active(play))stopLayer(t,0);else trigger(t)}
 if(edit){editing=track(edit);$('#title').value=editing.title;$('#repeat').checked=editing.loop;$('#edit').showModal()}
}
$('#cancel').onclick=()=>$('#edit').close()
$('#save').onclick=()=>{
 editing.title=$('#title').value.trim()||editing.title;editing.loop=$('#repeat').checked
 if(active(editing.id))setLoop(active(editing.id))
 $('#edit').close();save();draw()
}
$('#remove').onclick=async()=>{
 if(!confirm('Remove '+editing.title+' from this browser?'))return
 let t=editing;$('#edit').close();if(changing)cancelChange();stopLayer(t,0)
 S.tracks=S.tracks.filter(x=>x!==t);if(S.current===t.id)S.current=items('music')[0]?.id
 save();draw();if(t.src==='file'){URL.revokeObjectURL(urls.get(t.id));urls.delete(t.id);await fileDB('delete',t.id)}
}
draw()
