const fs=require('fs'),assert=require('node:assert/strict')
const {Ear,MicIn}=new Function(fs.readFileSync('dist/dsp.js','utf8')+'\n'+fs.readFileSync('dist/input.js','utf8')+'\nreturn {Ear,MicIn}')()
let n=0
for(const rate of [44100,48000])for(const capo of [0,6])for(const m of [40,45,50,55,59,64])for(const level of [-88,-32])for(const overtone of [false,true]){
 const target=m+capo-.18,f=440*2**((target-69)/12),out=[],noise=[]
 let hits=0
 const feed=Ear.analyzer(rate,x=>{
  if(x.t<1)noise.push(x.rms)
  if(x.t>1&&x.attack!=null)hits++
  if(x.t>1.25&&x.rms>MicIn.floor(noise))out.push(Ear.leadPitch(x.peaks,[],true))
 })
 const signal=Float32Array.from({length:rate*2},(_,i)=>{
  const t=i/rate-1.12,a=2*Math.PI*f*t
  return t<0?0:10**((level+9)/20)*Math.exp(-t)* (overtone?.36*Math.sin(a)+Math.sin(2*a):Math.sin(a))
 })
 feed(signal,0)
 assert.ok(out.filter(x=>Math.abs(x-target)<.15).length>=10&&hits>0,JSON.stringify({rate,target,level,overtone,hits,out:out.slice(0,3)}))
 n++
}
let seed=42
for(const scale of [0,.00001]){
 const feed=Ear.analyzer(48000,x=>{assert.equal(x.attack,null);assert.equal(x.peaks.length,0)})
 feed(Float32Array.from({length:96000},()=>scale*((seed=seed*16807%2147483647)/2147483647-.5)),0)
}
console.log(n+' tones passed + silence and low noise')
