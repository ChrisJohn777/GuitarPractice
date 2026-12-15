// Pure signal processing shared by the live input and synthetic checks.
const Ear=(()=>{
 const note=f=>69+12*Math.log2(f/440),pc=m=>(Math.round(m)+120)%12
 function fft(n){
  const rev=new Uint16Array(n),sin=new Float32Array(n),cos=new Float32Array(n),win=new Float32Array(n),re=new Float32Array(n),im=new Float32Array(n),mag=new Float32Array(n/2)
  for(let i=0;i<n;i++){const a=2*Math.PI*i/n;sin[i]=Math.sin(a);cos[i]=Math.cos(a);win[i]=.5-.5*cos[i];rev[i]=(rev[i>>1]>>1)|((i&1)*(n/2))}
  return (samples,end)=>{
   for(let k=0;k<n;k++){re[rev[k]]=samples[(end+k-n)&(samples.length-1)]*win[k];im[k]=0}
   for(let m=1;m<n;m*=2){
    const jump=n/(2*m)
    for(let i=0;i<n;i+=2*m)for(let j=i,p=0;j<i+m;j++,p+=jump){
     const h=j+m,a=cos[p]*re[h]+sin[p]*im[h],b=cos[p]*im[h]-sin[p]*re[h]
     re[h]=re[j]-a;im[h]=im[j]-b;re[j]+=a;im[j]+=b
    }
   }
   for(let i=0;i<n/2;i++)mag[i]=Math.sqrt(re[i]*re[i]+im[i]*im[i])*4/n
   return mag
  }
 }
 // Extract spectral peaks, interpolate on a log scale and attenuate overtones.
 function spectrum(mag,df){
  const peaks=[];let top=0
  for(let i=Math.floor(76/df);i<Math.min(mag.length-1,3700/df);i++)if(mag[i]>top)top=mag[i]
  if(top<.000012)return []
  for(let i=Math.floor(76/df);i<Math.min(mag.length-1,3700/df);i++){
   let a=mag[i-1],b=mag[i],c=mag[i+1]
   if(b<top*.045||a>b||b<=c)continue
   const l=Math.log((a+1e-10)/b),r=Math.log((c+1e-10)/b),f=(i+.5*(l-r)/(l+r))*df
   peaks.push({f,m:note(f),v:b/top,weight:b/top,h:0})
  }
  for(let i=0;i<peaks.length;i++){
   let p=peaks[i]
   for(let j=0;j<i;j++){
    const q=peaks[j],d=p.f/q.f,k=Math.round(d)
    if(k>1&&k<=8&&Math.abs(p.f-k*q.f)<Math.max(df*1.35,.014*p.f)){
     q.h+=p.v/Math.sqrt(k)
     if(q.v>=.44*p.v)p.weight=Math.min(p.weight,p.v*(k===2?.28:.12))
    }
   }
  }
  return peaks.filter(p=>p.f<840&&p.weight>.09)
 }
 // Time stamps are in seconds on the AudioContext clock.
 function analyzer(rate,callback){
  const div=Math.max(1,Math.round(rate/12000)),sr=rate/div,N=2048,L=512,hop=Math.round(sr*.016)
  const ring=new Float32Array(N),prev=new Float32Array(L/2),long=fft(N),short=fft(L)
  let dc=0,index=0,sum=0,num=0,clock=0,noise=.00001,last=-20,avgFlux=.00002,prior=.00001
  return (a,at)=>{
   for(let k=0;k<a.length;k++){
    sum+=a[k]
    if(++num<div)continue
    dc+=(sum/div-dc)*(1-Math.exp(-2*Math.PI*35/sr));ring[index]=sum/div-dc;index=(index+1)&(N-1);num=sum=0
    if(++clock%hop)continue
    let t=at+k/rate,energy=0
    for(let j=1;j<=hop;j++)energy+=ring[(index-j)&(N-1)]**2
    let rms=Math.sqrt(energy/hop),sm=short(ring,index),flux=0,high=0
    for(let i=3;i<Math.min(L/2,Math.floor(4400*L/sr));i++){
     let inc=Math.max(0,sm[i]-prev[i]*1.05)
     flux+=inc*inc;if(i*sr/L>670)high+=inc*inc
     prev[i]=sm[i]
    }
    flux=Math.sqrt(flux);high=Math.sqrt(high)
    const hit=rms>Math.max(.00003,noise*2.1)&&t-last>.083&&flux>Math.max(.000022,avgFlux*2.25)&&(rms>prior*1.24||high>.19*flux||flux>rms*.42)
    if(hit)last=t
    noise+=((rms<noise?.08:.0015)*(Math.min(rms,noise*3)-noise))
    avgFlux=.90*avgFlux+.1*flux;prior=prior*.58+rms*.42
    const peaks=rms>Math.max(.00002,noise*1.6)?spectrum(long(ring,index),sr/N):[]
    callback({sampleTime:t,t:t-N/(2*sr),rms,peaks,attack:hit?t-L/(2*sr):null})
   }
  }
 }
 const classes=ms=>[...new Set(ms.map(pc))]
 const shapeNotes=(shapes,midi,capo=6)=>Object.entries(shapes).map(([name,[f]])=>{
  const pitches=[...f].flatMap((v,i)=>v==='x'?[]:[midi[6-i]+capo+(+v)])
  return {name,pitches,pcs:classes(pitches),bass:pitches[0]}
 })
 function chordVote(frames,models,target,expected=[]){
  const support=new Float32Array(12),exact=new Float32Array(100)
  let n=0
  for(let {peaks} of frames){
   const good=peaks.filter(p=>p.m>=39.45&&p.m<=84.52&&p.weight>.18)
   if(!good.length)continue
   n++
   for(let p of good){
    let w=p.weight**.7*Math.exp(-.5*((p.m-Math.round(p.m))/.38)**2)
    support[pc(p.m)]+=w;exact[Math.round(p.m)]+=w
   }
  }
  const max=Math.max(...support),seen=Array.from(support,(v,i)=>[i,v]).filter(([i,v])=>v>=Math.max(2.1,max*.115)).sort((a,b)=>b[1]-a[1]).slice(0,6)
  if(n<5||!seen.length)return {state:0,label:'等待琴音',count:seen.length}
  if(seen.length===1){
   const m=exact.indexOf(Math.max(...exact))
   return {state:0,label:'单音 '+MicIn.noteName(m),count:1}
  }
  const bass=exact.findIndex(x=>x>=Math.max(2,Math.max(...exact)*.14)),total=seen.reduce((s,[i,v])=>s+Math.sqrt(v),0)
  let candidates=models.map(m=>{
   const matched=seen.filter(([i])=>m.pcs.includes(i))
   const fit=matched.reduce((s,[i,v])=>s+Math.sqrt(v),0)/total
   const covered=matched.length/m.pcs.length
   const voicing=m.pitches.filter(i=>exact[i]>1.7).length/m.pitches.length
   const bassSupport=bass===m.bass?1:bass<m.bass-1?-.7:0
   return {...m,fit,hits:matched.length,score:.58*fit+.24*covered+.09*voicing+.09*bassSupport}
  }).sort((a,b)=>b.score-a.score)
  const best=candidates[0],goal=candidates.find(m=>m.name===target)
  if(!goal)return {state:0,label:'单音段'}
  const full=goal.hits===goal.pcs.length
  if(goal.fit>=.81&&full&&goal.score>=best.score-.038&&(bass===goal.bass||!target.includes('/'))){
   return {state:1,label:'符合 '+target,guess:target}
  }
  const played=classes(expected).filter(i=>goal.pcs.includes(i))
  if(played.length===2&&goal.fit>.9&&played.every(i=>support[i]>=Math.max(2,max*.115))&&expected.every(m=>exact[m]>1.5))
    return {state:0,label:'两个谱音相符'}
  if(played.length>=3&&played.length<goal.pcs.length&&goal.fit>.88&&played.every(i=>support[i]>=Math.max(2,max*.115))&&goal.score>=best.score-.105)
    return {state:1,label:'谱音相符'}
  const other=candidates.find(m=>m.pcs.slice().sort().join()!==best.pcs.slice().sort().join())
  if(best.hits>=3&&best.fit>.78&&best.score-goal.score>.135&&best.score-(other?.score||0)>.018&&goal.fit<.8){
   return {state:-1,label:'像 '+best.name,guess:best.name}
  }
  if(goal.fit>.79&&goal.hits>=2)return {state:0,label:'部分符合',count:goal.hits}
  return {state:0,label:'暂不确定'}
 }
 // Dominant pitch after excluding frequencies shared with the sounding strings.
 function leadPitch(peaks,guitar=[],single=false){
  // Only favor a weaker fundamental in isolated string checks.
  if(single){
   const top=peaks.reduce((a,b)=>a.v>b.v?a:b,{v:0})
   const base=peaks.find(p=>p.f>=76&&p.v>.24&&p.h>.55&&Math.abs(top.f/p.f-2)<.035)
   if(base)return base.m
  }
  let high=0,result=null
  for(const p of peaks){
   if(p.f<76||p.f>710||p.weight<.2)continue
   if(guitar.some(m=>Math.abs(p.m-m)<.55))continue
   const value=p.weight*(1+Math.min(1.5,p.h))
   if(value>high){high=value;result=p.m}
  }
  return high>.32?result:null
 }
 function onsetVerdict(times,targets,window,good){
  const choices=[]
  for(let i=0;i<targets.length;i++)for(let j=0;j<times.length;j++){
   const dt=times[j]-targets[i]
   if(Math.abs(dt)<=window)choices.push({i,j,dt})
  }
  const res=targets.map(()=>null),used=new Set()
  for(let {i,j,dt} of choices.sort((a,b)=>Math.abs(a.dt)-Math.abs(b.dt))){
   if(used.has(j)||res[i])continue
   used.add(j);res[i]={dt,time:times[j],state:Math.abs(dt)<=good?1:-1}
  }
  return res
 }
 // Minimum edit distance, preserving character positions through insertions/deletions.
 function align(ref,str){
  const a=[...ref],b=[...str],d=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1))
  for(let i=0;i<=a.length;i++)for(let j=0;j<=b.length;j++)d[i][j]=!i?j:!j?i:Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1))
  let i=a.length,j=b.length,indices=a.map(()=>-1)
  while(i&&j){
   if(a[i-1]===b[j-1]){indices[i-1]=j-1;i--;j--}
   else if(d[i][j]===d[i-1][j]+1)i--
   else if(d[i][j]===d[i][j-1]+1)j--
   else {i--;j--}
  }
  return {indices,count:indices.filter(x=>x>=0).length,distance:d[a.length][b.length]}
 }
 return {analyzer,shapeNotes,chordVote,leadPitch,onsetVerdict,align}
})()
