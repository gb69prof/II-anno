'use strict';
const v=document.querySelector('video'),msg=document.getElementById('message'),resume=document.getElementById('resume'),save=document.getElementById('save'),chapters=[...document.querySelectorAll('aside button')],id=v.dataset.key,key='gbprof/seconda/'+id,src='video/'+id+'.m3u8';
let player,blobURL,loading;
async function assemble(){
 if(blobURL)return blobURL;
 if(loading)return loading;
 loading=(async()=>{
  const result=await fetch(src);
  if(!result.ok)throw Error('Playlist');
  const files=[id+'-init.mp4',...(await result.text()).split(/\r?\n/).filter(f=>f.startsWith(id+'-')&&f.endsWith('.m4s'))],parts=[];
  if(files.length<2)throw Error('Video');
  for(const file of files){
   const response=await fetch('video/'+file);
   if(!response.ok)throw Error(file);
   parts.push(await response.blob());
   save.textContent='Preparazione MP4 · '+Math.round(parts.length*100/files.length)+'%';
  }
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
let fallbackStarted=false;
async function fallback(){
 if(fallbackStarted)return;
 fallbackStarted=true;const pos=v.currentTime,playing=!v.paused;
 if(player)player.destroy();
 msg.textContent='Sto caricando la versione MP4 completa…';
 try{v.src=await assemble();v.currentTime=pos;msg.textContent='';if(playing)await v.play()}
 catch{msg.textContent='Premi il pulsante di riproduzione o leggi il dialogo qui sotto.'}
}
if(v.canPlayType('application/vnd.apple.mpegurl')){
 v.onerror=fallback;v.src=src;
}else if(window.Hls&&Hls.isSupported()){
 player=new Hls({maxBufferLength:21,backBufferLength:40,capLevelToPlayerSize:true});
 player.on(Hls.Events.ERROR,(_,data)=>{if(data.fatal)fallback()});
 player.loadSource(src);player.attachMedia(v);
}else fallback();
let target=null;
const jump=(sec,scroll=true)=>{
 if(scroll)v.scrollIntoView({block:'center'});
 if(v.readyState>=1)v.currentTime=sec;else target=sec;
 v.play().catch(()=>msg.textContent='Premi il pulsante di riproduzione nel video.');
};
v.onloadedmetadata=()=>{if(target!==null){v.currentTime=target;target=null}};
document.querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>jump(Number(b.dataset.sec)));
let last=-1,active=null;
v.ontimeupdate=()=>{
 const sec=Math.floor(v.currentTime);
 let row=chapters.filter(c=>Number(c.dataset.sec)<=v.currentTime+.04).pop();
 if(row!==active){active?.removeAttribute('aria-current');row?.setAttribute('aria-current','true');active=row}
 if(sec!==last&&sec>4&&v.duration-sec>5){try{localStorage.setItem(key,sec)}catch{}last=sec}
};
v.onplaying=()=>{msg.textContent='';resume.hidden=true};
v.onended=()=>{try{localStorage.removeItem(key)}catch{}};
let n=0;
try{n=Number(localStorage.getItem(key))}catch{}
if(n>4){resume.hidden=false;resume.textContent='Riprendi da '+Math.floor(n/60)+':'+String(n%60).padStart(2,'0');resume.onclick=()=>jump(n,false)}
const hash=location.hash.match(/^#scena-(\d+)$/);
if(hash&&chapters[hash[1]-1])jump(Number(chapters[hash[1]-1].dataset.sec));
