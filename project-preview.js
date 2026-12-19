const preview = document.querySelector('[data-hadithly-preview]');
const poster = preview.querySelector('img');
const intro = preview.querySelector('[data-intro]');
const loop = preview.querySelector('[data-loop]');
const control = preview.querySelector('button');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const connection = navigator.connection;
let optedIn = false, paused = false, visible = false;
let state = intro, codec, width, ready, version = 0;
let showing = null;
const conservesData = () => connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? '');
const allowed = () => visible && !document.hidden && !paused && (optedIn || (!reduced.matches && !conservesData()));
const paint = (target) => {
  if (showing === target) return;
  showing?.classList.remove('showing');
  showing = target;
  showing?.classList.add('showing');
  poster.classList.toggle('covered',!!showing);
};
const updateControl = () => {
  control.textContent = paused || (!optedIn && (reduced.matches || conservesData())) ? 'Play preview' : 'Pause preview';
};
function selectFormat(){
  width = matchMedia('(max-width: 650px)').matches ? 960 : 1600;
  const format = { contentType:'video/mp4; codecs="av01.0.08M.08"',width,height:width*9/16,bitrate:900000,framerate:24 };
  if (!intro.canPlayType(format.contentType) || !navigator.mediaCapabilities?.decodingInfo) return Promise.resolve('.mp4');
  return Promise.race([
    navigator.mediaCapabilities.decodingInfo({type:'file',video:format})
      .then(info=>info.supported && info.smooth && info.powerEfficient ? '.av1.mp4' : '.mp4').catch(()=>'.mp4'),
    new Promise(resolve=>setTimeout(()=>resolve('.mp4'),200))
  ]);
}
function load(video){
  if (video.hasAttribute('src')) return;
  const track = video === intro ? 'intro' : 'loop';
  video.src = `assets/hadithly-canyon-v1/hadithly-${track}-${width}${video === intro ? "-v2" : ""}${codec}`;
}
async function sync(){
  const id=++version;
  updateControl();
  if(!allowed()){
    intro.pause();loop.pause();
    if (!optedIn && (reduced.matches || conservesData())) paint(null);
    return;
  }
  ready ??= selectFormat();
  codec = await ready;
  if(id!==version || !allowed())return;
  const media=state;
  load(media);
  try{
    await media.play();
    const show=()=>{
      if(id!==version || !allowed() || state!==media || media.paused)return;
      paint(media);
    };
    if(media.requestVideoFrameCallback)media.requestVideoFrameCallback(show);
    else if(media.readyState>=2)show();
    else media.addEventListener('loadeddata',show,{once:true});
  }catch{
    if(id!==version || !allowed())return;
    paused=true; updateControl();
  }
}
intro.addEventListener('timeupdate',()=>{
  if(allowed() && Number.isFinite(intro.duration) && intro.duration-intro.currentTime<5 && !loop.hasAttribute('src')){
    loop.preload='auto';
    load(loop);
  }
});
intro.addEventListener('ended',()=>{state=loop;void sync();});
for(const video of [intro,loop]){
  video.addEventListener('error',()=>{
    if (!video.src.endsWith('.av1.mp4')) {paused=true;paint(null);updateControl();return;}
    codec='.mp4';
    ready=Promise.resolve(codec);
    video.removeAttribute('src');
    if(video===state)void sync();
  });
}
control.hidden=false;
control.addEventListener('click',()=>{
  if(paused || !allowed()){
    optedIn=true;paused=false;
  }else paused=true;
  void sync();
});
document.addEventListener('visibilitychange',sync);
reduced.addEventListener('change',()=>{optedIn=false;void sync();});
connection?.addEventListener?.('change',sync);
if ('IntersectionObserver' in window){
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;void sync();},
    {threshold:.15}).observe(preview);
}else{visible=true;void sync();}
updateControl();
