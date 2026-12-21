const $=id=>document.getElementById(id);
const defaults={gap:1,blur:12,hold:2,fade:.4,keys:'博彩 赌博 赌场 体育投注 体育竞猜 娱乐城 真人娱乐 真人视讯 下注 投注 赔率 送彩金 葡京 开云体育 九游体育 买球 赌球 棋牌 电竞竞猜 返水 bet365 百家乐 百家樂 赞助发布 提现秒到账 现金投注 电子捕鱼 站长推荐 赚钱平台'};
let tab,config,running=false;
function show(s){
 if(!s)return;
 running=s.on;
 $('info').textContent=s.msg;$('info').className=s.error?'err':'';
 $('power').textContent=running?'停止净屏':'开始净屏'
}
const send=(cmd)=>chrome.tabs.sendMessage(tab.id,{cmd,config},{frameId:0});
function save(){
 chrome.storage.local.set({config});
 if(running)send('change').catch(()=>{})
}
(async()=>{
 config={...defaults,...(await chrome.storage.local.get('config')).config};
 for(const [key,label,min,max,step,unit] of [['gap','检测间隔',.5,5,.5,' 秒'],['blur','模糊半径',3,32,1,' px'],['hold','延迟关闭',0,8,.5,' 秒'],['fade','渐隐时间',0,2,.1,' 秒']]){
  const row=document.createElement('div');
  row.innerHTML='<label for="'+key+'">'+label+'<output></output></label><input type="range" id="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'">';
  $('dials').append(row);const input=$(key);input.value=config[key];
  const render=()=>row.querySelector('output').textContent=input.value+unit;
  render();input.oninput=()=>{config[key]=+input.value;render();save()}
 }
 $('keys').value=config.keys;
 $('keys').oninput=()=>{config.keys=$('keys').value;save()};
 $('reset').onclick=()=>{$('keys').value=defaults.keys;$('keys').oninput()};
 [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 try{
  const s=await send('status');show(s)
 }catch{}
 $('power').disabled=false;
 $('power').onclick=async()=>{
  $('power').disabled=true;
  try{
   if(!running)await chrome.scripting.executeScript({target:{tabId:tab.id},files:['content.js']});
   show(await send(running?'stop':'start'))
  }catch{show({on:false,msg:'请在普通视频网页上开启，必要时刷新网页。',error:true})}
  finally{$('power').disabled=false}
 };
 setInterval(()=>{if(running)send('status').then(show).catch(()=>show({on:false,msg:'页面已切换，请重新开始'}))},650);
})();
