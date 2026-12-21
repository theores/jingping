let opening;
async function ensure(){
 if(!await chrome.offscreen.hasDocument()){
  opening??=chrome.offscreen.createDocument({url:'ocr.html',reasons:['BLOBS'],justification:'在本机解码视频采样图，并用离线中文模型识别广告文字'}).finally(()=>opening=null)
  await opening
 }
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.type==='partial'&&s.url===chrome.runtime.getURL('ocr.html')){
  chrome.tabs.sendMessage(m.target,{type:'partial',seq:m.seq,lines:m.lines},{documentId:m.doc}).catch(()=>{});
  return
 }
 if(!s.tab||!['scan','badge'].includes(m.type))return;
 const tabId=s.tab.id;
 if(m.type==='badge'){
  chrome.action.setBadgeBackgroundColor({tabId,color:m.value==='!'?'#b74927':'#00766a'});
  chrome.action.setBadgeText({tabId,text:m.value});return
 }
 ensure().then(()=>chrome.runtime.sendMessage({...m,type:'infer',target:tabId,doc:s.documentId})).then(reply,e=>reply({error:e.message}));
 return true
})
