// Timing is independent of pitch, chord votes and speech recognition.
const Rhythm=(()=>{
 const recent=new Map()
 const num=(p,b)=>lines[bars[b].part].bars.indexOf(b)+1
 const multi=p=>bars[p.last].part!==p.part
 const label=(p,b)=>multi(p)?'第 '+(bars[b].part+1)+' 句 · 小节 '+num(p,b):'小节 '+num(p,b)
 const endOf=b=>starts[b]+bars[b].n
 const rangeName=p=>{
  if(multi(p))return Chain.range(p.first,p.last)
  const list=lines[p.part].bars
  if(p.lo===starts[list[0]]&&p.hi===endOf(list.at(-1)))return '整句'
  const b=list.find(b=>p.lo===starts[b]&&p.hi===endOf(b))
  return b!=null?'小节 '+num(p,b):p.lo===starts[p.first]&&p.hi===endOf(p.last)?Chain.range(p.first,p.last):'难点片段'
 }
 const when=ms=>ms===0?'正拍':(ms<0?'早 ':'晚 ')+Math.abs(ms)+' ms'
 const beat=h=>{
  const tick=h.t%4
  return '第 '+(Math.floor(h.t/4)+1)+' 拍'+(['',' e',' &',' a'][tick]??(tick<2?' · 三连音中间':' · 三连音末尾'))
 }
 function grade(p,clip){
  const limits={full:Math.min(53.5,p.unit*210),edge:Math.min(280,p.unit*910)}
  const hits=p.hits.map((h,i)=>({b:h.b,t:h.t,ms:clip.notes[i]?.ms}))
  const points=ms=>100*Math.exp(-4.5*(Math.max(0,Math.abs(ms)-limits.full)/(limits.edge-limits.full))**2)
  function rate(events,end){
   const valid=events.filter(h=>Number.isFinite(h.ms))
   const count=valid.length,size=events.length,min=Math.ceil(.7*size)
   const complete=clip.seconds>=end-.15
   const reason=!size?(p.voice?'无新唱词':'延音 / 休止'):!complete?'未完成':count<min?'未辨清':''
   const score=reason?null:Math.round(valid.reduce((sum,h)=>sum+points(h.ms),0)/count)
   const average=count?Math.round(valid.reduce((sum,h)=>sum+Math.abs(h.ms),0)/count):null
   const worst=valid.reduce((a,h)=>!a||Math.abs(h.ms)>Math.abs(a.ms)?h:a,null)
   return {score,reason,count,size,min,average,worst}
  }
  const measures=bars.slice(p.first,p.last+1).map(({id:b})=>{
   const end=(Math.min(endOf(b),p.hi)-p.lo)*p.unit
   const partial=p.lo>starts[b]||p.hi<endOf(b)
   return {b,partial,...rate(hits.filter(h=>h.b===b),end)}
  })
  return {...rate(hits,p.dur),measures,limits}
 }
 function panel(p,clip,previous){
  const g=grade(p,clip),old=previous?grade(p,previous):null
  const top=g.score===null?'暂不计分':g.score+' <small>/ 100</small>'
  const avg=g.average===null?'—':g.average+' ms'
  const rows=g.measures.map((a,i)=>{
   const name=label(p,a.b)+(a.partial?' · 片段':'')
   const value=a.score==null?'—':a.score+' 分'
   const fact=a.reason?(!a.size?a.reason:a.reason+' · '+a.count+'/'+a.size):a.count+'/'+a.size+' 次 · 平均偏差 '+a.average+' ms'
   const detail=a.worst&&Math.abs(a.worst.ms)>g.limits.full?beat(a.worst)+' '+when(a.worst.ms):a.score===100?(a.count===1?'起音合拍':'起音稳定'):''
   const prior=old?.measures[i]?.score
   return '<div class="barGrade" data-measure="'+a.b+'"><div><b>'+name+'</b><strong>'+value+'</strong></div>'+
    '<div class="rhTrack"><i style="width:'+(a.score??0)+'%"></i></div><small>'+fact+'</small>'+
    (detail?'<small class="rhDetail">'+detail+'</small>':'')+
    (prior!=null?'<small>上次 '+prior+' 分</small>':'')+'</div>'
  }).join('')
  const worst=g.worst
  let advice=''
  if(!g.size)advice=p.voice?'这段没有新的唱词起音。':'这段没有需要重新拨弦的拍点。'
  else if(g.reason==='未完成')advice='本次提前结束，已完成的小节单独计分。'
  else if(g.score==null)advice='这段至少需要辨清 '+g.min+' 次起音。未辨清的拍点不计对错。'
  else if(worst&&Math.abs(worst.ms)>g.limits.full){
   advice='重点练'+label(p,worst.b)+' 的'+beat(worst)+'，'+when(worst.ms)+'。'
   if(!p.voice&&!custom&&worst.b===0&&worst.t===8){
    advice+=worst.ms>0?'滑到 5 品后，提前准备 Bm7-5 的五弦 2 品。':'滑到 5 品后等第 3 拍再拨 Bm7-5。'
   }
  }
  if(!custom&&!p.voice&&p.part===0&&!(worst?.b===0&&worst.t===8&&g.score!=null&&Math.abs(worst.ms)>g.limits.full)){
   const i=p.hits.findIndex(h=>h.b===0&&h.t===8)
   if(i>=0&&clip.seconds>=p.hits[i].at){
    const ms=clip.notes[i]?.ms
    advice+=' 滑弦后换 Bm7-5 的第 3 拍'+(Number.isFinite(ms)?when(ms):'未辨清')+'。'
   }
  }
  const name=(p.voice?'唱词':'拨弦')+'节奏 · '+rangeName(p)
  return '<section class="rhGrade"><div class="rhTop"><div><b>'+name+'</b><strong>'+top+'</strong></div>'+
   '<div>平均偏差 '+avg+'<br>辨清 '+g.count+' / '+g.size+' 次起音</div></div>'+
   Coach.report(p,clip,g)+(g.measures.length>6?'<details class="rhAll"><summary>查看 '+g.measures.length+' 个小节的成绩</summary><div class="barGrades">'+rows+'</div></details>':'<div class="barGrades">'+rows+'</div>')+(advice?'<p>'+advice+'</p>':'')+
   '<details><summary>评分方法</summary>每次起音偏差在 '+Math.round(g.limits.full)+' 毫秒内得满分，到 '+Math.round(g.limits.edge)+' 毫秒按高斯曲线降至约 1 分。小节和整段分别按可辨起音取平均，完成对应范围并辨清至少 70% 才计分。延音、休止、音高和和弦不影响节奏分。只有一次起音的小节只反映该次落拍。'+
   (p.voice?'':'只弹琴且节奏有分、至少辨清 2 段和弦并覆盖 70% 时，综合分按节奏 70% 和和弦匹配率 30% 计算。换和弦只看换和弦拍点的首拨。音量波动按同一发声弦数至少 4 次的起音电平平均绝对偏差估计，强弱变化不扣分。')+
   (p.voice?'只唱歌按声音起音估计，连唱时可能漏检。':'弹唱时人声也可能触发检测，单独弹琴更容易辨清节奏。')+'</details></section>'
 }
 function live(s,r,seconds){
  const voice=s.kind===2
  const hits=voice?s.lyrics:s.hits
  // In vocal-only sessions, compare attacks directly, without filtering on melody.
  const timed=new Map((voice?r.singing:r.rhythm).map(h=>[h.at,h.dt]))
  const levels=new Map(r.rhythm.map(h=>[h.at,h.db]))
  const notes=hits.map(h=>{
   const dt=timed.get(h.at)
   return Number.isFinite(dt)?{ms:Math.round(dt*1000),db:levels.get(h.at)}:{}
  })
  const p={part:s.part,first:s.first,last:s.last,lo:s.lo,hi:s.hi,dur:s.dur,unit:s.unit,voice,hits,chs:s.chs}
  const html=panel(p,{seconds,notes,chords:r.changes,kind:s.kind,auto:s.auto,offset:s.offset})
  const key=[p.part,p.lo,p.hi,voice].join('/')
  recent.set(key,{part:p.part,through:bars[p.last].part,html,tempo:Math.round(15/s.unit),range:rangeName(p),time:Date.now(),source:voice?'只唱歌':'实时跟练'})
  return html
 }
 // Validate stored targets against the current arrangement before assigning bars.
 function decode(key,buildPlan){
  try{
   const [song,lo,hi,tempo,fret]=JSON.parse(key)
   if(song!==(custom?.id||'bridge')||fret!==capo||!Number.isFinite(tempo)||tempo<30||tempo>130)return
   if(!Number.isInteger(lo)||!Number.isInteger(hi)||lo<0||hi<=lo||hi>lengthAll)return
   const p=buildPlan(lo,hi,tempo)
   if((lo!==starts[p.first]||hi!==endOf(p.last))&&rangeName(p)!=='难点片段')return
   if(Takes.recordingKey(p,tempo)!==key)return
   return {...p,tempo}
  }catch{}
 }
 function history(buildPlan,focus=bars[B].part){
  stop();render()
  if(!readySong())return editCurrent()
  openBox('节奏评分','<div id="rhHistory"><label>练习段落<select id="rhLine"></select></label>'+
   '<select id="rhList" aria-label="选择练习结果" hidden></select><div id="rhCard" aria-live="polite"></div>'+
   '<div class="choices"><button id="rhRecord" class="primary">录这一句</button><button id="rhOpen" class="opt" hidden>打开录音对比</button></div>'+
   '<p>连段成绩可在包含的任意一句查看。录音按当前规则重新评分。实时跟练只在本页暂存各段最近一次成绩。</p></div>')
  const host=$('rhHistory'),select=$('rhLine'),list=$('rhList'),card=$('rhCard'),open=$('rhOpen')
  lines.forEach((line,i)=>select.add(new Option((i+1)+' · '+line.section+' · '+line.title,i)))
  select.value=String(focus)
  function go(record){
   const line=lines[+select.value],first=record?.b??line.bars[0]
   if(record)bpm=record.tempo
   $('box').close()
   if(record&&record.b!==record.last&&record.range!=='难点片段'&&record.range!=='整句')Chain.set(first,record.last)
   else{
    chain=null
    mode=!record||record.range==='整句'?0:record.range==='难点片段'?4:1
    jump(first,mode===4?12:0);save()
   }
   $('compare').click()
  }
  $('rhRecord').onclick=()=>go(null)
  let version=0
  async function update(){
   const n=++version,part=+select.value,song=custom
   const results=[...recent.values()].filter(r=>r.part<=part&&r.through>=part)
   list.hidden=open.hidden=true
   list.replaceChildren();card.textContent='正在读取本机成绩…'
   let failed=false
   try{
    await Takes.forSong(key=>{
     if(n!==version||!host.isConnected||custom!==song)return
     let lo,hi
     try{[,lo,hi]=JSON.parse(key)}catch{return}
     if(hi<=starts[lines[part].bars[0]]||lo>=endOf(lines[part].bars.at(-1)))return
     return decode(key,buildPlan)
    },(p,clips)=>{
     if(n!==version||!host.isConnected||custom!==song)return
     clips.forEach((clip,i)=>results.push({html:panel(p,clip,clips[i+1]),time:clip.time,tempo:p.tempo,
      range:rangeName(p),b:p.first,last:p.last,source:i?'上次录音':'本次录音',stored:true}))
    })
   }catch{failed=true}
   if(n!==version||!host.isConnected||custom!==song)return
   results.sort((a,b)=>b.time-a.time)
   card.replaceChildren()
   if(!results.length||failed){
    const msg=document.createElement('p')
    msg.textContent=failed?'未能读取浏览器存储，请检查权限。':'本句共 '+lines[part].bars.length+' 小节，当前浏览器还没有这句的成绩。可录一遍整句，或在小节循环中单练。'
    card.append(msg)
   }
   if(!results.length)return
   list.hidden=false
   const view=document.createElement('div')
   card.append(view)
   results.forEach((r,i)=>{
    const time=new Date(r.time).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})
    list.add(new Option(r.range+' · '+r.tempo+' BPM · '+r.source+' · '+time,i))
   })
   list.onchange=()=>{
    const r=results[+list.value]
    view.innerHTML=r.html;open.hidden=!r.stored
    open.onclick=()=>go(r)
   }
   list.onchange()
  }
  select.onchange=update;update()
 }
 return {rangeName,panel,grade,history,live,decode,clearLive:()=>recent.clear()}
})()
