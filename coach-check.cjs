const fs=require('fs'),assert=require('node:assert/strict')
const src=n=>fs.readFileSync('dist/'+n+'.js','utf8')
const {Coach,Rhythm,Ear}=new Function('const custom=true,bars=[{id:0,part:0,n:16}],lines=[{bars:[0]}],starts=[0];\n'+['coach','rhythm','dsp','input'].map(src).join('\n')+'\nreturn {Coach,Rhythm,Ear}')()
for(const sr of [44100,48000])for(const lag of [null,.043,.12,.232,-1]){
 let result
 const probe=Coach.probe(2,.125,sr,x=>result=x)
 for(let k=0;k<sr*1.6;k+=1024){
  probe(Float32Array.from({length:1024},(_,j)=>{
   const t=(k+j)/sr,i=Math.floor(t*2),u=t-i*.5-(lag===-1?.05*i:lag)
   if(lag===null||u<0||u>.07)return 0
   return .13*Math.exp(u<.004?1800*(u-.004):-108*(u-.004))*Math.sin(2*Math.PI*(i?1020:1480)*u)
  }),k/sr)
 }
 if(lag===null||lag<0)assert.equal(result,null)
 else assert.ok(Number.isFinite(result)&&Math.abs(result-lag)<.01,String(result))
}
const hits=Array.from({length:8},(_,i)=>({at:i*.25,b:0,t:i*2,c:i<4?'C':'G',tones:[60]}))
const p={hits,chs:[hits[0],hits[4]],part:0,first:0,last:0,lo:0,hi:16,dur:2,unit:.125,kind:1}
const clip={kind:1,seconds:2,notes:hits.map(()=>({ms:0,db:-20})),chords:[{state:1},{state:-1}]}
const g=Rhythm.grade(p,clip)
assert.equal(g.score,100)
assert.deepEqual(Coach.stats(p,clip,g),{accuracy:50,total:85,known:2,drift:0,spread:0,changes:[0]})
assert.match(Rhythm.panel(p,clip),/85 分/)
assert.equal(Coach.stats(p,{...clip,kind:0},g).total,null)
assert.equal(Rhythm.grade(p,{...clip,notes:clip.notes.slice(0,5)}).score,null)
const r={rhythm:hits.map(h=>({...h,dt:0,db:-20})),singing:[],changes:clip.chords}
assert.match(Rhythm.live(p,r,2),/85 分/)
assert.doesNotMatch(Rhythm.live({...p,kind:2,lyrics:hits},r,2),/综合评分/)
clip.notes.slice(-3).forEach(n=>n.ms=70)
assert.match(Rhythm.panel(p,clip),/渐慢 70 ms/)
const models=Ear.shapeNotes({C:['x32010'],G:['320003']},[0,64,59,55,50,45,40],0)
const frames=[]
Ear.analyzer(48000,f=>{if(f.t>.2)frames.push(f)})(Float32Array.from({length:30000},(_,i)=>models[0].pitches.reduce((s,m)=>s+.08*Math.sin(2*Math.PI*i*440*2**((m-69)/12)/48000),0)),0)
assert.equal(Ear.chordVote(frames,models,'C').state,1)
assert.equal(Ear.chordVote(frames,models,'G').state,-1)
console.log('Calibration, chord discrimination, scoring and report checks passed')
