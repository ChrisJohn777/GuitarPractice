(()=>{
 const glyph='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/></svg>'
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition
 let session=null,last=null
 const status=(dt,s)=>s===1?'合拍':(dt<0?'早 ':'晚 ')+Math.round(Math.abs(dt)*1000)+' ms'
 const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
 const meter=$('listenBar')
 $('mic').innerHTML=glyph+'实时跟练'
 function plan(){
  let [lo,hi]=limits()
  if(mode===2)lo=starts[B]
  return buildPlan(lo,hi,bpm)
 }
 function buildPlan(lo,hi,tempo){
  const unit=15/tempo,seq=steps.filter(s=>s.pos>=lo&&s.pos<hi),dur=(hi-lo)*unit,chs=[],hits=[],lyrics=[]
  for(const s of seq){
   let b=bars[s.b],t=s.t,at=(s.pos-lo)*unit,c=chord(b,t),x=b.p.find(p=>p.t===t)?.x,v=b.v.find(k=>k.t===t)
   let info={...s,c,at}
   if(chs.at(-1)?.c!==c){if(chs.length)chs.at(-1).end=at;chs.push({...info,end:dur})}
   if(x&&!/^[~HS]/.test(x))hits.push({...info,x,tones:parsePick(x,c).map(([str,f])=>midi[str]+capo+f)})
   if(v?.word&&v.x[1]!=='~')lyrics.push({...info,ch:v.word.ch,note:v.pitch??notes[v.x[0]]})
  }
  let ref=''
  for(let a of lyrics){a.start=ref.length;ref+=norm(a.ch);a.stop=ref.length}
  return {first:seq[0].b,last:seq.at(-1).b,lo,hi,unit,dur,seq,chs,hits,lyrics,ref,models:Ear.shapeNotes({...stock.shapes,...presets,...shapes},midi,capo),part:bars[seq[0].b].part}
 }
 function settings(){
  stop();render()
  if(!readySong())return editCurrent()
  const p=plan(),disabled=!SR||!p.lyrics.length
  openBox('实时跟练','<div class="takeName"></div><p>预备四拍后开始，结束时逐小节评节奏。只弹琴和弹唱按拨弦起音评分，只唱歌按唱词起音评分。只弹琴可评和弦与力度。补偿设为 0 时自动检测预备拍回声。</p><div class="choices" id="modes"><button class="opt active">弹唱</button><button class="opt">只弹琴</button><button class="opt" '+(!p.lyrics.length?'disabled':'')+'>只唱歌</button></div><label class="toggleLine"><input type="checkbox" id="clk">跟练时保留节拍器（建议戴耳机）</label><label class="toggleLine"><input type="checkbox" id="speech" '+(disabled?'disabled':'')+'>核对唱词文字</label><p id="privacy"></p><details><summary>收音与延迟</summary><p>手机放在琴和嘴之间，先用标准调弦，夹第 '+capo+' 品。合奏时人声和吉他可能互相干扰。单独唱或弹能减少误判。延迟补偿会从检测时间中扣除，蓝牙设备建议先关闭。</p><label>延迟补偿 <output id="offsetText">0</output> ms<input type="range" min="-120" max="450" step="10" value="0" id="offset"></label></details><div class="choices"><button class="primary" id="begin">'+glyph+'允许麦克风并开始</button></div><p class="warning" id="micError" role="alert"></p>')
  document.querySelector('.takeName').textContent=Rhythm.rangeName(p)+' · '+bpm+' BPM · '+Math.round(p.dur)+' 秒'
  $('privacy').textContent='音频默认在本机分析，不保存录音。'+(!p.lyrics.length?'本段没有唱词。':!SR?'此浏览器没有文字识别。可比较旋律或单唱起音。':'勾选后使用浏览器的语音识别，语音可能发送至其服务商。文字结果可能滞后或有同音字。')+(p.lyrics.length&&!p.lyrics.some(a=>a.note)?' 本段没有旋律音高，选“只唱歌”可估计咬字时间。':'')
  document.querySelector('.takeName').insertAdjacentHTML('afterend','<button class="micLink" id="precheck">'+icon('wave')+'收音测试 · +'+MicIn.config.gain+' dB</button>')
  $('precheck').onclick=()=>openSoundCheck()
  let kind=0
  $$('#modes button').forEach((a,i)=>a.onclick=()=>{kind=i;$$('#modes button').forEach((b,j)=>b.classList.toggle('active',i===j));$('speech').disabled=disabled||i===1})
  $('offset').oninput=e=>$('offsetText').value=e.target.value
  $('begin').onclick=()=>begin(p,kind,$('clk').checked,!$('speech').disabled&&$('speech').checked,+$('offset').value/1000)
 }
 function release(s){
  clearInterval(s.timer);clearTimeout(s.finishTimer);clearTimeout(s.watchdog);s.active=false
  MicIn.close(s)
  if(s.sr){s.sr.onend=s.sr.onresult=s.sr.onerror=null;try{s.sr.abort()}catch{}}
  session=null
  meter.hidden=true;document.body.classList.remove('listening');intro=0
 }
 function abort(){
  if(!session)return
  const s=session;release(s);stop();render()
 }
 window.cancelListen=abort
 function speechStart(s){
  try{
   let rec=s.sr=new SR()
   rec.lang=/[\u3400-\u9fff]/.test(s.ref)?'zh-CN':'en-US';rec.interimResults=true;rec.continuous=true;rec.maxAlternatives=1
   rec.onresult=e=>{
    if(session!==s)return
    let text=''
    for(let i=0;i<e.results.length;i++)text+=e.results[i][0].transcript
    s.heard=norm(text).slice(0,Math.max(250,s.ref.length+20));s.match=Ear.align(s.ref,s.heard)
   }
   rec.onerror=e=>{if(session===s)s.speechMsg=e.error==='not-allowed'?'未获语音识别权限':e.error==='network'?'语音服务未连接':'文字识别不可用'}
   rec.onend=()=>{if(!s.heard&&!s.speechMsg)s.speechMsg='未识别到文字'}
   rec.start()
  }catch{s.speechMsg='文字识别不可用'}
 }
 async function begin(p,kind,click,speech,offset,take=null){
  const button=$('begin');button.disabled=true;$('micError').textContent='正在连接麦克风…'
  const s=session={...p,take,kind,click,speech,offset,frames:[],attacks:[],heard:'',speechMsg:'',level:0,noise:[],tally:0}
  try{
   s.watchdog=setTimeout(()=>{if(session===s)abort()},(s.dur+16*s.unit+30)*1000)
   await MicIn.open(s,f=>frame(s,f),(a,at)=>{s.probe?.(a,at);if(take&&s.active)Takes.write(s,a,at)},()=>{if(session===s)finish(s,true)})
   if(session!==s||!$('box').open||!button.isConnected){if(session===s)release(s);return}
   if(take)Takes.init(s)
   s.active=true;$('box').close()
   clearTimeout(s.watchdog)
   s.watchdog=setTimeout(()=>{if(session===s)abort()},(s.dur+16*s.unit+10)*1000)
   s.zero=ac.currentTime+.12+16*s.unit
   s.levels=new Map()
   if(!offset)s.probe=Coach.probe(s.zero,s.unit,ac.sampleRate,d=>{
    if(d!=null){s.offset=d;s.auto=true}
    s.probe=null
   })
   for(let i=4;i>0;i--)tone(i===4?1480:1020,s.zero-i*4*s.unit,.07,.13,'k')
   s.nextClick=0;s.lastStep=-2;s.lastUpdate=-10
   meter.hidden=false;document.body.classList.add('listening')
   $('meterTitle').textContent='预备 · '+bpm+' BPM';$('endTake').textContent=take?.round?'结束连练 · 第 '+take.round+' 轮':'结束'
   $('heardLine').hidden=!speech;$('heardLine').textContent='文字识别准备中'
   $('listenBar').scrollIntoView({block:'nearest'})
   document.querySelector('.stage').scrollIntoView({block:'start'})
   tick(s);s.timer=setInterval(()=>tick(s),25)
  }catch(e){
   if(session!==s)return
   release(s);button.disabled=false
   if($('micError'))$('micError').textContent=MicIn.error(e)
  }
 }
 function frame(s,f){
  if(!s.active||!s.zero)return
  const time=f.t-s.zero-s.offset
  s.level=Math.max(f.rms,s.level*.9)
  if(time<-.35){s.noise.push(f.rms);return}
  if(s.floor===undefined)s.floor=MicIn.floor(s.noise)
  if(f.rms<s.floor)return
  if(f.attack!=null){
   const a=f.attack-s.zero-s.offset
   if(a>-.25&&a<=s.dur+.06){s.attacks.push(a);s.levels.set(a,f.rms)}
  }
  const last=s.attacks.at(-1)
  if(f.sampleTime-s.zero-s.offset-last<.075)s.levels.set(last,Math.max(f.rms,s.levels.get(last)))
  s.firstHit??=0
  while(s.hits[s.firstHit]?.at<time-1.1)s.firstHit++
  const mask=[]
  if(s.kind!==2)for(let i=s.firstHit;s.hits[i]?.at<=time+.07;i++)mask.push(...s.hits[i].tones)
  s.frames.push({t:time,peaks:f.peaks,pitch:Ear.leadPitch(f.peaks,mask)})
 }
 const pitchGap=(x,y)=>Math.abs(((x-y+126)%12)-6)
 function voice(s,a,i){
  const w=Math.min(.30,s.unit*1.02),end=Math.min(a.at+w,(s.lyrics[i+1]?.at??s.dur)-.035)
  if(!a.note&&s.kind===2)return null
  let frames=s.frames.filter(f=>f.t>=Math.max(a.at-w-.15,(s.lyrics[i-1]?.at??-2))&&f.t<end+.06&&f.pitch!=null)
  let pitch=a.note;const fits=f=>f&&pitchGap(f.pitch,pitch)<.79
  let candidates=[]
  for(let j=0;j<frames.length;j++){
   const f=frames[j],prev=frames[j-1]
   if(!a.note){
    pitch=f.pitch
    if(!fits(frames[j+2])||!fits(frames[j+3])||frames[j+3].t-f.t>.069)continue
   }
   if(f.t<a.at-w||i>0&&f.t<(a.at+s.lyrics[i-1].at)/2||!fits(f)||!fits(frames[j+1])||frames[j+1].t-f.t>.045)continue
   if(prev&&fits(prev)&&f.t-prev.t<.08)continue
   candidates.push(f.t-a.at)
  }
  if(!candidates.length)return null
  const dt=candidates.sort((a,b)=>Math.abs(a)-Math.abs(b))[0]
  return {dt,state:Math.abs(dt)<Math.min(.135,s.unit*.54)?1:-1}
 }
 function assess(s,now){
  let range=Math.min(.28,s.unit*.91),tol=Math.min(.107,s.unit*.42)
  const beats=Ear.onsetVerdict(s.attacks,s.hits.map(k=>k.at),range,tol)
  const alone=s.kind===2?Ear.onsetVerdict(s.attacks,s.lyrics.map(k=>k.at),range,tol):[]
  return {
   changes:s.chs.filter(c=>c.at<now).map(a=>({...a,...Ear.chordVote(s.frames.filter(f=>f.t>a.at+.035&&f.t<Math.min(now,a.end-.02)),s.models,a.c,s.hits.filter(h=>h.at>=a.at&&h.at<a.end).flatMap(h=>h.tones))})),
   rhythm:s.hits.map((a,i)=>({...a,...beats[i],db:beats[i]?20*Math.log10(s.levels.get(beats[i].time)):null})).filter(a=>a.at<now&&(a.state||a.at<now-range)),
   singing:s.lyrics.map((a,i)=>({...a,...(s.kind===2?alone[i]:voice(s,a,i)),wordOK:s.match&&a.stop>a.start&&s.match.indices.slice(a.start,a.stop).every(j=>j>=0)})).filter(a=>a.at<now&&(a.state||a.at<now-range))
  }
 }
 // Keep metering responsive even at the end of a long take. At finish,
 // assess the complete session on the original continuous clock.
 function feedback(s,now){
  if(s.dur<24)return assess(s,now)
  const from=now-5
  return assess({...s,frames:s.frames.filter(f=>f.t>=from-1),attacks:s.attacks.filter(t=>t>=from-.3),
   chs:s.chs.filter(c=>c.at<now&&c.end>=from),hits:s.hits.filter(h=>h.at>=from&&h.at<=now+.4),
   lyrics:s.lyrics.filter(a=>a.at>=from&&a.at<=now+.4)},now)
 }
 function tile(id,label,state=0){let a=$(id);a.textContent=label;a.dataset.state=state}
 function tick(s){
  if(session!==s)return
  const now=ac.currentTime-s.zero
  if(now>s.dur+.26+Math.max(s.offset,0)){
   if(s.sr&&!s.closing){
    s.closing=true;try{s.sr.stop()}catch{};s.stream.getTracks().forEach(t=>t.enabled=false)
    $('meterTitle').textContent='核对唱词…';clearInterval(s.timer);s.finishTimer=setTimeout(()=>finish(s),650);return
   }
   return finish(s)
  }
  if(s.speech&&now>-.65&&!s.sr&&!s.speechMsg)speechStart(s)
  if(s.click&&s.nextClick<s.dur&&s.nextClick<now+.12){tone(980,s.zero+s.nextClick,.045,.065,'k');s.nextClick+=4*s.unit}
  const pos=s.lo+now/s.unit,k=Math.max(0,s.seq.findLastIndex(st=>st.pos<=pos)),lead=Math.max(0,Math.min(4,Math.ceil(-now/(4*s.unit))))
  if(s.lastStep!==k||intro!==lead){s.lastStep=k;B=s.seq[k].b;T=s.seq[k].t;intro=lead;render()}
  if(now-s.lastUpdate<.105)return
  s.lastUpdate=now
  $('signal').style.width=Math.min(100,Math.max(0,(MicIn.db(s.level)+108)/1.08))+'%'
  $('meterTitle').textContent=lead?'预备 '+lead+' · 请保持安静':(s.track?.muted?'输入静音':!s.blockCount?'等待输入':s.maxPeak<.000002?'信号为零':!s.frames.length?(s.take?'录制中，等待琴声':'等待琴声'):s.take?'录制中':'监听中')+' · '+Math.max(0,Math.ceil(s.dur-now))+' 秒'
  if(!lead){
   const fault=MicIn.problem(s)
   $('meterTitle').textContent=fault||($('meterTitle').textContent+' · 识别 '+MicIn.db(s.level)+' dBFS')
  }
  let r=feedback(s,now),c=r.changes.at(-1),h=r.rhythm.at(-1),a=r.singing.at(-1)
  tile('earChord',s.kind===2?'已关闭':c?.label||'等和弦',s.kind===2?0:c?.state)
  tile('earBeat',s.kind===2?'已关闭':h?.state?status(h.dt,h.state):h?'未辨清':'等起音',s.kind===2?0:h?.state)
  tile('earVoice',s.kind===1?'已关闭':!s.lyrics.length?'器乐段':a?a.ch+' · '+(a.state?status(a.dt,a.state):a.wordOK?'字匹配':'未辨清'):'等开口',s.kind===1?0:a?.state)
  if(s.speech)$('heardLine').textContent=s.heard?'听到「'+s.heard.slice(-24)+'」 · 匹配 '+s.match.count+'/'+s.ref.length+' 字':s.speechMsg||'等待文字识别'
 }
 function finish(s,early=false){
  if(s!==session)return
  const now=Math.min(s.dur+.4,ac.currentTime-s.zero)
  if(now<=.05||!s.zero){abort();return}
  const r=assess(s,now)
  const inputIssue=MicIn.problem(s)
  release(s);stop()
  B=s.seq[0].b;T=s.seq[0].t;render()
  if(s.take){Takes.finish(s,r,now,inputIssue,early);return}
  const locationOf=h=>s.first===s.last?'':(bars[s.first].part!==bars[s.last].part?(bars[h.b].part+1)+'句 ':'')+Chain.position(h.b)+'节 · '
  const summary=arr=>arr.filter(a=>a.state===1).length+' / '+arr.filter(a=>a.state).length+' · 共 '+arr.length
  const rows=(title,arr,kind)=>{
   if(!arr.length)return ''
   return '<div class="takeRow"><b>'+title+'</b><span>符合 / 可判断　'+summary(arr)+'</span></div><div class="marks">'+arr.map(a=>'<button data-jump="'+a.b+','+a.t+'" data-state="'+(a.state||0)+'"><b>'+locationOf(a)+(kind===0?nameOf(a.c):kind===1?'第 '+(Math.floor(a.t/4)+1)+' 拍'+['',' e',' &',' a'][Math.round(a.t)%4]:a.ch)+'</b><span>'+(kind===0?a.label:a.state?status(a.dt,a.state):'未辨清')+'</span>'+(kind===2&&s.heard?'<small>'+(a.wordOK?'字匹配':'字待核对')+'</small>':'')+'</button>').join('')+'</div>'
  }
  const data=s.kind===2?[]:r.rhythm.filter(h=>h.state)
  let msg=!s.frames.length?'声音太弱，未能判断。靠近麦克风后再试。':data.length?'可辨起音的平均绝对偏差为 '+Math.round(data.reduce((t,h)=>t+Math.abs(h.dt),0)*1000/data.length)+' 毫秒。':'没有足够清晰的吉他起音。'
  if(s.kind===2&&s.frames.length)msg='按人声起音估计入拍时间，连唱时可能漏检。'
  if(s.kind!==2&&data.length){
   const off=data.filter(h=>h.state===-1).sort((a,b)=>Math.abs(b.dt)-Math.abs(a.dt))[0]
   if(off)msg+=' 重点练 '+locationOf(off)+nameOf(off.c)+' 第 '+(Math.floor(off.t/4)+1)+' 拍，'+(off.dt<0?'稍等一下再拨。':'提前准备右手。')
  }
  if(inputIssue&&!s.frames.length)msg=inputIssue
  if(s.speech)msg+=s.heard?' 识别到「'+s.heard+'」，按顺序匹配 '+s.match.count+' / '+s.ref.length+' 字。':(' '+(s.speechMsg||'没有识别到唱词文字。'))
  let html='<p class="resultMsg"></p><div class="choices"><button class="primary" id="retry">再练一遍</button><button class="opt" id="adjust">调整设置</button><button class="opt" id="postcheck">收音测试</button></div>'
  html=Rhythm.live(s,r,now)+html
  html+=s.kind===2?'':rows('右手节奏',r.rhythm,1)+rows('和弦识别',r.changes,0)
  if(s.kind!==1)html+=rows('唱词入拍估计',r.singing,2)
  html+='<p>点任意标记回到原拍。灰色表示证据不足，不计对错。'+(s.kind===0?'混合收音可能混淆人声与拨弦。':'')+'唱词时间按声音变化估计，文字单独核对。起音容差约 ±'+Math.round(Math.min(.107,s.unit*.42)*1000)+' 毫秒。</p>'
  last={html,msg,kind:s.kind,click:s.click,speech:s.speech,offset:s.auto?0:s.offset,b:B,t:T,mode,bpm,chain:chain&&{...chain}}
  $('reviewTake').hidden=false;review()
 }
 function review(){
  if(!last)return
  stop();render()
  openBox('本次跟练 · '+last.bpm+' BPM',last.html)
  document.querySelector('.resultMsg').textContent=last.msg
  $$('[data-jump]').forEach(a=>a.onclick=()=>{$('box').close();jump(...a.dataset.jump.split(',').map(Number),true)})
  $('adjust').onclick=settings
  $('postcheck').onclick=()=>openSoundCheck()
  $('retry').onclick=()=>{
   const v=last;chain=v.chain;mode=v.mode;bpm=v.bpm;B=v.b;T=v.t;render();settings()
   $$('#modes button')[v.kind].click();$('speech').checked=v.speech;$('clk').checked=v.click;$('offset').value=v.offset*1000;$('offsetText').value=v.offset*1000
   $('begin').click()
  }
 }
 $('rhythmScore').onclick=()=>Rhythm.history(buildPlan)
 window.addEventListener('DOMContentLoaded',()=>{
  if(location.hash==='#chain')Chain.picker()
  else if(location.hash==='#intro-score'&&!custom)Rhythm.history(buildPlan,0)
  else if(location.hash==='#rhythm-score')Rhythm.history(buildPlan)
 })
 $('compare').onclick=()=>{
  stop();render()
  if(!readySong())return editCurrent()
  Takes.show(plan(),begin)
 }
 $('mic').onclick=settings;$('reviewTake').onclick=review
 $('endTake').onclick=()=>{if(session)finish(session,true)}
 $('box').addEventListener('close',()=>{if(session&&!session.active)abort()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)abort()})
 window.addEventListener('pagehide',abort)
 window.addEventListener('keydown',e=>{if(session){if(e.code==='Space'||e.key==='Escape'){
   e.preventDefault()
   if(session.take?.round&&session.active&&e.code==='Space')finish(session,true)
   else abort()
  }e.stopImmediatePropagation()}},true)
 document.addEventListener('click',e=>{if(session?.active&&!e.target.closest('#endTake')){e.preventDefault();e.stopImmediatePropagation();if(e.target.closest('#play'))finish(session,true)}},true)
 window.clearReview=()=>{Rhythm.clearLive();last=null;$('reviewTake').hidden=true}
})()
