(()=>{
 const cfg=MicIn.config
 let test=null
 const template=`
 <div class="sc">
  <div class="scTop"><label for="scSource">麦克风输入</label><span id="scStatus">尚未启动</span></div>
  <select id="scSource"><option value="">系统默认麦克风</option></select>
  <div class="scDevices"><span id="scDevice">授权后可查看并切换实际设备</span><select id="scChannel" aria-label="输入声道"><option value="auto">自动选声道</option><option value="left">左声道</option><option value="right">右声道</option></select></div>
  <div class="scPanel">
   <div class="scTop"><span>原始峰值</span><strong id="scDb">— dBFS</strong></div>
   <div class="scMeter" role="meter" aria-label="原始输入电平" aria-valuemin="-108" aria-valuemax="0" aria-valuenow="-108"><div id="scFill"></div><i id="scPeak"></i></div>
   <div class="scScale"><span>−108</span><span>−72</span><span>−36</span><span>0</span></div>
   <div class="scTop"><span>识别电平 · RMS</span><strong id="scRms">— dBFS</strong></div>
   <progress id="scBoost" aria-label="识别电平" max="108" value="0" style="width:100%;accent-color:var(--mint)"></progress>
   <div id="scInfo" class="scDevices"></div>
   <div class="scRead"><div>主要音高<b id="scPitch">—</b></div><div>频率<b id="scHz">— Hz</b></div><div>起音次数<b id="scHits">0</b></div></div>
  </div>
  <div class="scTop"><b id="scStringsTitle"></b><button id="scReset">重新检测</button></div>
  <div id="scStrings"></div>
  <div id="scTip" role="status">开始后安静 1 秒，再从粗到细逐根拨空弦，每根间隔约 1 秒。</div>
  <div class="scTop"><label for="scGain">识别增益</label><button id="scAuto">按试弹调整</button><b id="scAmount"></b></div>
  <input type="range" id="scGain" min="0" max="30" step="3">
  <div class="scActions"><button class="primary" id="scStart">开始测试</button><button class="opt" id="scRecord" disabled>试录 5 秒</button><button class="opt" id="scListen" disabled>回放</button></div>
  <div class="scBottom"><span>设置自动用于跟练。试录仅在本页暂存，关闭即清除。</span><button id="scGo">去跟练</button></div>
 </div>`
 const el=id=>document.getElementById('sc'+id)
 function tip(text,mood=''){if(!el('Tip'))return;el('Tip').textContent=text;el('Tip').dataset.mood=mood}
 function gain(n){
  cfg.gain=+n;MicIn.save();el('Gain').value=n;el('Amount').textContent='+'+n+' dB'
 }
 function reset(t){
  t.noise=[];t.floor=null;t.hits=0;t.detected=new Set();t.lastPitch=null;t.candidate=null;t.run=0;t.loudest=0;t.peak=0;t.match=null
  t.time=ac?.currentTime??0
  t.started=performance.now();t.grace=0
  el('Hits').textContent='0';el('Pitch').textContent='—';el('Hz').textContent='— Hz'
  el('Strings').innerHTML=[6,5,4,3,2,1].map(i=>'<div data-string-test="'+i+'"><span>'+i+' 弦</span><b>'+MicIn.noteName(midi[i]+capo)+'</b></div>').join('')
  el('StringsTitle').textContent=capo?'空弦测试 · 夹第 '+capo+' 品':'空弦测试 · 不夹变调夹'
 }
 async function devices(t){
  const list=await MicIn.list()
  if(test!==t||!el('Source'))return
  let field=el('Source')
  field.replaceChildren(new Option('系统默认麦克风',''))
  list.forEach((d,i)=>field.add(new Option(d.label||'麦克风 '+(i+1),d.deviceId)))
  if(cfg.device&&!list.some(d=>d.deviceId===cfg.device))field.add(new Option('上次选择的麦克风',cfg.device))
  field.value=cfg.device
 }
 function stopPlayback(t){
  if(t.player){t.player.onended=null;try{t.player.stop()}catch{}t.player.disconnect();t.player=null}
  if(el('Listen'))el('Listen').textContent='回放'
 }
 function stopInput(t){
  clearInterval(t.timer);clearTimeout(t.timeout)
  const s=t.input;t.input=null
  if(s)MicIn.close(s)
  if(t.recording){t.recording=null;t.audio=null}
  if(!el('Start'))return
  el('Start').textContent='重新测试';el('Start').disabled=false;el('Status').textContent='已停止'
  el('Record').textContent='试录 5 秒';el('Record').disabled=true;el('Listen').disabled=!t.audio
  el('Boost').value=0;el('Rms').textContent='— dBFS';el('Info').textContent='';el('Fill').style.setProperty('--gap','100%');el('Peak').style.left='0%';el('Db').textContent='— dBFS'
  document.querySelector('.scMeter').setAttribute('aria-valuenow','-108')
 }
 function dispose(){
  if(!test)return
  const t=test;test=null;stopInput(t);stopPlayback(t);t.audio=null
  navigator.mediaDevices?.removeEventListener?.('devicechange',t.deviceChange)
 }
 function analyze(t,f){
  const s=t.input
  if(!s)return
  if(f.t<t.time+1){t.noise.push(f.rms);return}
  if(t.floor===null)t.floor=MicIn.floor(t.noise)
  t.loudest=Math.max(t.loudest,s.rawLevel)
  if(f.rms<t.floor){t.run=0;return}
  if(f.attack!==null)t.hits++
  let best=Ear.leadPitch(f.peaks,[],true)
  if(best==null){t.run=0;return}
  const m=Math.round(best)
  if(t.candidate===m)t.run++;else{t.candidate=m;t.run=1}
  if(t.run<3)return
  t.lastPitch={m,freq:hz(best),time:performance.now()}
  const string=[6,5,4,3,2,1].find(i=>Math.abs(best-midi[i]-capo)<.48)
  t.match=string||null
  if(string&&t.run>=5)t.detected.add(string)
 }
 function paint(t){
  const s=t.input
  if(test!==t||!s||!el('Start'))return
  const now=performance.now(),age=now-t.started
  const db=MicIn.db(s.rawPeak||0),w=Math.max(0,Math.min(100,(db+108)/1.08))
  t.peak=Math.max(w,t.peak-1.2)
  el('Db').textContent=(db<-108?'低于 −108':db)+' dBFS'
  document.querySelector('.scMeter').setAttribute('aria-valuenow',Math.max(-108,Math.min(db,0)))
  el('Fill').style.setProperty('--gap',(100-w)+'%');el('Peak').style.left=t.peak+'%'
  const rms=MicIn.db((s.rawLevel||0)*MicIn.amp())
  el('Rms').textContent=(rms<=-120?'静音':rms)+' dBFS'
  el('Boost').value=Math.max(0,rms+108)
  const filters=['noiseSuppression','echoCancellation','autoGainControl'].filter(k=>s.settings[k]===true)
  el('Info').textContent='原始 RMS '+MicIn.db(s.rawLevel||0)+' dBFS · '+(s.settings.sampleRate||ac.sampleRate)+' Hz'+(filters.length?' · 语音处理仍开启':'')
  el('Hits').textContent=t.hits
  const recent=t.lastPitch&&now-t.lastPitch.time<1400
  if(!recent){el('Pitch').textContent='—';el('Hz').textContent='— Hz'}
  if(recent){
   el('Pitch').textContent=MicIn.noteName(t.lastPitch.m)
   el('Hz').textContent=t.lastPitch.freq.toFixed(1)+' Hz'
   el('Pitch').style.color=recent?'var(--mint)':'var(--muted)'
  }
  for(let d of $$('[data-string-test]')){
   const i=Number(d.dataset.stringTest)
   d.classList.toggle('heard',t.detected.has(i));d.classList.toggle('current',!!recent&&i===t.match)
  }
  const issue=age>1800?MicIn.problem(s):''
  el('Status').textContent=issue?'检查输入':t.floor===null?'测量底噪':t.recording?'试录中':recent?'检测到音高':'正在收音'
  el('Device').textContent=s.label+(s.stereo?' · '+(s.useRight?'右':'左')+'声道':' · 单声道')
  if(t.recording)el('Record').textContent='录制中 '+Math.ceil((t.recording.length-t.written)/ac.sampleRate)+' s'
  if(now<t.grace)return
  if(issue)tip(issue,'warn')
  else if(s.overload>now)tip('原始输入接近失真。把麦克风移远，或调低电脑的输入音量。','warn')
  else if(t.floor===null)tip('先保持安静 1 秒，正在测量环境底噪。')
  else if(t.detected.size===6)tip('六根弦的目标音都检测到了。可以去跟练，先选“只弹琴”。','ok')
  else if(recent&&t.match&&t.detected.has(t.match))tip('检测到 '+t.match+' 弦目标音，已匹配 '+t.detected.size+' / 6。请继续逐根拨弦。','ok')
  else if(recent)tip('检测到音高 '+MicIn.noteName(t.lastPitch.m)+'。请核对变调夹和调弦，逐根拨空弦。')
  else if(age>3600&&!t.hits&&s.maxPeak<.0004)tip('原始声音很弱。先选电脑内置麦克风并靠近琴身，再提高识别增益。','warn')
  else if(age>5000&&!t.detected.size)tip('有输入，但还没辨清空弦。试录 5 秒回放，若只有人声请切换麦克风，并关闭系统或耳机的语音降噪。','warn')
  else if(t.detected.size)tip('已匹配 '+t.detected.size+' / 6。等上一根弦停下再拨下一根。')
  else tip('请从六弦开始，依次拨响每根空弦。绿色表示检测到相应音高。')
 }
 function record(t,block){
  if(!t.recording)return
  const n=Math.min(t.recording.length-t.written,block.length)
  t.recording.set(block.subarray(0,n),t.written);t.written+=n
  if(t.written===t.recording.length){
   t.audio=t.recording;t.recording=null;stopInput(t)
   tip('已录 5 秒，麦克风已关闭。点“回放”听原始收音，确认能否听清琴声。','ok')
  }
 }
 async function start(t){
  stopPlayback(t);stopInput(t)
  t.audio=null;el('Listen').disabled=true
  const s=t.input={}
  el('Start').disabled=false;el('Start').textContent='取消连接';el('Status').textContent='正在连接'
  tip('请允许浏览器使用麦克风。')
  try{
   await MicIn.open(s,f=>analyze(t,f),a=>record(t,a),()=>{if(t.input===s){stopInput(t);tip('麦克风已断开，请切换设备。','warn')}})
   if(t.input!==s||test!==t||!$('box').open){MicIn.close(s);return}
   reset(t);devices(t);el('Start').textContent='停止测试';el('Record').disabled=false;el('Listen').disabled=true
   if(s.switched){tip('上次的麦克风已断开，已改用系统默认输入。');t.grace=performance.now()+2200}
   t.timer=setInterval(()=>paint(t),75)
   t.timeout=setTimeout(()=>{if(t.input===s){stopInput(t);tip('测试满 2 分钟，已关闭麦克风。可重新测试。')}},120000)
   paint(t)
  }catch(e){if(test!==t||t.input!==s)return;stopInput(t);tip(MicIn.error(e),'warn');devices(t)}
 }
 window.openSoundCheck=()=>{
  dispose();stop();render();openBox('收音测试',template)
  const t=test={};reset(t);gain(cfg.gain)
  t.deviceChange=()=>devices(t);navigator.mediaDevices?.addEventListener?.('devicechange',t.deviceChange)
  devices(t);el('Channel').value=cfg.channel
  el('Source').onchange=e=>{cfg.device=e.target.value;MicIn.save();if(t.input)start(t);else{reset(t);tip('已选择输入设备，请开始测试。')}}
  el('Channel').onchange=e=>{cfg.channel=e.target.value;MicIn.save();reset(t);if(t.input)t.input.maxPeak=0}
  el('Gain').oninput=e=>{const old=MicIn.amp();gain(e.target.value);const k=MicIn.amp()/old;t.noise=t.noise.map(v=>v*k);if(t.floor!==null)t.floor=MicIn.floor(t.noise)}
  el('Auto').onclick=()=>{
   const v=MicIn.suggestedGain(t.loudest,t.noise,t.hits)
   if(v===null){tip('先开始测试，安静 1 秒后清楚地拨两下弦，再试自动调整。','warn');t.grace=performance.now()+3000;return}
   el('Gain').value=v;el('Gain').dispatchEvent(new Event('input'))
   tip('识别增益已设为 +'+v+' dB。原始电平和回放音量保持不变。','ok');t.grace=performance.now()+3000
  }
  el('Start').onclick=()=>{if(t.input){stopInput(t);tip('收音已停止。设置已应用到跟练。')}else start(t)}
  el('Reset').onclick=()=>{if(t.input){reset(t);t.input.maxPeak=0}else start(t)}
  el('Record').onclick=()=>{
   if(!t.input||t.recording)return
   t.recording=new Float32Array(ac.sampleRate*5);t.written=0;t.audio=null;el('Record').disabled=true
   tip('正在试录 5 秒，请弹琴或唱一句。');t.grace=performance.now()+5200
  }
  el('Listen').onclick=()=>{
   if(t.player){stopPlayback(t);return}
   if(!t.audio)return
   audio()
   const buffer=ac.createBuffer(1,t.audio.length,ac.sampleRate);buffer.copyToChannel(t.audio,0)
   const player=t.player=ac.createBufferSource();player.buffer=buffer;player.connect(ac.destination)
   player.onended=()=>{if(t.player===player){t.player=null;player.disconnect();el('Listen').textContent='回放'}}
   player.start();el('Listen').textContent='停止回放'
  }
  el('Go').onclick=()=>{dispose();$('mic').click()}
 }
 $('checkSound').onclick=window.openSoundCheck
 $('box').addEventListener('close',()=>{if(!$('box').open)dispose()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&test){dispose();$('box').close()}})
 window.addEventListener('pagehide',dispose)
})()
