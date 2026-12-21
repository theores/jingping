'use strict';
ort.env.wasm.numThreads=1;
ort.env.wasm.wasmPaths=chrome.runtime.getURL('');
let models,queue=Promise.resolve();
function init(){
 const session=n=>ort.InferenceSession.create(chrome.runtime.getURL('ch_PP-OCRv4_'+n+'_infer.onnx'),{executionProviders:['wasm']});
 return models??=Promise.all([session('det'),session('rec'),fetch('ppocr_keys_v1.txt').then(r=>r.text()).then(t=>['',...t.trimEnd().split(/\r?\n/),' '])])
}
async function infer(model,img,x,y,w,h,W,H,det){
 const cv=new OffscreenCanvas(W,H),c=cv.getContext('2d');
 c.drawImage(img,x,y,w,h,0,0,W,H);
 const p=c.getImageData(0,0,W,H).data,n=W*H,a=new Float32Array(3*n);
 for(let k=0;k<3;k++){
  const mean=det?[.485,.456,.406][k]:.5,sd=det?[.229,.224,.225][k]:.5;
  for(let j=0;j<n;j++)a[j+k*n]=(p[4*j+k]/255-mean)/sd
 }
 const out=await model.run({[model.inputNames[0]]:new ort.Tensor('float32',a,[1,3,H,W])});
 return out[model.outputNames[0]]
}
function regions(p,W,H){
 const stack=new Int32Array(W*H),boxes=[];
 for(let i=0;i<p.length;i++){
  if(p[i]<.29)continue;
  let l=W,r=0,t=H,b=0,n=0,sum=0,len=0;
  const add=j=>{if(p[j]>=.29){stack[len++]=j;sum+=p[j];p[j]=0}};
  add(i);
  while(len){
   const j=stack[--len],x=j%W,y=j/W|0;
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);n++;
   if(x)add(j-1);if(x<W-1)add(j+1);add(j-W);add(j+W)
  }
  const h=b-t+1,w=r-l+1;
  if(n<17||h<4||w<h*.65||sum/n<.46||h>H*.23)continue;
  const pad=h*.78;
  boxes.push({l:Math.max(0,l-pad),r:Math.min(W,r+pad+1),t:Math.max(0,t-pad),b:Math.min(H,b+pad+1)})
 }
 return boxes.sort((a,b)=>(b.r-b.l)-(a.r-a.l)).slice(0,7)
}
async function read(data,request){
 const [det,rec,keys]=await init();
 const img=await createImageBitmap(await (await fetch(data)).blob());
 try{
 const s=Math.min(1,640/Math.max(img.width,img.height)),W=Math.max(32,Math.round(img.width*s/32)*32),H=Math.max(32,Math.round(img.height*s/32)*32);
 const map=await infer(det,img,0,0,img.width,img.height,W,H,true);
 const boxes=regions(map.data,W,H),lines=[];
 for(const {l,r,t,b} of boxes){
  const width=Math.min(1152,Math.max(32,Math.round((r-l)*48/(b-t))));
  const {data:a,dims:[,steps,classes]}=await infer(rec,img,l/W*img.width,t/H*img.height,(r-l)/W*img.width,(b-t)/H*img.height,width,48,false);
  let prev=-1,text='',score=0,count=0;
  for(let j=0;j<steps;j++){
   const start=j*classes;let best=0;
   for(let i=1;i<classes;i++)if(a[start+i]>a[start+best])best=i;
   if(best&&prev!==best){text+=keys[best]||'';score+=a[start+best];count++}
   prev=best
  }
  if(count&&score/count>.48)lines.push({x:l/W,y:t/H,w:(r-l)/W,h:(b-t)/H,text})
  if(request?.early&&boxes.length>2&&lines.length===1&&count&&score/count>.48){
   const {target,doc,seq}=request;
   chrome.runtime.sendMessage({type:'partial',target,doc,seq,lines}).catch(()=>{});
   await new Promise(resolve=>setTimeout(resolve,0))
  }
 }
 return lines
 }finally{img.close()}
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.type!=='infer')return;
 queue=queue.then(()=>read(m.data,m)).then(lines=>reply({lines}),e=>{models=null;reply({error:e.message})});
 return true
})


