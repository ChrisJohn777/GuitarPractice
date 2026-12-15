// Recording is opt-in. The ordinary live lesson never calls init or write.
const Takes=(()=>{
 $('toggleTools').onclick=()=>{
  const tools=$('otherTools'),button=$('toggleTools')
  tools.hidden=!tools.hidden
  button.setAttribute('aria-expanded',String(!tools.hidden))
  button.textContent=tools.hidden?'更多工具 ▾':'收起工具 ▴'
 }
 const pad=.26, names=['本次录音','谱面示范','上次录音','最佳录音'], colors=['#89eed0','#bbafff','#f8c48d','#9bcaff']
 let current,dbJob,offset=0,click=false,preferredTrack='2'
 const temp=new Map()
 function db(){
  return dbJob??=new Promise((resolve,reject)=>{
   const req=indexedDB.open('strings-recordings',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('pairs')
   req.onerror=req.onblocked=()=>reject(Error('storage'))
   req.onsuccess=()=>resolve(req.result)
  })
 }
 async function pairs(key,value){
  const d=await db()
  return new Promise((ok,no)=>{
   const tx=d.transaction('pairs',value?'readwrite':'readonly'),store=tx.objectStore('pairs')
   let req=!value?store.get(key):key===null?store.clear():value.length?store.put(value,key):store.delete(key)
   tx.oncomplete=()=>ok(value||req.result||[])
   tx.onabort=tx.onerror=()=>no(Error('storage'))
  })
 }
 async function load(key){
  if(temp.has(key))return temp.get(key)
  try{return await pairs(key)}catch{return []}
 }
 function init(s){
  // For extended takes use a compact mono buffer. Detection still uses the
  // original source at full rate. Align downsampled blocks by absolute time.
  s.decimate=s.dur>60?2**Math.max(0,Math.floor(Math.log2(ac.sampleRate/16000))):1
  s.rate=ac.sampleRate/s.decimate
  s.pcm=new Float32Array(Math.ceil((s.dur+pad*2)*s.rate))
  s.samples=0
 }
 // Place raw, pre-gain samples on the score clock. Preserve a short pickup.
 function write(s,a,at){
  if(s.decimate>1){
   const k=s.decimate,small=new Float32Array(Math.ceil(a.length/k))
   for(let i=0;i<a.length;i++)small[Math.floor(i/k)]+=a[i]/Math.min(k,a.length-k*Math.floor(i/k))
   a=small
  }
  const i=Math.round((at-s.zero-s.offset+pad)*s.rate)
  const lo=Math.max(0,-i),hi=Math.min(a.length,s.pcm.length-i)
  if(hi<=lo)return
  s.pcm.set(a.subarray(lo,hi),i+lo)
  s.samples=Math.max(s.samples,i+hi)
 }
 function estimate(s,r,now){
  const byTime=new Map(r.rhythm.map(x=>[x.at,x]))
  let cursor=0
  return s.hits.map((h,i)=>{
   const b=byTime.get(h.at)
   if(h.at>=now||!b?.state)return {}
   const result={ms:Math.round(b.dt*1000),state:b.state,db:b.db}
   if(h.tones.length!==1)return result
   const start=h.at+b.dt,end=Math.min(start+.21,(s.hits[i+1]?.at??now)+(byTime.get(s.hits[i+1]?.at)?.dt??0)-.035)
   const votes=new Map()
   while(s.frames[cursor]?.t<start+.04)cursor++
   for(let j=cursor;s.frames[j]?.t<=end;j++){
    const f=s.frames[j]
    const m=Ear.leadPitch(f.peaks)
    if(m!=null){const k=Math.round(m);votes.set(k,(votes.get(k)||0)+1)}
   }
   const best=[...votes].sort((a,b)=>b[1]-a[1])[0]
   if(best&&best[1]>=3&&best[1]>=.6*[...votes.values()].reduce((a,b)=>a+b,0))result.note=best[0]
   return result
  })
 }
 function finish(s,r,now,issue,early){
  const view=s.take
  const max=s.pcm.reduce((a,b)=>Math.max(a,Math.abs(b)),0)
  if(max<.000002||!s.samples){
   show(view.p,view.begin,issue||'这次没有收到琴声，保留了原来的录音。请先做收音测试。')
   return
  }
  const clip={pcm:s.pcm,rate:s.rate,time:Date.now(),max,seconds:Math.min(s.dur,Math.max(0,s.samples/s.rate-pad)),notes:estimate(s,r,now),
   chords:r.changes.map(c=>({name:nameOf(c.c),label:c.label,state:c.state})),offset:s.offset,auto:s.auto,kind:s.kind}
  const items=[clip,...view.items.slice(0,1)]
  temp.set(view.key,items)
  const message=issue||(!s.attacks.length?'已录到声音，但没有辨清起音。请回听并检查收音。':'')
  show(view.p,view.begin,message,!early&&!issue&&view.round?view.round:0)
  pairs(view.key,items).then(()=>{
   if(temp.get(view.key)===items)temp.delete(view.key)
   if(current?.items===items&&$('takeStore'))$('takeStore').textContent='已保存到此浏览器。'
  }).catch(()=>{
   if(current?.items===items&&$('takeStore'))$('takeStore').textContent='本地存储不可用，仅本页暂存，请下载 WAV。'
  })
 }
 function wav(clip){
  const n=Math.min(clip.pcm.length,Math.ceil((clip.seconds+2*pad)*clip.rate))
  const a=new ArrayBuffer(44+n*2),d=new DataView(a)
  const str=(i,s)=>[...s].forEach((c,j)=>d.setUint8(i+j,c.charCodeAt(0)))
  const u=(i,x)=>d.setUint32(i,x,true),h=(i,x)=>d.setUint16(i,x,true)
  str(0,'RIFF');u(4,36+2*n);str(8,'WAVEfmt ');u(16,16);h(20,1);h(22,1)
  u(24,clip.rate);u(28,clip.rate*2);h(32,2);h(34,16);str(36,'data');u(40,n*2)
  for(let i=0;i<n;i++)d.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,clip.pcm[i]))*32767),true)
  return new Blob([a],{type:'audio/wav'})
 }
 async function reference(p){
  const rate=p.dur>60?16000:32000,ctx=new OfflineAudioContext(1,Math.ceil((p.dur+2*pad)*rate),rate)
  for(const st of p.seq){
   const b=bars[st.b],x=b.p.find(k=>k.t===st.t)?.x
   if(!x||x==='~')continue
   const next=b.p.find(a=>a.t>st.t)
   const len=next&&/^[HS]/.test(next.x)?(next.t-st.t)*p.unit+.025:Math.min(1.75,p.unit*6.4)
   guitar(x,chord(b,st.t),pad+(st.pos-p.lo)*p.unit,len,ctx,ctx.destination)
  }
  const buffer=await ctx.startRendering(),pcm=buffer.getChannelData(0)
  return {pcm,rate,max:pcm.reduce((a,b)=>Math.max(a,Math.abs(b)),0)}
 }
 function draw(canvas,track,v,id){
  const w=canvas.width=1400,h=canvas.height=104,c=canvas.getContext('2d')
  const y=h/2,scale=w/v.duration
  c.fillStyle='#ffffff22'
  for(const st of v.p.seq)if(st.t%4===0)c.fillRect((pad+(st.pos-v.p.lo)*v.p.unit)*scale,0,st.t?2:4,h)
  c.fillRect(0,y,w,1)
  if(!track)return
  const n=track.pcm.length/w
  c.fillStyle=colors[id]
  for(let x=0;x<w;x+=4){
   let a=0
   for(let j=Math.floor(x*n);j<Math.min((x+4)*n,track.pcm.length);j++)a=Math.max(a,Math.abs(track.pcm[j]))
   const m=Math.sqrt(a/(track.max||1))*(y-3)
   c.fillRect(x,y-m,2.8,2*m)
  }
  if(id!==1)for(let i=0;i<track.notes.length;i++){
   const x=(pad+v.p.hits[i].at)*scale
   c.fillStyle=track.notes[i].state===1?colors[0]:track.notes[i].state===-1?'#ff965d':'#6c7285'
   c.fillRect(x-4,h-7,9,7)
  }
 }
 const fmtMs=m=>m===undefined?'未辨清':!m?'0 ms':(m<0?'早 ':'晚 ')+Math.abs(m)+' ms'
 const mean=arr=>Math.round(arr.reduce((n,x)=>n+Math.abs(x),0)/arr.length)
 function summary(v){
  const [a,b]=v.items
  if(!a)return '预备四拍后开始弹琴，录音时示范自动静音。'
  let text=''
  if(b){
   const both=a.notes.map((n,i)=>i).filter(i=>a.notes[i].state&&b.notes[i]?.state)
   if(both.length){
    const diff=mean(both.map(i=>a.notes[i].ms))-mean(both.map(i=>b.notes[i].ms))
    text+='两次都辨清的 '+both.length+' 处，平均偏差'+(!diff?'与上次相同':(diff<0?'比上次减少 ':'比上次增加 ')+Math.abs(diff)+' ms')
   }else text+='两次没有共同辨清的拨弦'
  }
  return text?text+'。':''
 }
 function halt(v){
  if(!v)return
  cancelAnimationFrame(v.raf)
  if(v.player){
   v.player.onended=null
   for(const {source,gain} of v.mix){source.stop();source.disconnect();gain.disconnect()}
   v.player=null;v.mix=null
  }
  v.chain=null
 }
 function update(v){
  if(current!==v)return
  const pct=v.pos/v.duration*100
  $('takeNeedle').style.left='calc('+pct+'% + var(--label) * '+(1-pct/100)+' - 1px)';$('takeSeek').value=v.pos
  $('takeTime').textContent=v.pos.toFixed(1)+' / '+v.duration.toFixed(1)+' s'
  $('takePlay').innerHTML=icon(v.player?'pause':'play',17)+(v.player?'暂停':v.id===1?'听示范':v.id===2?'听上次':v.id===3?'听最佳':'听本次')
  $$('[data-lane]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.lane===v.id)))
  const at=v.pos-pad
  const i=v.p.hits.findLastIndex(h=>h.at<=at)
  if(i!==v.last){
   v.last=i
   $$('.takeHit').forEach((r,j)=>r.classList.toggle('litHit',i===j))
  }
 }
 // All lanes share the same audio clock. Switching never restarts a source.
 function switchLane(v,id){
  if(!v.tracks[id])return
  if(v.round)endLoop(v,true)
  if(!v.player)return play(v,id,v.pos>=v.duration-.02?0:v.pos)
  const at=ac.currentTime
  v.id=id;v.chain=null
  for(const lane of v.mix){
   const param=lane.gain.gain
   if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(at)
   else {const value=param.value;param.cancelScheduledValues(at);param.setValueAtTime(value,at)}
   param.linearRampToValueAtTime(lane.id===id?lane.level:0,at+.012)
  }
  update(v)
 }
 function play(v,id,start=0,end=v.duration,chain=null,done=null){
  halt(v)
  if(!v.tracks[id]||end<=start)return
  const ctx=audio()
  v.mix=[]
  v.tracks.forEach((clip,i)=>{
   if(!clip)return
   const source=ctx.createBufferSource(),gain=ctx.createGain()
   const buffer=ctx.createBuffer(1,Math.ceil((end-start)*clip.rate),clip.rate)
   buffer.copyToChannel(clip.pcm.subarray(Math.floor(start*clip.rate),Math.ceil(end*clip.rate)),0)
   source.buffer=buffer
   const level=Math.min(40,.55/(clip.max||1))
   gain.gain.value=i===id?level:0
   source.connect(gain);gain.connect(ctx.destination)
   v.mix.push({id:i,source,gain,level})
  })
  const player=v.player=v.mix[0].source
  const when=ctx.currentTime+.015
  v.id=id;v.pos=start;v.chain=chain;v.start=when-start
  player.onended=()=>{
   if(v.player!==player)return
   const next=v.chain
   halt(v)
   if(next)return play(v,next.id,start,end)
   v.pos=end>=v.duration-.01?0:start;update(v)
   if(done&&v.round&&v===current&&$('box').open&&!document.hidden)done()
  }
  for(const lane of v.mix)lane.source.start(when,0,end-start)
  const tick=()=>{
   if(v.player!==player)return
   v.pos=Math.max(start,Math.min(end,ctx.currentTime-v.start))
   $('takeNeedle').style.left='calc('+v.pos/v.duration*100+'% + var(--label) * '+(1-v.pos/v.duration)+' - 1px)';$('takeSeek').value=v.pos
   $('takeTime').textContent=v.pos.toFixed(1)+' / '+v.duration.toFixed(1)+' s'
   if(v.p.hits.findLastIndex(h=>h.at<=v.pos-pad)!==v.last)update(v)
   v.raf=requestAnimationFrame(tick)
  }
  update(v);tick()
 }
 function ab(v,start=0,end=v.duration){
  endLoop(v)

  const id=+$('takeAgainst').value
  if(!v.tracks[id])return play(v,0,start,end)
  play(v,id,start,end,{id:0})
 }
 function rows(v){
  const [a,b]=v.items
  if(!a)return
  $('takeChords').replaceChildren(...a.chords.map(c=>{
   const el=document.createElement('span')
   el.textContent=c.name+' · '+c.label;return el
  }))
  const table=$('takeRows')
  if(!b)table.parentElement.classList.add('singleTake')
  const focus=a.notes.reduce((best,n,i)=>n.state===-1&&Math.abs(n.ms)>Math.abs(a.notes[best]?.ms||0)?i:best,-1)
  v.p.hits.forEach((h,i)=>{
   const r=document.createElement('button'),n=a.notes[i],prev=b?.notes[i]
   r.className='takeHit'
   const part=(bars[v.p.last].part!==v.p.part?(bars[h.b].part+1)+'句 ':'')+Chain.position(h.b)
   const where=part+'-'+(1+Math.floor(h.t/4))+(['','e','&','a'][h.t%4]??'⁺')
   let word=v.p.lyrics.find(l=>l.at===h.at)?.ch
   const cells=[where+(word?' · '+word:''),desc(h.x,h.c)+(h.tones.length===1?' '+MicIn.noteName(h.tones[0]):''),fmtMs(n.ms),n.note==null?'—':MicIn.noteName(n.note),b?fmtMs(prev?.ms):'']
   for(let j=0;j<cells.length;j++){
    const s=document.createElement('span');s.textContent=cells[j]
    if(j===2)s.dataset.state=n.state||0
    if(j===3)s.className='pitchRef'
    r.append(s)
   }
   r.onclick=()=>ab(v,Math.max(0,pad+h.at-.24),Math.min(v.duration,pad+h.at+Math.max(.52,v.p.unit*3)))
   if(i===focus){
    const cue=$('takeFocus')
    cue.hidden=false
    cue.textContent='重点回听　'+where+(word?'「'+word+'」':'')+' · '+desc(h.x,h.c)+' · '+fmtMs(n.ms)+'　▶'
    cue.onclick=r.onclick
   }
   table.append(r)
  })
 }
 const template=`
 <div class="takeView">
  <div class="takeMeta"><strong id="takePart"></strong><span id="takeInfo"></span></div>
  <div id="takeActions" class="takeFlex">
   <button class="primary" id="begin" disabled><i></i>开始录音</button>
   <label><input type="checkbox" id="takeClick">节拍器</label>
   <label><input type="checkbox" id="repeatTake">连续练习</label>
   <span id="takeStore" role="status"></span>
  </div>
  <div class="warning" role="alert" id="micError"></div>
  <div id="loopInfo" hidden><span id="loopStatus" role="status"></span><button id="stopLoop" hidden>结束连练 · 空格</button></div>
  <div id="takeSummary"></div>
  <div id="takeWaves"><div id="takeNeedle"></div></div>
  <div class="takeTransport">
   <button id="takePlay" class="opt" disabled>播放</button>
   <input id="takeSeek" type="range" min="0" step=".001" value="0" aria-label="录音播放位置">
   <span id="takeTime"></span>
  </div>
  <div id="takeAB" class="takeFlex">
   <select id="takeAgainst" aria-label="对比对象"><option value="1">谱面示范</option><option value="2">上次录音</option></select>
   <span>→ 本次录音</span><button class="opt" id="takePair">依次试听</button>
  </div>
  <div id="favoriteRow" class="takeFlex" hidden><button id="saveBest"></button><span id="bestStatus" role="status"></span></div>
  <div id="takeHints">点波形试听示范，建议戴耳机。</div>
  <details class="takeFold"><summary>收音与延迟设置</summary>
   <div class="takeFlex"><button id="takeTest">收音测试</button><button id="takeMore">延迟补偿</button></div>
   <label id="takeDelay" hidden>延迟补偿 <output id="takeMs"></output><input type="range" min="-120" max="450" step="10" aria-label="录音延迟补偿"></label>
   <p>设为 0 时，自动检测预备拍回声。</p>
  </details>
  <details id="takeResults" class="takeFold">
   <summary id="scoreLabel">评分与逐拍分析</summary>
   <div id="takeScore"></div>
   <button hidden id="takeFocus"></button>
   <details><summary>和弦识别</summary><div id="takeChords"></div></details>
   <div class="takeTable">
    <div class="takeHead"><span>小节-拍</span><span>谱面目标</span><span>本次起音</span><span>音高参考</span><span>上次起音</span></div>
    <div id="takeRows"></div>
   </div>
   <p>点一行依次听同一处。起音绿色表示合拍，橙色表示偏早或偏晚。音高仅供参考，和弦参与综合评分。</p>
  </details>
  <details class="takeFold"><summary>下载与管理录音</summary>
   <div class="takeFlex" id="takeFiles">
    <select aria-label="选择已录音频" id="takeFile"></select>
    <button id="takeDownload">下载 WAV</button><button id="takeDelete">删除</button>
   </div>
  <p id="takePolicy">相同片段和速度仅在此浏览器保留最近两次与一条最佳录音。试听自动平衡音量，WAV 保留原始音量。</p>
  <button id="takeClear">清除所有曲目的录音</button>
  <div id="takeAsk" hidden><span></span><button id="takeNo">取消</button><button id="takeYes">确认删除</button></div>
  </details>
 </div>`
 function files(v){
  const file=$('takeFile')
  file.replaceChildren()
  const choices=[...v.items]
  if(v.tracks[3])choices.push(v.tracks[3])
  $('takeFiles').hidden=!choices.length
  choices.forEach((clip,i)=>{
   const d=new Date(clip.time)
   const date=d.toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})
   file.add(new Option((i===v.items.length?'最佳':i?'上次':'本次')+' · '+date,i))
  })
  $('takeDownload').onclick=()=>{
   const clip=choices[+file.value],a=document.createElement('a')
   a.href=URL.createObjectURL(wav(clip));a.download=(custom?.title||'泪桥')+'-第'+(v.p.part+1)+(bars[v.p.last].part===v.p.part?'':'-'+(bars[v.p.last].part+1))+'句-'+bpm+'bpm-'+clip.time+'.wav'
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  function ask(all){
   endLoop(v)
   halt(v);update(v)
   const idx=+file.value,isBest=!all&&idx===v.items.length
   $('takeAsk').hidden=false
   $('takeAsk').querySelector('span').textContent=all?'删除此浏览器中所有曲目的录音？':'删除'+file.options[idx].text+' 的录音？'
   $('takeNo').onclick=()=>$('takeAsk').hidden=true
   $('takeYes').onclick=async()=>{
    const values=all?[]:v.items.filter((_,i)=>i!==idx)
    $('takeYes').disabled=true
    try{
     if(isBest)await pairs('best:'+v.key,[])
     else await pairs(all?null:v.key,values)
     if(all)temp.clear();else if(!isBest)temp.delete(v.key)
     if(v===current)show(v.p,v.begin)
    }catch{
     if(isBest){if(v===current)show(v.p,v.begin,'未能删除最佳录音，请重试。');return}
     if(all)temp.clear();else temp.set(v.key,values)
     if(v===current)show(v.p,v.begin,'已移除本页暂存，无法确认浏览器存储中的删除结果。')
    }
   }
   $('takeAsk').scrollIntoView({block:'nearest'})
  }
  $('takeDelete').onclick=()=>ask(false)
  $('takeClear').onclick=()=>ask(true)
 }
 function endLoop(v,keep=false){
  if(!v?.round)return
  v.round=0;clearInterval(v.rest)
  if(!keep){halt(v);update(v)}
  $('repeatTake').checked=false
  $('loopInfo').hidden=$('stopLoop').hidden=true
  $('begin').disabled=!v.items
 }
 function phase(v,text){
  $('loopInfo').hidden=$('stopLoop').hidden=false
  $('loopStatus').textContent='第 '+v.round+' 轮 · '+text
  $('begin').disabled=true
 }
 function listenBack(v){
  phase(v,'回听本次')
  play(v,0,0,v.duration,null,()=>{
   let left=3
   phase(v,'休息 3 秒')
   v.rest=setInterval(()=>{
    if(!v.round||current!==v||!$('box').open||document.hidden){clearInterval(v.rest);return}
    if(--left){phase(v,'休息 '+left+' 秒');return}
    clearInterval(v.rest);v.round++;v.record()
   },1000)
  })
 }
 function close(){clearInterval(current?.rest);halt(current);current=null;$('box').classList.remove('takesBox')}
 function recordingKey(p,tempo){
  return JSON.stringify([custom?.id||'bridge',p.lo,p.hi,tempo,capo,p.hits.map(h=>[h.at,h.c,h.x,h.tones])])
 }
 async function show(p,begin,message='',round=0){
  close()
  const key=recordingKey(p,bpm)
  const v=current={key,p,begin,round,tracks:[],duration:p.dur+pad*2,pos:0,id:1}
  openBox('录音对比',template);$('box').classList.add('takesBox');$('box').scrollTop=0
  $('takePart').textContent=bars[p.last].part===p.part?'第 '+(p.part+1)+' 句 · '+lines[p.part].title:'连段练习 · '+Rhythm.rangeName(p)
  $('takeInfo').textContent=(bars[p.last].part===p.part?Rhythm.rangeName(p):(p.last-p.first+1)+' 小节')+' · '+bpm+' BPM · '+p.dur.toFixed(1)+' 秒'
  $('takeSeek').disabled=true;$('takeSeek').max=v.duration;$('takeSummary').textContent='正在准备…'
  $('micError').textContent=message
  $('takeResults').hidden=$('takeAB').hidden=true
  $('repeatTake').disabled=true
  $('takeClick').checked=click
  $('takeClick').onchange=e=>click=e.target.checked
  $('takeMore').onclick=()=>$('takeDelay').hidden=!$('takeDelay').hidden
  const slider=$('takeDelay').querySelector('input')
  slider.value=offset;slider.oninput=()=>{offset=+slider.value;$('takeMs').value=offset+' ms'};slider.oninput()
  $('takeTest').onclick=()=>{close();openSoundCheck()}
  if(p.dur>60)$('takePolicy').append(' 超过 60 秒的录音会降低存储采样率以节省空间。')
  const ref=reference(p).catch(()=>null)
  const bestKey='best:'+key
  const [items,guide,best]=await Promise.all([load(key),ref,load(bestKey)])
  if(v!==current||!$('box').open)return
  v.items=items;v.tracks=[items[0],guide,items[1],best[0]]
  v.id=items.length?0:1
  if(!guide)$('micError').textContent='浏览器未能生成示范音，可录音并对照谱面拍点。'
  $('takeSummary').textContent=summary(v)
  $('takeFiles').hidden=!items.length&&!best.length
  if(items.length){
   $('takeScore').before($('takeSummary'))
   $('takeScore').innerHTML=Rhythm.panel(p,items[0],items[1])
   const score=Rhythm.grade(p,items[0]).score
   if(score!=null)$('scoreLabel').textContent='节奏 '+score+' 分 · 查看逐拍分析'
  }
  if(items.length&&(guide||items[1])){
   const tiles=$$('.takeView .barGrade')
   tiles.forEach(tile=>{
    const b=+tile.dataset.measure
    const start=pad+(Math.max(p.lo,starts[b])-p.lo)*p.unit
    const end=pad+(Math.min(p.hi,starts[b]+bars[b].n)-p.lo)*p.unit
    const button=document.createElement('button')
    button.className=tile.className
    button.innerHTML=tile.innerHTML
    button.onclick=()=>ab(v,Math.max(0,start-.15),Math.min(v.duration,end+.12))
    tile.replaceWith(button)
   })
   document.querySelector('.takeView .barGrades').insertAdjacentHTML('afterend','<p class="rhPlayHint">点小节分数，依次听对比音轨和本次录音。</p>')
  }
  $('takeResults').hidden=$('takeAB').hidden=!items.length
  $('takeAgainst').options[1].disabled=items.length<2
  $('takeAgainst').options[0].disabled=!guide
  if(items.length>1&&(!guide||preferredTrack==='2'))$('takeAgainst').value='2'
  $('takeAgainst').onchange=e=>preferredTrack=e.target.value
  $('takePair').disabled=!guide&&items.length<2
  $('takeStore').textContent=temp.has(key)?'本页暂存中。':items.length?'已保存到此浏览器。':''
  if(items.length){
   $('takeHints').textContent=(items[0].seconds<p.dur-.12?'本次提前结束。':'')+'按数字键或点波形切换。'+(items.length===1?'再录一次可对比上次录音。':'再录将覆盖上次，可先下载。')
   $('begin').innerHTML='<i></i>再录一次'
  }
  function renderLanes(){
   $('takeWaves').querySelectorAll('button').forEach(el=>el.remove())
   $('favoriteRow').hidden=!items.length&&!v.tracks[3]
   $('saveBest').hidden=!items.length
   $('saveBest').textContent=v.tracks[3]?.time===items[0]?.time?'取消最佳':v.tracks[3]?'替换最佳':'☆ 本次设为最佳'
   $('bestStatus').textContent=v.tracks[3]?'最佳已单独保留':''
   for(const i of [1,0,2,3]){
   const track=v.tracks[i]
   if(!track)continue
   const lane=document.createElement('button')
   lane.setAttribute('aria-keyshortcuts',String([2,1,3,4][i]));lane.dataset.lane=i;lane.style.setProperty('--lane',colors[i])
   lane.innerHTML='<span>'+[2,1,3,4][i]+' '+names[i]+'</span><canvas aria-hidden="true"></canvas>'
   $('takeWaves').append(lane);draw(lane.querySelector('canvas'),track,v,i)
   lane.onclick=()=>switchLane(v,i)
   }
  }
  renderLanes()
  $('saveBest').onclick=async()=>{
   const prior=v.tracks[3],next=prior?.time===items[0].time?null:items[0]
   if(prior&&!confirm(next?'用本次替换已保存的最佳录音？':'取消单独保留这条最佳录音？'))return
   endLoop(v);halt(v);$('saveBest').disabled=true
   try{
    await pairs(bestKey,next?[next]:[])
    if(current!==v)return
    v.tracks[3]=next
    if(v.id===3)v.id=0
    renderLanes();files(v);update(v)
   }catch{if(current===v)$('bestStatus').textContent='无法保存，请检查本地空间。'}
   finally{if(current===v)$('saveBest').disabled=false}
  }
  $('takeSeek').disabled=$('takePlay').disabled=!v.tracks[v.id]
  $('takePlay').onclick=()=>{
   endLoop(v,true)
   if(v.player){halt(v);update(v)}
   else play(v,v.id,v.pos>=v.duration-.02?0:v.pos)
  }
  $('takeSeek').oninput=e=>{
   endLoop(v,true)
   const t=+e.target.value
   if(v.player&&t<v.duration)play(v,v.id,t)
   else{halt(v);v.pos=t;update(v)}
  }
  $('takePair').onclick=()=>ab(v)
  $('begin').disabled=false
  $('repeatTake').checked=!!v.round&&!!guide
  $('repeatTake').disabled=!guide
  $('repeatTake').onchange=()=>{
   if(!$('repeatTake').checked)endLoop(v)
   $('loopInfo').hidden=!$('repeatTake').checked
   $('loopStatus').textContent='先听示范，再循环录音、回听和休息 3 秒。仅保留最近两次和已标记的最佳。'
  }
  $('stopLoop').onclick=()=>endLoop(v)
  $('begin').onclick=()=>{
   if(!$('repeatTake').checked)return v.record()
   v.round=1;phase(v,'试听示范')
   play(v,1,0,v.duration,null,v.record)
  }
  v.record=async()=>{
   if(current!==v||!$('box').open||document.hidden)return
   halt(v);update(v)
   const panel=document.querySelector('.takeView')
   panel.inert=true
   try{await begin(p,1,click,false,offset/1000,v)}
   finally{panel.inert=false;if(current===v&&$('box').open)endLoop(v)}
  }
  rows(v);files(v);update(v)
  if(v.round&&guide&&!document.hidden)listenBack(v)
  else v.round=0
 }
 $('box').addEventListener('close',()=>{if(!$('box').open)close()})
 window.addEventListener('pagehide',close)
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&current){endLoop(current);halt(current);update(current)}})
 window.addEventListener('keydown',e=>{
  const v=current
  if(!v||!$('box').open||e.altKey||e.metaKey||e.ctrlKey)return
  if(v.round&&(e.code==='Space'||e.key==='Escape')){
   e.preventDefault();e.stopImmediatePropagation();window.cancelListen?.();endLoop(v);return
  }
  if(!v.items||e.target.closest('select,textarea,input:not([type=checkbox])')||e.repeat||document.querySelector('.takeView')?.inert)return
  if(['1','2','3','4'].includes(e.key)){
   e.preventDefault();switchLane(v,[1,0,2,3][+e.key-1])
  }
 },true)
 async function forSong(decode,visit){
  const keys=new Set(temp.keys())
  let failure
  try{
   const database=await db()
   const stored=await new Promise((ok,no)=>{
    const req=database.transaction('pairs').objectStore('pairs').getAllKeys()
    req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)
   })
   stored.forEach(key=>keys.add(key))
  }catch(e){failure=e}
  for(const key of keys){
   if(key.startsWith("best:"))continue
   const p=decode(key)
   if(p)visit(p,temp.has(key)?temp.get(key):await pairs(key))
  }
  if(failure)throw failure
 }
 return {show,init,write,finish,forSong,recordingKey}
})()
