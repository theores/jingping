(()=>{
if(globalThis.__jpVideo)return;
globalThis.__jpVideo=true;
let cfg,on=false,msg='准备就绪',error=false,token=0,video,host,root,observer,timer,last='',lastTime=-1,selectionTime=0;
const masks=[],canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
const state=()=>({on,msg,error});
function status(message,bad=false){
 msg=message;error=bad;
 const value=!on?'':bad?'!':masks.length?String(masks.length):'ON';
 if(value!==last){last=value;chrome.runtime.sendMessage({type:'badge',value}).catch(()=>{})}
}
function find(){
 const candidates=[];
 function visit(node){
  for(const v of node.querySelectorAll('video')){
   const box=v.getBoundingClientRect();
   if(box.width>80&&box.height>45&&v.videoWidth)candidates.push([v,box.width*box.height*(v.paused?1:3)])
  }
  for(const f of node.querySelectorAll('iframe'))try{if(f.contentDocument)visit(f.contentDocument)}catch{}
 }
 visit(document);
 return candidates.sort((a,b)=>b[1]-a[1])[0]?.[0]
}
function reset(){
 observer?.disconnect();host?.remove();
 for(const m of masks){clearTimeout(m.hold);clearTimeout(m.remove)}
 masks.splice(0);
 if(video){
  const doc=video.ownerDocument;
  doc.removeEventListener('scroll',layout,true);doc.removeEventListener('fullscreenchange',fullscreen);
  doc.defaultView?.removeEventListener('resize',layout);
  for(const event of ['seeked','play','pause','resize'])video.removeEventListener(event,wake)
 }
 video=host=root=null;lastTime=-1
}
function fullscreen(){
 if(host?.showPopover){
  if(host.matches(':popover-open'))host.hidePopover();
  host.showPopover()
 }
 layout()
}
function attach(v){
 reset();video=v;const doc=v.ownerDocument;
 host=doc.createElement('div');
 host.style.cssText='all:initial!important;position:fixed!important;display:block!important;pointer-events:none!important;overflow:hidden!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;inset:auto!important;z-index:2147483647!important;';
 root=host.attachShadow({mode:'closed'});
 if(host.showPopover)host.popover='manual';
 doc.documentElement.append(host);
 doc.addEventListener('scroll',layout,true);doc.addEventListener('fullscreenchange',fullscreen);
 doc.defaultView.addEventListener('resize',layout);
 for(const event of ['seeked','play','pause','resize'])v.addEventListener(event,wake);
 observer=new ResizeObserver(layout);observer.observe(v);
 fullscreen()
}
function layout(){
 if(!video)return;
 const v=video,b=v.getBoundingClientRect(),style=v.ownerDocument.defaultView.getComputedStyle(v);
 let w=b.width,h=b.height;
 if(style.objectFit!=='fill'&&v.videoWidth){
  const scale=style.objectFit==='cover'?Math.max(w/v.videoWidth,h/v.videoHeight):Math.min(w/v.videoWidth,h/v.videoHeight);
  w=v.videoWidth*scale;h=v.videoHeight*scale
 }
 const fs=v.ownerDocument.fullscreenElement;
 host.style.setProperty('clip','rect('+Math.max(0,(h-b.height)/2)+'px '+Math.min(w,(w+b.width)/2)+'px '+Math.min(h,(h+b.height)/2)+'px '+Math.max(0,(w-b.width)/2)+'px)','important');
 const hide=!v.isConnected||style.visibility==='hidden'||(fs&&!fs.contains(v));
 for(const [k,val] of Object.entries({left:b.left+(b.width-w)/2,top:b.top+(b.height-h)/2,width:hide?0:w,height:h})){
  if(host.style[k]!==val+'px')host.style.setProperty(k,val+'px','important')
 }
}
function paint(m){
 const b=m.box,el=m.el;
 const dx=m.band?0:Math.min(.02,b.h*.23),dy=Math.min(.04,b.h*.42);
 const x=m.band?0:b.x-dx,y=b.y-dy,w=m.band?1:b.w+dx*2,h=b.h+dy*2;
 const a=100*dx/w,c=100*dy/h;
 const css='position:absolute;pointer-events:none;left:'+x*100+'%;top:'+y*100+'%;width:'+w*100+'%;height:'+h*100+'%;backdrop-filter:blur('+cfg.blur+'px);mask-image:linear-gradient(to right,transparent,black '+a+'%,black '+(100-a)+'%,transparent),linear-gradient(to bottom,transparent,black '+c+'%,black '+(100-c)+'%,transparent);mask-composite:intersect;transition:opacity '+cfg.fade+'s linear;';
 if(m.css!==css){el.style.cssText=css;m.css=css}
}
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'');
function union(a,b){
 let x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);
 return {x,y,w:Math.max(a.x+a.w,b.x+b.w)-x,h:Math.max(a.y+a.h,b.y+b.h)-y}
}
function hits(lines){
 const out=[],keys=cfg.keys.split(/[\s,，、]+/).map(norm).filter(Boolean);
 for(const b of lines){
  const text=norm(b.text),key=keys.find(k=>text.includes(k));if(!key)continue;
  let box=b;
  for(let k=0;k<lines.length;k++){
   const before=box.w;
   for(const c of lines){
    if(c===b||Math.abs(c.y+c.h/2-b.y-b.h/2)>.36*Math.max(b.h,c.h))continue;
    if(Math.max(c.x-box.x-box.w,box.x-c.x-c.w)<Math.max(.012,b.h*.62))box=union(box,c)
   }
   if(box.w===before)break
  }
  // Stacked sponsor banner: the upper line often overlaps credits and drops out of OCR.
  const row=norm(lines.filter(c=>Math.abs(c.y+c.h/2-b.y-b.h/2)<.4*b.h&&c.x<=box.x+box.w&&c.x+c.w>=box.x).sort((a,b)=>a.x-b.x).map(c=>c.text).join(''));
  const promos=[/棋牌/,/真人/,/电子|捕鱼/,/体育/].filter(re=>re.test(row));
  if(box.y>.55&&box.w>.23&&box.h<.125&&promos.length>=2&&/棋牌|真人娱乐|电子捕鱼/.test(row)){
   const top=Math.max(0,box.y-Math.max(.067,box.h*.94));
   const cx=box.x+box.w/2;
   const span=Math.max(box.w,Math.min(.53,box.w*1.32));
   const center=Math.abs(cx-.5)<.065?.5:cx;
   box=union(box,{x:center-span/2,y:top,w:span,h:box.y+box.h-top})
  }
  const same=out.find(t=>Math.min(t.x+t.w,box.x+box.w)-Math.max(t.x,box.x)>.55*Math.min(t.w,box.w)&&Math.max(t.y-box.y-box.h,box.y-t.y-t.h)<.012&&union(t,box).h<.24);
  if(same)Object.assign(same,union(same,box));else out.push({...box,key})
 }
 return out
}
function update(lines){
 for(const m of masks)m.seen=false;
 for(const b of hits(lines)){
  let m=masks.find(t=>!t.seen&&Math.abs(t.box.y+t.box.h/2-b.y-b.h/2)<.55*Math.max(b.h,t.box.h)&&(t.key===b.key||Math.min(t.box.x+t.box.w,b.x+b.w)-Math.max(t.box.x,b.x)>0));
  if(!m){
   m={el:video.ownerDocument.createElement('div'),box:b,key:b.key,prev:b,dir:0,band:false};
   root.append(m.el);masks.push(m)
  }
  clearTimeout(m.hold);clearTimeout(m.remove);m.hold=0;m.seen=true;
  if(!m.band&&m.box.h>.11&&b.h<m.box.h*.78&&Math.abs(m.box.x+m.box.w/2-b.x-b.w/2)<.07&&b.y>=m.box.y-.012&&b.y+b.h<=m.box.y+m.box.h+.012){
   Object.assign(b,{x:m.box.x,y:m.box.y,w:m.box.w,h:m.box.h})
  }
  const dx=b.x-m.prev.x,dr=dx+b.w-m.prev.w;
  const dir=Math.abs(dx)>.018&&Math.sign(dx)===Math.sign(dr)&&Math.abs(dr)>.012?Math.sign(dx):0;
  if(dir&&dir===m.dir&&b.y<.32)m.band=true;
  if(m.band&&b.y>.32)m.band=false;
  m.prev=b;m.dir=dir;
  if(Math.abs(m.box.x-b.x)>.009||Math.abs(m.box.y-b.y)>.012||Math.abs(m.box.w-b.w)>.018||Math.abs(m.box.h-b.h)>.018)m.box=b;
  paint(m);m.el.style.opacity='1'
 }
 for(const m of masks)if(!m.seen&&!m.hold){
  m.hold=setTimeout(()=>{
   m.el.style.opacity='0';
   m.remove=setTimeout(()=>{const i=masks.indexOf(m);if(i>=0){m.el.remove();masks.splice(i,1);status(msg,error)}},cfg.fade*1000)
  },cfg.hold*1000)
 }
}
let busy=false,seq=0,pending=null,urgent=false;
function wake(){lastTime=-1;urgent=true;pending=null;if(!busy&&on){clearTimeout(timer);timer=setTimeout(tick,30)}}
async function tick(){
 if(!on||busy)return;
 const id=token,start=performance.now();busy=true;urgent=false;
 try{
  const v=find();
  if(!v){reset();status('等待视频加载。跨域内嵌播放器请打开原播放页。',true);return}
  if(video!==v||!host?.isConnected)attach(v);
  layout();
  if(v.readyState<2){status('等待视频画面');return}
  if(!cfg.keys.trim()){update([]);status('请填写敏感词',true);return}
  if(v.paused&&lastTime===v.currentTime)return;
  const time=v.currentTime,s=Math.min(1,1280/v.videoWidth,960/v.videoHeight);
  canvas.width=Math.round(v.videoWidth*s);canvas.height=Math.round(v.videoHeight*s);
  ctx.drawImage(v,0,0,canvas.width,canvas.height);
  const data=canvas.toDataURL('image/jpeg',.93);
  canvas.width=1;
  pending={seq:++seq,v,time,start};
  const res=await chrome.runtime.sendMessage({type:'scan',data,seq,early:!masks.length});
  if(id!==token||!on||video!==v||!v.isConnected||urgent)return;
  if(!res?.lines)throw new Error(res?.error||'未能启动识别模块');
  if(Math.abs(v.currentTime-time)>(performance.now()-start)/1000*Math.max(1,v.playbackRate)+.4)return;
  lastTime=time;update(res.lines);
  status((v.paused?'暂停画面':'检测中')+' · '+(masks.some(m=>m.seen)?masks.filter(m=>m.seen).length+' 处命中':'暂无命中')+' · '+Math.round(performance.now()-start)+' ms')
 }catch(e){
  if(on&&id===token)status(e.name==='SecurityError'?'网站限制读取视频，无法识别。':'识别失败 · '+e.message.slice(0,75),true)
 }finally{
  busy=false;pending=null;
  if(on)timer=setTimeout(tick,id!==token||urgent?0:Math.max(80,cfg.gap*1000-(performance.now()-start)))
 }
}
function stop(){on=false;++token;clearTimeout(timer);reset();status('已停止')}
window.addEventListener('pagehide',stop);
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.type==='partial'){
  if(on&&pending&&pending.seq===m.seq&&pending.v===video&&video.isConnected&&!masks.length&&
    Math.abs(video.currentTime-pending.time)<(performance.now()-pending.start)/1000*Math.max(1,video.playbackRate)+.4){
   update(m.lines);
   if(masks.length)status('已遮挡 · 正在检查其余文字')
  }
  return
 }
 if(!m.cmd)return;
 if(m.cmd==='stop')stop();
 if(m.cmd==='start'||m.cmd==='change'){
  cfg=m.config;
  if(m.cmd==='start'){on=true;token++;status('正在加载本地识别模型…')}
  for(const mask of masks){paint(mask);if(mask.seen)mask.el.style.opacity='1'}
  wake()
 }
 reply(state())
})
})();

