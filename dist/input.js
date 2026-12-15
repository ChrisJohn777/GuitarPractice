// Both sound check and follow-along use the same input, gain and signal path.
const MicIn=(()=>{
 let config={device:'',gain:9,channel:'auto'},moduleJob
 try{
  const prev=JSON.parse(localStorage.getItem('guitar-input-v1'))
  if(prev&&typeof prev.device==='string'&&[0,3,6,9,12,15,18,21,24,27,30].includes(prev.gain)&&['auto','left','right'].includes(prev.channel))config=prev
 }catch{}
 const save=()=>{try{localStorage.setItem('guitar-input-v1',JSON.stringify(config))}catch{}}
 const amp=()=>10**(config.gain/20)
 const db=v=>v>1e-6?Math.round(20*Math.log10(v)):-120
 const floor=values=>{
  if(!values.length)return .00019
  const a=[...values].sort((x,y)=>x-y),base=a[Math.floor(a.length*.25)]
  return Math.max(.000024,base*1.9)
 }
 // Allow a measurable rise above room noise to set gain even before
 // the signal is strong enough for the musical onset detector.
 function suggestedGain(peakRms,noise,hits){
  if(!(peakRms>=.00001))return null
  const quiet=[...noise].sort((a,b)=>a-b)
  if(!hits&&(!quiet.length||peakRms<3*quiet[Math.floor(quiet.length/2)]/amp()))return null
  return Math.max(0,Math.min(30,Math.round((-24-db(peakRms))/3)*3))
 }
 const noteName=m=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][(Math.round(m)+120)%12]+(Math.floor(Math.round(m)/12)-1)
 function error(e){
  if((document.permissionsPolicy||document.featurePolicy)?.allowsFeature?.('microphone')===false)return '当前页面不允许使用麦克风。请用电脑浏览器在新标签页直接打开练习室。'
  return ({NotAllowedError:'没有麦克风权限。请在地址栏的网站权限和系统麦克风设置中允许此浏览器访问。',NotFoundError:'没有找到所选麦克风。请连接设备，或切换到系统默认。',NotReadableError:'无法读取设备，请退出占用麦克风的通话软件，再重试。',OverconstrainedError:'所选设备不可用，请改用系统默认或其他麦克风。',SecurityError:'请通过 HTTPS 或 localhost 打开练习室，并允许麦克风访问。',AbortError:'麦克风连接中断，请重新测试。'})[e.name]||'无法启动收音。请用 Chrome、Edge 或 Safari 在独立窗口中打开网页，检查麦克风权限。'
 }
 async function list(){
  try{return (await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId)}
  catch{return []}
 }
 function close(s){
  if(!s)return
  s.closed=true;clearTimeout(s.failover);clearInterval(s.health)
  if(s.node){if(s.node.port)s.node.port.onmessage=null;else s.node.onaudioprocess=null;s.node.disconnect()}
  s.source?.disconnect();s.silent?.disconnect()
  s.stream?.getTracks().forEach(t=>{t.onended=null;t.stop()})
  s.stream=s.source=s.silent=s.node=null
 }
 async function open(s,onFrame,onBlock,onEnd){
  if(!window.isSecureContext)throw new DOMException('https','SecurityError')
  if(!navigator.mediaDevices?.getUserMedia)throw Error('microphone')
  const context=audio(),id=config.device
  const opts={echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:{ideal:2}}
  if(id)opts.deviceId={exact:id}
  let stream
  try{stream=await navigator.mediaDevices.getUserMedia({audio:opts,video:false})}
  catch(e){
   if(!id||!['NotFoundError','OverconstrainedError'].includes(e.name)||s.closed)throw e
   delete opts.deviceId;config.device='';save();s.switched=true
   stream=await navigator.mediaDevices.getUserMedia({audio:opts,video:false})
  }
  if(s.closed){stream.getTracks().forEach(t=>t.stop());return}
  s.stream=stream;s.track=stream.getAudioTracks()[0]
  s.track.onended=()=>{if(!s.closed)onEnd()}
  let timer
  try{await Promise.race([context.resume(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new DOMException('resume','AbortError')),3500)})])}finally{clearTimeout(timer)}
  if(s.closed)return
  s.source=context.createMediaStreamSource(stream)
  s.silent=context.createGain();s.silent.gain.value=0;s.silent.connect(context.destination)
  s.label=s.track.label||'系统默认麦克风'
  s.settings=s.track.getSettings?.()||{}
  const feed=Ear.analyzer(context.sampleRate,onFrame)
  s.lastSignal=performance.now();s.blockCount=0;s.rawPeak=0;s.maxPeak=0;s.lastAudio=performance.now();s.rawLevel=0;s.overload=0
  function take(a,b,at){
   if(s.closed||!a?.length)return
   s.blockCount++;s.lastAudio=performance.now()
   let left=0,right=0
   for(let i=0;i<a.length;i++){left+=a[i]*a[i];if(b)right+=b[i]*b[i]}
   s.stereo=!!b
   if(!b)s.useRight=false
   else if(config.channel!=='auto')s.useRight=config.channel==='right'
   else if(right>left*1.65)s.useRight=true
   else if(left>right*1.65)s.useRight=false
   const mono=s.useRight?b:a,boost=amp(),data=new Float32Array(mono.length)
   let peak=0
   for(let i=0;i<mono.length;i++){peak=Math.max(peak,Math.abs(mono[i]));data[i]=mono[i]*boost}
   s.rawLevel=Math.sqrt((s.useRight?right:left)/mono.length)
   if(peak>=.000002)s.lastSignal=performance.now()
   s.rawPeak=Math.max(peak,s.rawPeak*.92);s.maxPeak=Math.max(s.maxPeak,peak)
   if(peak>=.99)s.overload=performance.now()+800
   if(onBlock)onBlock(mono,at)
   feed(data,at)
  }
  function legacy(){
   if(s.closed||s.legacy||!context.createScriptProcessor)return
   const old=s.node
   const node=context.createScriptProcessor(1024,s.settings.channelCount===1?1:2,1)
   node.onaudioprocess=e=>{const b=e.inputBuffer;take(b.getChannelData(0),b.numberOfChannels>1?b.getChannelData(1):null,context.currentTime-b.duration)}
   if(old){old.port.onmessage=null;s.source.disconnect(old);old.disconnect()}
   s.legacy=true;s.node=node;s.source.connect(node);node.connect(s.silent)
  }
  try{
   if(!context.audioWorklet)throw Error('legacy')
   if(!moduleJob)moduleJob=context.audioWorklet.addModule('capture.js')
   await moduleJob.catch(e=>{moduleJob=null;throw e})
   if(s.closed)return
   const node=new AudioWorkletNode(context,'listen-input',{channelCountMode:'max',channelInterpretation:'discrete'})
   node.port.onmessage=e=>take(e.data.a,e.data.b,e.data.at)
   node.onprocessorerror=()=>{if(!s.closed)legacy()}
   s.node=node;s.source.connect(node);node.connect(s.silent)
   s.failover=setTimeout(()=>{if(!s.blockCount)legacy()},1300)
  }catch{legacy();if(!s.node&&!s.closed)throw Error('audio')}
  if(s.closed)return
  s.health=setInterval(()=>{if(!s.closed&&context.state==='running'&&performance.now()-s.lastAudio>1800&&!s.legacy)legacy()},1000)
 }
 function problem(s){
  if(ac?.state!=='running')return '浏览器音频暂停，请重新启动测试。'
  if(s.track?.muted)return '输入已静音，请检查麦克风开关和系统静音设置。'
  if(!s.blockCount||performance.now()-s.lastAudio>1700)return '没有收到音频数据，请切换麦克风或重新连接设备。'
  if(s.maxPeak<.000002||performance.now()-s.lastSignal>2500)return '近期没有有效信号，试试电脑内置麦克风，检查系统输入音量和静音键。'
  return ''
 }
 return {config,save,amp,db,floor,suggestedGain,noteName,error,list,open,close,problem}
})()
