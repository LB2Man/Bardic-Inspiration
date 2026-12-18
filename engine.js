const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const uid=()=>Math.random().toString(36).slice(2)+Date.now().toString(36);
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
const fmt=t=>Number.isFinite(t)?(t>=3600?Math.floor(t/3600)+':':'')+String(Math.floor(t/60)%60).padStart(t>=3600?2:1,'0')+':'+String(Math.floor(t%60)).padStart(2,'0'):'–:––';
const key='metube-board-1';
let msgTimeout;
function notify(msg,delay=3600){
 const m=$('#message'); m.textContent=msg; m.classList.add('visible');clearTimeout(msgTimeout);msgTimeout=setTimeout(()=>m.classList.remove('visible'),delay);
}

const boardKey='bard-board';
let S, snapshot=null, legacy;
try{
 snapshot=localStorage.getItem(boardKey);
 legacy=sessionStorage.getItem(boardKey);
 S=JSON.parse(snapshot||legacy)
}catch{notify('Browser storage unavailable. Changes may not persist.')}
if(!S)S={tracks:[],master:80,volumes:{music:100,effect:100},seconds:3,history:[]}
const session=()=>S,current=()=>track(S.current),track=id=>S.tracks.find(t=>t.id===id),items=k=>S.tracks.filter(t=>t.type===k);
let narrating=false,activeScene='',queue=[];
function save(){
 try{
  if(localStorage.getItem(boardKey)!==snapshot){
   notify('Library changed in another tab. Refresh before making changes.');return false
  }
  const data=JSON.stringify(S);
  localStorage.setItem(boardKey,data);snapshot=data;return true
 }catch{notify('Could not save. Check browser storage and free space.');return false}
}
let connection;
function fileDB(action,id,value){
 if(!connection)connection=new Promise((resolve,reject)=>{
  const request=indexedDB.open('bardic-audio',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('files');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error)
 }).catch(error=>{connection=null;throw error});
 return connection.then(db=>new Promise((resolve,reject)=>{
  const tx=db.transaction('files',action==='get'?'readonly':'readwrite');
  const files=tx.objectStore('files');
  const req=action==='put'?files.put(value,id):files[action](id);
  tx.oncomplete=()=>resolve(req.result);
  tx.onabort=()=>reject(tx.error)
 }))
}
async function migrate(){
 if(!legacy||snapshot)return;
 try{
  const audio=history.state?.audio||{};
  await Promise.all(S.tracks.filter(t=>t.src==='file'&&audio[t.id]).map(t=>fileDB('put',t.id,audio[t.id])));
  if(save()){
   sessionStorage.removeItem(boardKey);
   const state={...history.state};delete state.audio;history.replaceState(state,'')
  }
 }catch{notify('Could not move your previous uploads. Check browser storage.')}
}
const urls=new Map();
async function source(t){

 if(!urls.has(t.id)){
  const blob=await fileDB('get',t.id);
  if(!blob)throw Error('File missing in this browser. Import it again.');
  if(!urls.has(t.id))urls.set(t.id,URL.createObjectURL(blob))
 }
 return urls.get(t.id)
}
function youTubeId(raw){
 try{
  let u=new URL(raw.match(/^https?:/i)?raw:'https://'+raw);
  if(!['https:','http:'].includes(u.protocol))return null;
  let host=u.hostname.replace(/^(www\.|m\.|music\.)/,'');
  let id=host==='youtu.be'?u.pathname.slice(1):['youtube.com','youtube-nocookie.com'].includes(host)?u.searchParams.get('v')||u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/)?.[1]:null;
  return /^[\w-]{11}$/.test(id||'')?id:null
 }catch{return null}
}
function timeCode(raw){
 try{let t=new URL(raw).searchParams.get('t')||new URL(raw).searchParams.get('start')||'0';
 return /^\d+$/.test(t)?+t:['h','m','s'].reduce((v,c,i)=>v+(Number(t.match(new RegExp('(\\d+)'+c))?.[1])||0)*60**(2-i),0)}catch{return 0}
}
const live=new Set(), delays=new Map();
let music=null, changing=false, generation=0, ytPromise, cue=null;
function active(id){return [...live].find(v=>v.t.id===id&&!v.leaving)}
function volume(v){
 let n=v.factor*S.volumes[v.t.type]*.01*S.master*.01*(S.mute?0:narrating?.22:1);
 if(v.el)v.el.volume=clamp(n,0,1);
 if(v.yt?.setVolume)v.yt.setVolume(Math.round(n*100))
}
function updateLevels(){live.forEach(volume)}
function setLoop(v){
 if(v.el)v.el.loop=v.t.loop;
}
function destroy(v){
 if(!v||!live.has(v))return;
 live.delete(v);v.cancel?.();clearTimeout(v.timeout);
 if(v.el){v.el.onended=v.el.onerror=v.el.onpause=v.el.onplay=null;v.el.pause();v.el.removeAttribute('src');v.el.load()}
 if(owner===v){owner=null;v.finish?.();player?.stopVideo?.();$('#youtube').hidden=true}
 if(music===v)music=null;
}
function ramp(v,to,d){
 v.cancel?.();
 if(!d||!live.has(v)){v.factor=to;if(live.has(v))volume(v);return Promise.resolve(true)}
 return new Promise(resolve=>{
  const start=performance.now(),from=v.factor;
  let timer=setInterval(()=>{
   let p=Math.min(1,(performance.now()-start)/(d*1000));
   v.factor=from+(to-from)*p;volume(v);
   if(p>=1){clearInterval(timer);v.cancel=null;resolve(true)}
  },25);
  v.cancel=()=>{clearInterval(timer);v.cancel=null;resolve(false)}
 })
}
function retire(v,d=0){
 if(!v||!live.has(v))return Promise.resolve();
 v.leaving=true;
 if(!d||v.paused||!v.ready){destroy(v);return Promise.resolve()}
 return ramp(v,0,d).then(done=>{if(done)destroy(v)})
}
function stopAll(silent=false){
 generation++;changing=false;live.forEach(destroy);delays.forEach(clearTimeout);delays.clear();
 music=null;activeScene='';narrating=false;cue=null;queue=[];renderPlayback();
 if(!silent)notify('All audio stopped')
}
async function fadeAll(){
 let ticket=++generation;changing=true;
 delays.forEach(clearTimeout);delays.clear();
 let done=Promise.all([...live].map(v=>retire(v,S.seconds)));
 renderPlayback();await done;
 if(ticket===generation)stopAll(true)
}
function cancelChange(){
 generation++;changing=false;
 for(let v of [...live]){
  if(v.t.type!=='music'){if(v.leaving)destroy(v);else ramp(v,1,.15);continue}
  if(music!==v)destroy(v);else{v.leaving=false;ramp(v,1,.12)}
 }
 if(music)session().current=music.t.id;
 renderPlayback()
}
function end(v){
 if(!live.has(v))return;
 if(v.t.loop&&!v.leaving){seekTo(v.t.start||0,v);v.yt?.playVideo();return}
 const next=v===music&&!v.leaving&&queue.length&&!changing;
 destroy(v);if(next)skip(1);else renderPlayback()
}
function fail(v,err){
 if(!live.has(v))return;
 let isMusic=v===music;
 destroy(v);notify(err?.message||'Unable to play this audio.',6200);
 if(isMusic){changing=false;let old=[...live].find(a=>a.t.type==='music'&&a.ready);
  if(old){old.leaving=false;music=old;ramp(old,1,.3);session().current=old.t.id}}
 renderPlayback()
}
function youTubeReady(){
 if(window.YT?.Player)return Promise.resolve();
 if(!ytPromise)ytPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script'); script.src='https://www.youtube.com/iframe_api';
  let timer=setTimeout(()=>reject(Error('YouTube did not respond. Check your connection or use an upload.')),11000);
  window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);resolve()};
  script.onerror=()=>{clearTimeout(timer);reject(Error('YouTube is unreachable. Check your connection or use an upload.'))};document.head.append(script)
 }).catch(e=>{ytPromise=null;throw e});
 return ytPromise
}
let player,owner,building;
function preparePlayer(){
 if(building)return building;
 building=youTubeReady().then(()=>new Promise((resolve,reject)=>{
  const slot=document.createElement('div');
  $('#youtube').replaceChildren(slot);
  const timer=setTimeout(()=>reject(Error('YouTube took too long to load. Try again.')),12000);
  player=new YT.Player(slot,{width:'100%',height:'220',
   playerVars:{playsinline:1,origin:location.origin,rel:0},events:{
    onReady:e=>{clearTimeout(timer);resolve(e.target)},
    onStateChange:({target,data})=>{
     const v=owner;
     if(!v||v.yt!==target||target.getVideoData()?.video_id!==v.t.ytid)return;
     if(data===0&&v.started){end(v);return}
     if(data===1||(data===2&&v.started)){
      v.started=true;
      const title=target.getVideoData().title;
      if(title&&v.t.title==='YouTube - '+v.t.ytid){v.t.title=title;draw()}
      v.finish();v.paused=data===2;v.t.duration=target.getDuration();renderPlayback()
     }
    },
    onAutoplayBlocked:({target})=>{
     if(owner?.yt!==target)return;
     owner.paused=true;owner.finish();renderPlayback();notify('Press play in the YouTube player to start.')
    },
    onError:({target})=>{
     if(owner?.yt===target)fail(owner,Error('YouTube cannot embed this video. Try another link or upload an audio file.'))
    }
   }})
 })).catch(e=>{building=null;player?.destroy?.();player=null;throw e});
 return building
}
function warmPlayer(){preparePlayer().catch(()=>{})}
if(S.tracks.some(t=>t.src==='youtube'))warmPlayer();
$('#url').addEventListener('input',e=>{if(youTubeId(e.target.value.trim()))warmPlayer()});
async function youtube(v){
 if(owner)throw Error('One YouTube player at a time. Use uploaded files to layer audio.');
 owner=v;
 const box=$('#youtube');box.hidden=false;
 box.scrollIntoView({block:'nearest'});
 const target=await preparePlayer();
 if(owner!==v)return;
 return new Promise((resolve,reject)=>{
  v.timeout=setTimeout(()=>reject(Error('YouTube has not loaded. Check the link and try again.')),16000);
  v.finish=()=>{clearTimeout(v.timeout);resolve()};
  v.yt=target;volume(v);
  target.loadVideoById({videoId:v.t.ytid,startSeconds:v.t.start||0})
 })
}
async function startVoice(v){
 try{
  if(v.t.src==='youtube')await youtube(v);
  else{
   const path=await source(v.t);if(!live.has(v))return false;
   let a=v.el=new Audio(path);a.preload='auto';setLoop(v);volume(v);
   a.onended=()=>end(v);a.onerror=()=>fail(v,Error('Could not play '+v.t.title+'. Try a supported audio file.'));
   await a.play(); if(Number.isFinite(a.duration))v.t.duration=a.duration;
  }
  if(!live.has(v))return false;
  v.ready=true;S.history=[v.t.id,...S.history.filter(id=>id!==v.t.id)].slice(0,80);save();return true
 }catch(e){fail(v,e);return false}
}
function voice(t,factor=1){let v={t,factor,ready:false,paused:false};live.add(v);return v}
async function playMusic(id,mode=S.seconds?'cross':'instant',sec=S.seconds,scene=false){
 const t=track(id);if(!t)return;
 if(!scene)activeScene='';
 if(changing)cancelChange();
 const ticket=++generation,old=music;
 if(cue?.id!==id)cue=null;
 if(old?.t.id===id&&old.ready&&scene){if(old.paused)toggleMusic();return}
 if(old?.t.src==='youtube'&&t.src==='youtube'&&mode==='cross')mode='both';
 const d=mode==='instant'?0:sec, outTime=['in','instant'].includes(mode)?0:mode==='both'?d/2:d;
 const inTime=['out','instant'].includes(mode)?0:mode==='both'?d/2:d;
 changing=!!old&&!!d&&!old.paused;
 session().current=id;save();
 if(old&&mode!=='cross'){
  const done=retire(old,outTime);renderPlayback();await done;
  if(mode==='pause')await new Promise(r=>setTimeout(r,1300));
  if(ticket!==generation)return
 }
 let fadeIn=(old||mode==='in'||mode==='pause')?inTime:0;
 let v=music=voice(t,fadeIn?0:1);renderPlayback();
 let ready=await startVoice(v);
 if(!ready||ticket!==generation)return;
 if(cue?.id===id){seekTo(cue.n,v);cue=null}
 let done=Promise.all([mode==='cross'?retire(old,outTime):null,ramp(v,1,fadeIn)]);
 renderPlayback();await done;
 if(ticket===generation){changing=false;renderPlayback()}
}
function toggleMusic(){
 if(changing)cancelChange();
 if(!music){if(current())playMusic(current().id,'instant');else notify('Choose music below');return}
 let v=music;if(!v.ready){stopAll(true);return}
 if(v.paused){v.paused=false;if(v.el)v.el.play().catch(e=>fail(v,e));else v.yt.playVideo()}
 else{v.paused=true;if(v.el)v.el.pause();else v.yt.pauseVideo()}
 renderPlayback()
}
function position(){return music?.el?.currentTime||music?.yt?.getCurrentTime?.()||(cue&&cue.id===current()?.id?cue.n:0)}
function seekTo(n,v=music){
 if(!v?.ready){if(current()){cue={id:current().id,n:clamp(n,0,current().duration||0)};progress(true)}return}
 n=clamp(n,0,v.t.duration||0);if(v.el)v.el.currentTime=n;else v.yt.seekTo(n,true);progress()
}
function skip(dir){
 const ids=items('music').map(t=>t.id),i=ids.indexOf(current()?.id);
 let id=dir===1&&queue.length?queue.shift():ids[(i+dir+ids.length)%ids.length];
 if(id)playMusic(id);else notify('Add music to this session first.')
}
async function layer(t,d=0){
 let v=voice(t,d?0:1);renderPlayback();if(await startVoice(v))await ramp(v,1,d);renderPlayback()
}
function stopLayer(t,d=.15){
 clearTimeout(delays.get(t.id));delays.delete(t.id);
 live.forEach(v=>{if(v.t.id===t.id)retire(v,d)});renderPlayback()
}
function trigger(t,force=false){
 if(!t)return;
 if(t.type==='music'){if(music?.t===t)toggleMusic();else playMusic(t.id);return}
 if(active(t.id)||delays.has(t.id)){
  stopLayer(t,0);if(t.loop||t.type==='ambience'||['toggle','hold','delay'].includes(t.mode))return
 }
 if(t.mode==='delay'&&!force){
  delays.set(t.id,setTimeout(()=>{delays.delete(t.id);layer(t)},t.delay*1000));renderPlayback();return
 }
 if(t.mode==='random'){
  const group=items('effect').filter(u=>u.tag===t.tag&&!u.loop);
  if(group.length)t=group[Math.floor(Math.random()*group.length)]
 }
 layer(t,t.type==='ambience'?.35:0)
}
const titles=new Map();
function fetchTitle(id){
 warmPlayer();
 const cached=S.tracks.find(t=>t.ytid===id&&t.originalTitle);
 if(cached)return Promise.resolve(cached.originalTitle);
 if(!titles.has(id))titles.set(id,readTitle(id).then(title=>{
  if(!title)titles.delete(id);
  else{for(const t of S.tracks)if(t.ytid===id)t.originalTitle=title;save()}
  return title
 }));
 return titles.get(id)
}
async function readTitle(id){
 try{
  let req=await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+id),{signal:AbortSignal.timeout(3300)});
  if(req.ok)return (await req.json()).title
 }catch{}
 return ''
}
function fileDuration(file){
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file),a=new Audio(),timer=setTimeout(()=>done(false),8000);
  function done(ok){clearTimeout(timer);URL.revokeObjectURL(url);if(ok)resolve(a.duration);else reject(Error('Could not read '+file.name+'. Try MP3, WAV, OGG or M4A.'))}
  a.onloadedmetadata=()=>done(Number.isFinite(a.duration));a.onerror=()=>done(false);a.src=url
 })
}
