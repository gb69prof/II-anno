'use strict';
const v=document.querySelector('video');
const el=id=>document.getElementById(id);
const msg=el('message'),resume=el('resume'),save=el('save'),retry=el('retry'),local=el('local');
const chapters=[...document.querySelectorAll('aside button')];
const id=v.dataset.key,key='gbprof/seconda/'+id,prefix=id+'-r2',src='video/'+prefix+'.m3u8';
const hash=location.hash.match(/^#scena-(\d+)$/);
const scene=hash && chapters[Number(hash[1])-1];
let target=scene?Number(scene.dataset.sec):null;
let requested=!!scene || new URLSearchParams(location.search).get('play')==='1';
let player,blobURL,loading,ready=false,failed=false,delay;
const nativeHLS=!!v.canPlayType('application/vnd.apple.mpegurl');

function waiting(){
 clearTimeout(delay);
 delay=setTimeout(()=>{if(!failed && (requested||!v.paused))msg.textContent='Caricamento del video…'},450);
}
function play(){
 requested=true;
 waiting();
 if(!ready)return;
 v.play().catch(err=>{
  if(err.name==='NotAllowedError'){
   requested=false;
   clearTimeout(delay);
   msg.textContent='Premi ▶ sul video per avviare la lezione.';
  }
 });
}
function jump(sec,scroll=true){
 if(scroll)v.scrollIntoView({block:'center'});
 if(ready&&v.readyState>=1)v.currentTime=sec;
 else target=sec;
 if(failed)retry.click();
 play();
}
v.onloadedmetadata=()=>{
 if(target!==null){v.currentTime=target;target=null}
};
v.onplay=()=>{requested=true};
v.onwaiting=waiting;
v.onplaying=()=>{clearTimeout(delay);msg.textContent='';resume.hidden=true};
v.onended=()=>{requested=false;try{localStorage.removeItem(key)}catch{}};
v.onpause=()=>{if(ready&&!v.error){requested=false;clearTimeout(delay);if(!failed)msg.textContent=''}};
document.querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>jump(Number(b.dataset.sec)));
let last=-1,active=null;
v.ontimeupdate=()=>{
 const sec=Math.floor(v.currentTime);
 let row=chapters.filter(c=>Number(c.dataset.sec)<=v.currentTime+.04).pop();
 if(row!==active){active?.removeAttribute('aria-current');row?.setAttribute('aria-current','true');active=row}
 if(sec!==last&&sec>4&&v.duration-sec>5){try{localStorage.setItem(key,sec)}catch{}last=sec}
};
let n=0;
try{n=Number(localStorage.getItem(key))}catch{}
if(n>4 && Number.isFinite(n)){
 if(requested && target===null)target=n;
 resume.hidden=false;resume.textContent='Riprendi da '+Math.floor(n/60)+':'+String(n%60).padStart(2,'0');resume.onclick=()=>jump(n,false);
}

// Il file completo si ricostruisce solo su richiesta. Ogni blocco contiene
// più intervalli della playlist e va aggiunto una volta sola, in ordine.
async function assemble(){
 if(blobURL)return blobURL;
 if(loading)return loading;
 loading=(async()=>{
  const result=await fetch(src);
  if(!result.ok)throw Error('Playlist');
  const media=(await result.text()).split(/\r?\n/).filter(f=>f.startsWith(prefix+'-')&&f.endsWith('.m4s'));
  if(!media.length)throw Error('Video');
  const files=[prefix+'-init.mp4',...new Set(media)],parts=[];
  let next=0,done=0;
  async function fetchPart(){
   while(next<files.length){
    const i=next++;
    const response=await fetch('video/'+files[i]);
    if(!response.ok)throw Error(files[i]);
    parts[i]=await response.blob();
    save.textContent='Preparazione MP4 · '+Math.round(++done*100/files.length)+'%';
   }
  }
  await Promise.all([fetchPart(),fetchPart(),fetchPart()]);
  blobURL=URL.createObjectURL(new Blob(parts,{type:'video/mp4'}));
  return blobURL;
 })();
 try{return await loading}finally{loading=null;save.textContent='Scarica il video MP4'}
}
save.onclick=async()=>{
 save.disabled=true;
 try{
  const a=document.createElement('a');a.href=await assemble();a.download=id==='lingua'?'Origini-della-lingua-italiana.mp4':'Amor-sacro-e-amor-profano.mp4';
  document.body.append(a);a.click();a.remove();
 }catch{msg.textContent='Download interrotto. Verifica la connessione e riprova.'}
 finally{save.disabled=false}
};
function unavailable(){
 if(failed)return;
 if(target===null&&v.currentTime>0)target=v.currentTime;
 failed=true;ready=false;
 clearTimeout(delay);
 v.onerror=null;
 if(player){player.destroy();player=null}
 retry.hidden=local.hidden=false;
 msg.textContent='Riproduzione interrotta. Riprova oppure apri il video completo (circa 45 MB).';
}
function connect(){
 ready=true;
 if(requested)play();
}
function useHls(){
 if(!window.Hls||!Hls.isSupported()){unavailable();return}
 player=new Hls({maxBufferLength:12,maxMaxBufferLength:20,backBufferLength:30,startPosition:target??0});
 let recovered=false;
 player.on(Hls.Events.ERROR,(_,data)=>{
  if(!data.fatal)return;
  if(!recovered&&data.type===Hls.ErrorTypes.MEDIA_ERROR){
   recovered=true;player.recoverMediaError();
  }else unavailable();
 });
 player.on(Hls.Events.MEDIA_ATTACHED,connect);
 player.loadSource(src);player.attachMedia(v);
}
function start(){
 failed=false;retry.hidden=local.hidden=true;msg.textContent='';
 if(requested)waiting();
 if(nativeHLS){
  v.onerror=unavailable;
  v.src=src;
  connect();
 }else if(window.Hls)useHls();
 else{
  const script=document.createElement('script');
  script.src='hls.light.min.js';script.onload=useHls;script.onerror=unavailable;
  document.head.append(script);
 }
}
retry.onclick=()=>{requested=true;start()};
local.onclick=async()=>{
 local.disabled=retry.disabled=true;
 msg.textContent='Preparazione del video completo…';
 try{
  const url=await assemble();
  failed=false;
  retry.hidden=local.hidden=true;
  v.onerror=unavailable;v.src=url;requested=true;connect();
 }catch{msg.textContent='Verifica la connessione e riprova.'}
 finally{local.disabled=retry.disabled=false}
};
start();
