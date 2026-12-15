// Estimate acoustic round trip from the first three count-in tones only.
// Keep scalar statistics, never a copy of the microphone stream.
const Coach=(()=>{
 function probe(zero,unit,rate,done){
  const beat=4*unit,span=Math.min(.36,beat-.07)
  const wins=[1480,1020,1020].map((hz,i)=>({start:zero-(4-i)*beat,w:2*Math.PI*hz/rate,bins:[]}))
  let finished=false
  return (samples,at)=>{
   if(finished)return
   for(const {start,w,bins} of wins){
    if(at+samples.length/rate<start||at>=start+span)continue
    for(let i=0;i<samples.length;i++){
     const t=at-start+i/rate
     if(t<0||t>=span)continue
     const b=bins[Math.floor(t/.008)]??={re:0,im:0,e:0,n:0}
     const a=samples[i],phase=w*t*rate
     b.re+=a*Math.cos(phase);b.im+=a*Math.sin(phase);b.e+=a*a;b.n++
    }
   }
   if(at<wins[2].start+span)return
   finished=true
   const delays=wins.map(({bins})=>{
    const energy=bins.map(b=>b.e/b.n).filter(Number.isFinite).sort((a,b)=>a-b)
    const floor=Math.max(1e-10,(energy[Math.floor(energy.length/2)]||0)*12)
    let max=floor,k=-1
    bins.forEach(({re,im,e,n},i)=>{
     const power=2*(re*re+im*im)/(n*n)
     if(n>rate*.007&&power>max&&power>.54*e/n){max=power;k=i}
    })
    return k<0?NaN:Math.max(0,k*8-4)
   }).sort((a,b)=>a-b)
   done(delays.every(Number.isFinite)&&delays[2]-delays[0]<=16?delays[1]/1000:null)
  }
 }
 const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
 function stats(p,clip,grade){
  const notes=clip.notes,valid=notes.filter(n=>Number.isFinite(n.ms))
  const drift=valid.length>=6?Math.round(mean(valid.slice(-3).map(n=>n.ms))-mean(valid.slice(0,3).map(n=>n.ms))):null
  const chords=clip.chords||[],known=chords.filter(c=>c.state===1||c.state===-1)
  const accuracy=known.length?Math.round(100*known.filter(c=>c.state===1).length/known.length):null
  const changes=[],groups=new Map(),boundaries=new Set((p.chs||[]).map(c=>c.at))
  p.hits.forEach((h,i)=>{
   const n=notes[i]
   if(!Number.isFinite(n?.ms))return
   if(i&&h.c!==p.hits[i-1].c&&boundaries.has(h.at))changes.push(n.ms)
   if(Number.isFinite(n.db)){
    const key=h.tones.length
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(n.db)
   }
  })
  const levels=[...groups.values()].filter(a=>a.length>=4).flatMap(a=>{const m=mean(a);return a.map(x=>Math.abs(x-m))})
  const spread=levels.length?mean(levels):null
  const total=grade.score!==null&&clip.kind===1&&known.length>=2&&known.length>=.7*p.chs.length?Math.round(.7*grade.score+.3*accuracy):null
  return {accuracy,total,known:known.length,drift,spread,changes}
 }
 function report(p,clip,g){
  const {accuracy,total,known,drift,spread,changes}=stats(p,clip,g)
  const cells=[]
  function add(k,v){cells.push('<div><small>'+k+'</small><b>'+v+'</b></div>')}
  if(total!=null)add('综合评分',total+' 分')
  if(!p.voice){
   add('和弦匹配 · 辨清 '+known+'/'+p.chs.length,accuracy==null?'证据不足':accuracy+'%')
   if(changes.length)add('换和弦首拨 · '+changes.length+' 次','平均偏差 '+Math.round(mean(changes.map(Math.abs)))+' ms')
   if(clip.kind===1)add('相似拨弦的音量波动',spread==null?'样本不足':spread.toFixed(1)+' dB')
  }
  if(drift!=null)add('末三次对比前三次',Math.abs(drift)<20?'基本稳定':(drift>0?'渐慢 ':'渐快 ')+Math.abs(drift)+' ms')
  const delay=clip.auto?'预备拍校准':clip.offset?'手动补偿':clip.kind==null?'原录音补偿':'未测得稳定回声，补偿'
  return '<div class="coachStats">'+cells.join('')+'</div><small>'+delay+' '+Math.round((clip.offset||0)*1000)+' ms</small>'
 }
 return {probe,stats,report}
})()
