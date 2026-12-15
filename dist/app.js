const $=s=>document.getElementById(s), $$=s=>[...document.querySelectorAll(s)]
const paths={pulse:'M2 13h5l3-9 4 16 3-10 2 3h3',wave:'M3 10v4M7 6v12M12 3v18M17 6v12M21 10v4',grid:'M4 3v18M9 3v18M15 3v18M20 3v18M3 6h18M3 12h18M3 18h18',book:'M12 6Q7 3 2 5v15q5-2 10 0 5-2 10 0V5q-5-2-10 1v14',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17h.01',list:'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',chev:'M9 5l7 7-7 7',close:'M5 5l14 14M19 5L5 19',bulb:'M9 18q0-2-2-4a7 7 0 1 1 10 0q-2 2-2 4ZM10 21h4',hand:'M7 13V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-13 4l-4-6q-1-4 2-3l3 3',minus:'M5 12h14',plus:'M5 12h14M12 5v14',prev:'M5 5v14M19 5 9 12l10 7Z',next:'M19 5v14M5 5l10 7-10 7Z',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',loop:'M3 10V8q0-3 3-3h14l-3-3m3 3-3 3M21 14v2q0 3-3 3H4l3 3m-3-3 3-3',sliders:'M4 3v11m0 4v3M12 3v4m0 4v10M20 3v9m0 4v5M2 14h4v4H2zM10 7h4v4h-4zM18 12h4v4h-4z',zoom:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6M6 10h8m-4-4v8',arrow:'M3 12h18m-6-6 6 6-6 6',play:'M7 4v16l13-8Z',pause:'M6 5h4v14H6zM14 5h4v14h-4z',dot:'M6 12h12'}
function icon(k,n=19){return '<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="'+(['play','pause'].includes(k)?'currentColor':'none')+'"><path d="'+paths[k]+'"/></svg>'}
$$('i[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i))
let capo=6,custom=null,chain=null
let B=7,T=0,bpm=50,mode=0,playing=false,page=0,tracks=[true,true,false,true],intro=0,pg=1
try{const user=JSON.parse(localStorage.getItem('lq2'));if(user&&bars[user.B]){B=user.B;bpm=user.bpm;tracks=user.tracks;mode=user.mode;chain=user.chain??null;if(mode===4){B=bars[B].part===8?16:7;T=12}}}catch{}
function save(){if(custom)return;try{localStorage.setItem('lq2',JSON.stringify({B,bpm,mode,tracks,chain}))}catch{}}
const hand={'1':'食指','2':'中指','3':'无名指','4':'小指',T:'拇指'}
const fmt=c=>nameOf(c)+(c.endsWith('扫')?' · 扫弦':'')
function neck(c,color='#89eed0',active=[]){
 if(!shapes[c])return '<span>单音练习</span>'
 const [f,d]=shapes[c],x=i=>18+23*i,frets=[...f].map(Number).filter(v=>v>0),off=Math.max(...frets)>4?Math.min(...frets)-1:0
 let s='<svg class="neck" viewBox="0 0 151 135" role="img" aria-label="'+c+' 六至一弦 '+f+'">'
 if(off)s+='<text x="1" y="38" fill="#b5bccc" font-size="12">'+(off+1)+'</text>'
 for(let i=0;i<5;i++)s+='<path d="M18 '+(22+i*23)+'h115" stroke="#737d93" stroke-width="'+(i?1:3)+'"/>'
 for(let i=0;i<6;i++){
 const lit=active.includes(6-i)
 s+='<path d="M'+x(i)+' 22v92" stroke="'+(lit?color:'#929bae')+'" stroke-width="'+(lit?2.8:1.9-i*.18)+'"/>'
 s+='<text x="'+x(i)+'" y="131" fill="'+(lit?color:'#b5bccc')+'" font-size="12" text-anchor="middle">'+(6-i)+'</text>'
 if(f[i]==0||f[i]==='x')s+='<text x="'+x(i)+'" y="15" fill="#d5d9e7" font-size="15" text-anchor="middle">'+(f[i]==='x'?'×':'○')+'</text>'
 else{
 const y=10.5+(f[i]-off)*23
 s+='<circle cx="'+x(i)+'" cy="'+y+'" r="9.7" fill="'+color+'"/><text x="'+x(i)+'" y="'+(y+4.5)+'" fill="#122024" font-weight="700" font-size="13" text-anchor="middle">'+d[i]+'</text>'
 }}
 return s+'</svg>'
}
let order=bars.flatMap(b=>b.ch.map(o=>({...o,b:b.id})))
function nextChange(b,t){
 let c=chord(b,t)
 return order.find(k=>(k.b>b.id||k.b===b.id&&k.t>t)&&k.x!==c)
}
function explain(c,n,b,t){
 if(custom)return customChange(c,n)
 if(!shapes[c])return '按右手区标出的单音品位弹奏。每组三连音占一拍，听节拍器保持均匀。'
 if(!n||!shapes[n])return shapes[c][2]
 const key=c+'>'+n
 if(key==='E7>Am7'&&![7,16].includes(b.id))return '中指从五弦移到四弦 2 品，食指从三弦移到二弦 1 品。五弦空弦先响。'
 if(key==='C>Bm7-5'&&b.id!==0)return '食指先找五弦 2 品，中指找到三弦 2 品，小指按二弦 3 品。低音出来后再准备一弦 1 品。'
 if(key==='Am7>Fsus2'&&b.id!==4&&b.id!==48)return '保留二弦 1 品，先准备六弦低音，再把无名指和小指并排放在五、四弦 3 品。'
 if(key==='C/E>Dm7'&&b.id===49)return '保留二弦 1 品。四弦放开，提前按好一弦 1 品，两根弦一起弹响后再接三弦 2 品。'
 if(key==='Dm7>G'&&b.id===23)return '先准备六弦 3 品和五弦 2 品，放开三弦、二弦，小指落一弦 3 品后再弹琶音。'
 if(key==='G7>C'&&b.id!==10)return '中指和无名指同时向细弦方向挪一根，食指从一弦移到二弦 1 品。'
 if(key==='E7>Am7'&&b.id===16)return '中指、食指同时向细弦方向挪一根，品位不变。唱着“落”换和弦，拨五弦时仍然延长。'
 if(changes[key])return changes[key]
 const [f,d]=shapes[c],[g,e]=shapes[n],keep=[]
 for(let i=0;i<6;i++)if(+f[i]&&f[i]===g[i]&&e[i]===d[i])keep.push(hand[e[i]]+'留在'+(6-i)+'弦 '+g[i]+' 品')
 return (keep.length?keep.join('，')+'。':'先放松指尖，手指贴近琴弦。')+shapes[n][2]
}
const labels=['单句循环','小节循环','按谱连播','单句一次','难点循环','连段练习']
function directory(){
 let last=''
 $('directory').innerHTML=lines.map((l,i)=>{
 const group=l.section!==last?'<div class="label">'+l.section+'</div>':'';last=l.section
 return group+'<button data-line="'+i+'" title="'+l.title+'"><em>'+String(i+1).padStart(2,'0')+'</em><span>'+l.title+'</span></button>'
 }).join('')
 $('directory').onclick=e=>{let a=e.target.closest('[data-line]');if(a)choose(+a.dataset.line)}
}
function markLine(i){
 $$('[data-line]').forEach((a,j)=>{a.classList.toggle('sel',i===j);a.querySelector('em').innerHTML=i===j?icon('wave',18):String(j+1).padStart(2,'0')})
 let a=document.querySelector('.sel'),d=$('directory')
 if(a){let y=a.getBoundingClientRect().top-d.getBoundingClientRect().top;if(y<0||y>d.clientHeight-50)d.scrollTop+=y-d.clientHeight*.45}
}
function hideMenu(){$('side').classList.remove('open')}
$('openMenu').onclick=()=>{if(innerWidth<=960){$('side').classList.add('open');markLine(bars[B].part)}else{markLine(bars[B].part);document.querySelector('.sel').focus();$('directory').scrollTop+=document.querySelector('.sel').getBoundingClientRect().top-$('directory').getBoundingClientRect().top-80}}
$('closeMenu').onclick=$('shade').onclick=hideMenu
function title(s){return s==='8'?'1̇':s==='K'?'7̣':s==='L'?'6̣':s}
function endingPreview(line){
 const box=$('endingPreview')
 box.hidden=true
 box.replaceChildren()
 if(custom)return
 // Use the same three score events as the melody track, including the next downbeat.
 const id=line.bars.find(i=>bars[i].v.some(v=>v.t===15&&v.x[0]==='L'))
 if(id==null)return
 const phrase=[bars[id].v.at(-2),bars[id].v.at(-1),bars[id+1].v[0]]
 const chars=phrase.map(v=>v.word.ch),button=document.createElement('button')
 if(B===id&&chars[1]==='替')$('tip').textContent='第 4 拍先拨三弦，嘴里空半拍。后两格唱“代、替”，右手让三弦延响。下一小节换 Dm7，唱“你”。'
 button.innerHTML=icon('play',15)+'试听「'+chars.join('')+'」'
 const caption=document.createElement('span')
 caption.textContent='「'+chars[0]+'」唱 1，「'+chars[1]+'」下行到低音 6，下一拍「'+chars[2]+'」回到 1。'
 button.onclick=()=>{
  jump(id,14)
  const at=audio().currentTime+.025,unit=15/bpm
  phrase.forEach((v,i)=>tone(hz(notes[v.x[0]]),at+i*unit,i===2?Math.min(.95,unit*4):unit-.01,.16,'m'))
 }
 box.append(button,caption);box.hidden=false
}
function pickText(x,c){
 if(!x)return '·'
 if(x==='~')return '延'
 const a=x[0]
 if('DUR'.includes(a))return {D:'↓',U:'↑',R:'琶'}[a]
 if('HS'.includes(a))return a
 return parsePick(x,c).map(k=>k[0]).join('+')
}
function desc(x,c){
 if(!x)return '右手不拨'
 if(x==='~')return '延音，不重拨'
 const k=x[0],p=parsePick(x,c)
 if('DUR'.includes(k))return {D:'下扫',U:'上扫',R:'琶音'}[k]+' '+p[0][0]+' 至 '+p.at(-1)[0]+' 弦'
 if('HS'.includes(k))return p[0][0]+' 弦'+(k==='H'?'击':'滑')+'到 '+p[0][1]+' 品'
 return p.map(a=>a[0]).join('、')+' 弦'+(p.length>1?'齐拨':'')
}
function makeGrid(b){
 let s='',lab='<div class="rowlabs"><span>和弦</span><span>拍点</span><span>右手</span><span>简谱</span><span>唱词</span></div>'
 for(let i=0;i<b.n/4;i++){
 if(!i)s+=lab;if(i>0&&i%2===0)s+=lab.replace('rowlabs','rowlabs second')
 const ticks=b.ts.filter(t=>Math.floor(t/4)===i)
 s+='<div class="beat" style="grid-template-columns:repeat('+ticks.length+',minmax(0,1fr))"><span class="ch">'+(b.ch.find(a=>a.t===i*4)?nameOf(chord(b,i*4)):'')+'</span>'
 for(let [j,t] of ticks.entries()){
 let c=chord(b,t),x=b.p.find(a=>a.t===t)?.x,v=lastAt(b.v,t),newNote=v?.t===t
 let q=pickText(x,c),pitch=newNote?(v.label??title(v.x[0])):v?.word?'–':'·',syll=v?.word?(newNote&&v.x[1]!=='~'?v.word.ch:'—'):''
 const low=newNote&&!custom&&['K','L'].includes(v.x[0])
 const toneName=low?' 低音'+pitch[0]:''
 if(low)pitch=pitch[0]
 const count=j===0?i+1:(ticks.length===3?['','三','连']:['','e','&','a'])[j]
 s+='<button class="tick" data-t="'+t+'" aria-label="第'+(i+1)+'拍第'+(j+1)+'格 '+desc(x,c)+' '+(v?.word?.ch||'休止')+toneName+'"><span></span><span>'+count+'</span><span class="pick '+(!x?'thin':q.length>3?'multi':'')+'">'+q+'</span><span class="pitch '+(low?'lowPitch':!newNote?'thin':'')+'">'+pitch+'</span><strong class="'+(syll==='—'?'thin':'')+'">'+syll+'</strong></button>'
 }s+='</div>'
 }
 $('ticks').innerHTML=s
 if(custom)document.querySelectorAll('#ticks .tick strong').forEach(el=>{if(el.textContent.length>1)el.classList.add('wordText')})
}
let oldB=-1,oldPair=''
function render(){
 const b=bars[B],l=lines[b.part],c=chord(b,T),v=lastAt(b.v,T),x=b.p.find(a=>a.t===T)?.x,p=parsePick(x,c),str=p.map(a=>a[0]),n=nextChange(b,T),now=Math.floor(T/4)
 if(oldB!==B){
 $('ticks').style.setProperty('--beats',b.n/4)
 oldB=B;markLine(l.id);save()
 $('currentPart').textContent=(innerWidth<=960&&!custom?'泪桥 · ':'')+l.section+(innerWidth<=500?'':' / '+String(l.id+1).padStart(2,'0'))
 $('tip').textContent=l.hint
 endingPreview(l)
 $('measures').innerHTML=l.bars.map((a,i)=>'<button data-b="'+a+'" class="'+(a===B?'active':'')+'">小节 '+(i+1)+'</button>').join('')
 $('dots').innerHTML='<i></i>'.repeat(b.n/4)
 let list=words.filter(k=>k.part===b.part)
 $('lyrics').classList.toggle('long',list.length>14)
 $('lyrics').innerHTML=list.length?list.map((w,i)=>'<button data-w="'+words.indexOf(w)+'" class="'+(i&&(w.b!==list[i-1].b||w.t===12&&w.b===7)?'gap':'')+'">'+w.ch+'</button>').join(''):'<h2>'+l.title+'</h2>'
 makeGrid(b)
 $('back').disabled=l.id===0;$('next').disabled=l.id===lines.length-1
 }
 $$('#dots i').forEach((a,i)=>a.classList.toggle('on',i===now))
 $$('.tick').forEach(a=>a.classList.toggle('now',+a.dataset.t===T))
 $$('[data-w]').forEach(a=>{let w=words[+a.dataset.w];a.classList.toggle('lit',v?.word===w);a.classList.toggle('done',v?.word!==w&&(w.b<B||w.b===B&&w.t<T))})
 const vocal=!v?.word?(b.v.length?'休止':'器乐'):(v.t!==T||v.x[1]==='~'?'延长':'唱')+'「'+v.word.ch+'」'+(!custom&&['L','K'].includes(v.x[0])?' · 低音 '+title(v.x[0])[0]:'')
 $('live').innerHTML=intro?'准备进入　<b>'+intro+'</b>':'<b>'+nameOf(c)+'</b><span></span>'+desc(x,c)+'<span></span>'+vocal
 $$('.tick.now').forEach(a=>a.setAttribute('title',desc(x,c)+' · '+vocal))
 const key=B+c+(n?.x||'')
 if(oldPair!==key){
 oldPair=key
 const block=(s,clr)=>'<button data-c="'+s+'">'+nameOf(s)+neck(s,clr)+'</button>'
 $('pair').innerHTML=block(c,'#89eed0')+(n?'<i>'+icon('arrow',25)+'</i>'+block(n.x,'#bdadff'):'')
 $('change').textContent=explain(c,n?.x,b,T)
 }
 $('count').textContent='第 '+(now+1)+' 拍 · 第 '+(1+b.ts.filter(t=>t<T&&Math.floor(t/4)===now).length)+' 格'
 const fingerMap=['','A','M','I','P','P','P']
 if(!/^[RDU]/.test(x)&&str.includes(4)&&str.some(s=>s>4)){fingerMap[4]='I';fingerMap[3]='M';fingerMap[2]='A'}
 const rightNames={A:'无名指',M:'中指',I:'食指',P:'拇指'}
 $('plucks').innerHTML=[6,5,4,3,2,1].map(s=>'<button class="'+(str.includes(s)?'lit':'')+'" data-string="'+s+'" aria-label="试听'+s+'弦"><span>'+s+'</span><i style="--w:'+(1+s*.42)+'px"></i><span>'+fingerMap[s]+'</span></button>').join('')
 $('act').textContent=desc(x,c)
 $('finger').textContent=!p.length?(v?.word?'右手放松，嘴里'+vocal+'。':'等下一次拨弦。'):/^[SH]/.test(x)?'左手完成这个音，右手不用再拨。':/^[RDU]/.test(x)?(x[0]==='R'?'由粗弦到细弦依次拨响。':'保持手腕摆动，空格不触弦。'):p.map(([s,f])=>rightNames[fingerMap[s]]+'拨 '+s+' 弦'+(f?' '+f+' 品':'空弦')).join('，')
 const small=$('extra')
 if(small){
 const extra=b.p.filter(k=>/[.]/.test(k.x)).map(k=>{
 const z=parsePick(k.x,chord(b,k.t))
 const txt=z.map(([a,d])=>a+'弦'+(d?d+'品':'空弦')).join('＋')
 return '<button class="'+(T===k.t?'active':'')+'" data-off="'+k.t+'">'+(k.x[0]==='H'?'击到 ':k.x[0]==='S'?'滑到 ':'')+txt+'</button>'
 })
 small.hidden=!extra.length
 if(extra.length)small.innerHTML='<span>谱中加音</span>'+extra.join('')
 }
 const range=limits(),total=range[1]-range[0]
 $('progress').firstChild.style.width=Math.max(0,Math.min(100,100*(abs(B,T)-range[0])/total))+'%'
 $('speed').innerHTML='<strong>'+bpm+'</strong> BPM'
 Chain.paint()
 const scopeLabel=mode===5?(chain.repeat?'选段循环':'选段一次'):labels[mode]
 $('loop').querySelector('span').textContent=scopeLabel;$('loop').title=scopeLabel;$('loop').setAttribute('aria-label',scopeLabel)
}
const starts=[],steps=[]
let lengthAll=0
for(let b of bars){starts.push(lengthAll);for(let t of b.ts)steps.push({b:b.id,t,pos:lengthAll+t});lengthAll+=b.n}
const abs=(i,t)=>starts[i]+t,idx=(b,t)=>steps.findIndex(s=>s.b===b&&s.t===t)
function limits(){
 if(mode===5)return [starts[chain.first],starts[chain.last]+bars[chain.last].n]
 let line=lines[bars[B].part]
 if(!custom&&mode===4&&[4,8].includes(line.id))return [starts[line.bars[0]]+12,starts[line.bars[1]]+8]
 if(mode===1)return [starts[B],starts[B]+bars[B].n]
 if(mode===2)return [0,lengthAll]
 return [starts[line.bars[0]],starts[line.bars.at(-1)]+bars[line.bars.at(-1)].n]
}
let ac,bus,timer,generation=0,delayed=[],comp
function audio(){
 if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();comp=ac.createDynamicsCompressor();comp.connect(ac.destination);bus=ac.createGain();bus.connect(comp)}
 if(ac.state!=='running')ac.resume()
 return ac
}
const hz=m=>440*2**((m-69)/12),midi=[0,64,59,55,50,45,40]
function tone(f,at,len,vol,kind='g',ctx=ac,dest=bus){
 let g=ctx.createGain(),o=ctx.createOscillator()
 o.frequency.value=f
 if(kind==='g'){
 if(!ctx.wave)ctx.wave=ctx.createPeriodicWave(new Float32Array(8),new Float32Array([0,1,.48,.27,.16,.11,.055,.03]))
 o.setPeriodicWave(ctx.wave)
 }else o.type=kind==='m'?'triangle':'sine'
 const end=at+len
 g.gain.setValueAtTime(.0001,at)
 g.gain.exponentialRampToValueAtTime(vol,at+(kind==='m'?.02:.004))
 if(kind==='m')g.gain.setValueAtTime(vol*.88,Math.max(at+.022,end-.05))
 g.gain.exponentialRampToValueAtTime(.0001,end)
 o.connect(g);g.connect(dest);o.start(at);o.stop(end+.01)
}
function guitar(x,c,at,len=1.65,ctx=ac,dest=bus){
 if(!x||x==='~')return
 let notes=parsePick(x,c),spread=x[0]==='R'?.046:/^[DU]/.test(x)?.014:0
 for(let [i,[s,f]] of notes.entries())tone(hz(midi[s]+capo+f),at+spread*i,len,(x[0]==='H'||x[0]==='S'?.105:.19)/Math.sqrt(notes.length),'g',ctx,dest)
}
const notes={K:52,L:51,1:54,2:56,3:58,4:59,5:61,6:63,7:65,8:66}
function playStep(st,at,first=false,preview=false){
 const b=bars[st.b],t=st.t,c=chord(b,t),unit=15/bpm,x=b.p.find(a=>a.t===t)?.x
 if(tracks[0]&&x){
 const next=b.p.find(a=>a.t>t)
 guitar(x,c,at,next&&/^[HS]/.test(next.x)?(next.t-t)*unit+.025:Math.min(1.75,unit*6.4))
 }
 if(!preview&&tracks[2]&&t%4===0)tone(t?1090:1550,at,.065,.14,'k')
 let v=lastAt(b.v,t)
 if(tracks[1]&&v?.word&&(v.pitch||notes[v.x[0]])&&(first||v.t===t)){
 let prev=bars[st.b-1]?.v.at(-1)
 if(!first&&!t&&v.x[1]==='~'&&prev?.x[0]===v.x[0])return
 let end=b.v.find(a=>a.t>t)?.t??b.n,after=bars[st.b+1]
 if(end===b.n&&after?.v[0]?.x===v.x[0]+'~'&&limits()[1]>starts[st.b]+b.n)end+=after.v[1]?.t||after.n
 tone(hz(v.pitch??notes[v.x[0]]),at,preview?.34:Math.max(.07,Math.min(end-t,limits()[1]-st.pos)*unit-.018),.16,'m')
 }
}
function playIcon(){
 $('play').innerHTML=icon(playing?'pause':'play',26)
 $('play').setAttribute('aria-label',playing?'暂停':'播放')
}
function stop(){
 generation++;clearInterval(timer);delayed.forEach(clearTimeout);delayed=[];playing=false;intro=0
 if(bus){const g=bus;g.gain.setTargetAtTime(.00001,ac.currentTime,.009);setTimeout(()=>{g.disconnect()},90);let fresh=ac.createGain();fresh.connect(comp);bus=fresh}
 playIcon()
}
function start(pre=true){
 audio();stop();playing=true;playIcon()
 const gen=generation,[lo,hi]=limits(),begin=steps.findIndex(s=>s.pos>=lo)
 let i=idx(B,T);if(i<0||steps[i].pos<lo||steps[i].pos>=hi)i=begin
 let when=ac.currentTime+.045,unit=15/bpm,lead=pre&&tracks[3]?4:0,first=true,done=false
 function sync(at,f){let h=setTimeout(()=>{if(gen===generation)f();delayed=delayed.filter(id=>id!==h)},Math.max(0,(at-ac.currentTime)*1000));delayed.push(h)}
 function pump(){
 if(done||gen!==generation)return
 while(when<ac.currentTime+.105){
 if(lead){const n=lead--;tone(n===4?1550:1080,when,.085,.19,'k');sync(when,()=>{intro=n;render()});when+=unit*4;continue}
 const st=steps[i];playStep(st,when,first);first=false
 sync(when,()=>{B=st.b;T=st.t;intro=0;render()})
 i++;const pos=steps[i]?.pos??lengthAll
 when+=(Math.min(hi,pos)-st.pos)*unit
 if(pos>=hi){
 if([2,3].includes(mode)||mode===5&&!chain.repeat){done=true;sync(when,()=>{stop();B=steps[begin].b;T=steps[begin].t;render()});break}
 i=begin;first=true
 }
 }
 }
 pump();timer=setInterval(pump,22)
}
function jump(b,t=0,hear=false,resume=false){
 const go=playing&&resume;stop();B=b;T=t
 if(mode===5&&(B<chain.first||B>chain.last)){mode=0;chain=null}
 if(mode===4&&(custom||![4,8].includes(bars[B].part)||abs(B,T)<limits()[0]||abs(B,T)>=limits()[1]))mode=0
 render();if(go)start(false);else if(hear){audio();playStep(steps[idx(B,T)],ac.currentTime+.01,true,true)}
}
function choose(i){
 if(!lines[i])return
 hideMenu();if(mode===4)mode=0
 const target=mode===5&&i===bars[chain.first].part?chain.first:lines[i].bars[0]
 jump(target,0,false,true);window.scrollTo(0,0)
}
function step(n){let s=steps[idx(B,T)+n];if(s)jump(s.b,s.t,true)}
$('stepback').onclick=()=>step(-1);$('step').onclick=()=>step(1)
$('play').onclick=()=>{if(playing){stop();render()}else start()}
$('back').onclick=()=>choose(bars[B].part-1);$('next').onclick=()=>choose(bars[B].part+1)
$('ticks').onclick=e=>{const a=e.target.closest('.tick');if(a)jump(B,+a.dataset.t,true)}
$('lyrics').onclick=e=>{const a=e.target.closest('[data-w]');if(a){let w=words[+a.dataset.w];jump(w.b,w.t,true)}}
$('measures').onclick=e=>{const a=e.target.closest('[data-b]');if(a)jump(+a.dataset.b,0,false,true)}
$('plucks').onclick=e=>{
 const a=e.target.closest('[data-string]');if(!a)return
 stop();audio();render();let s=+a.dataset.string,c=chord(bars[B],T),f=parsePick(bars[B].p.find(o=>o.t===T)?.x,c).find(y=>y[0]===s)?.[1]??shapes[c]?.[0][6-s]??0
 if(f==='x'){$('act').textContent=s+' 弦不弹';return}
 guitar(s+'.'+f,c,ac.currentTime+.01);$('act').textContent=s+' 弦'+(+f?' '+f+' 品':'空弦')
}
function openBox(h,html){
 $('boxtitle').textContent=h;$('body').innerHTML=html
 if(!$('box').open)$('box').showModal()
}
$('close').onclick=()=>$('box').close()
$('box').onclick=e=>{if(e.target===$('box')&&(e.clientX<$('box').getBoundingClientRect().left||e.clientX>$('box').getBoundingClientRect().right||e.clientY<$('box').getBoundingClientRect().top||e.clientY>$('box').getBoundingClientRect().bottom))$('box').close()}
function setTempo(v){bpm=Math.max(30,Math.min(130,+v));if(playing)start(false);save();render()}
$('slower').onclick=()=>setTempo(bpm-5);$('faster').onclick=()=>setTempo(bpm+5)
$('speed').onclick=()=>{
 openBox('练习速度','<div class="big" id="read">'+bpm+' BPM</div><input aria-label="每分钟拍数" type="range" min="30" max="130" id="range" value="'+bpm+'"><div class="choices">'+[40,50,60,70,80,90].map(k=>'<button class="opt">'+k+'</button>').join('')+'</div><p>原谱未标速度。先从 50 BPM 开始，连续三遍唱准再加 5 BPM。</p>')
 const update=v=>{setTempo(v);$('range').value=v;$('read').textContent=v+' BPM'}
 $('range').oninput=e=>update(e.target.value);$$('.opt').forEach(a=>a.onclick=()=>update(a.textContent))
}
$('sound').onclick=()=>{
 openBox('跟练音轨',['吉他伴奏','唱词旋律提示音','节拍器','开始前预备四拍'].map((s,i)=>'<button class="switch '+(tracks[i]?'on':'')+'" aria-pressed="'+tracks[i]+'">'+s+'<b></b></button>').join('')+'<p>旋律提示音按简谱合成，不含真人演唱。先只开旋律跟唱，再加吉他。戴耳机时如有延迟，可试用外放。</p>')
 $$('.switch').forEach((a,i)=>a.onclick=()=>{tracks[i]=!tracks[i];a.classList.toggle('on',tracks[i]);a.setAttribute('aria-pressed',tracks[i]);save()})
}
$('loop').onclick=()=>{
 const here=bars[B].part
 openBox('练习范围','<div class="choices">'+labels.slice(0,custom?4:5).map((s,i)=>'<button class="opt '+(i===mode?'active':'')+'">'+s+'</button>').join('')+'</div><p>单句循环会反复练目录中的同一句。按谱连播从当前位置顺着两页弹到结尾，依次展示两个房子，不自动跳回。</p><p>难点循环从“'+(here===8?'竟也':'我心')+'落”唱到“花一样飘”，专练 E7 换 Am7。选好后按播放。</p>')
 if(custom){$('body').querySelector('p').textContent='按谱连播会从当前格演奏到最后。';$('body').lastElementChild.remove()}
 $('body').querySelector('.choices').insertAdjacentHTML('beforeend','<button id="pickChain" class="opt '+(mode===5?'active':'')+'">连段练习</button>')
 $('pickChain').onclick=Chain.picker
 $$('#body .opt:not(#pickChain)').forEach((a,i)=>a.onclick=()=>{
 let run=playing;stop();mode=i;chain=null
 if(i===4){B=here===8?16:7;T=12}else if(i===0||i===3){B=lines[here].bars[0];T=0}else if(i===1)T=0
 $('box').close();save();render();if(run)start(false)
 })
}
function detail(c){
 if(!shapes[c]){instructions();return}
 stop();render()
 const [f,d,h]=shapes[c]
 let list=order.filter(o=>o.x===c),targets=new Set()
 let examples=list.map(o=>{
 let n=nextChange(bars[o.b],o.t)
 if(!n||!shapes[n.x]||targets.has(n.x))return ''
 targets.add(n.x)
 return '<button class="way" data-go="'+o.b+','+o.t+'"><b>'+nameOf(c)+' 转 '+nameOf(n.x)+'</b><span>'+lines[bars[o.b].part].title+'</span>'+icon('chev',16)+'</button>'
 }).join('')
 openBox(fmt(c)+' 指法','<div class="detail">'+neck(c)+'<table>'+[...f].map((a,i)=>'<tr><td>'+(6-i)+' 弦</td><td>'+(a==='x'?'不弹':a==='0'?'空弦':a+' 品')+'</td><td>'+(hand[d[i]]||'')+'</td></tr>').join('')+'</table></div><p>'+h+'</p><button id="audition" class="opt active">'+icon('play',16)+'试听和弦</button><p>实谱换弦练习</p>'+examples)
 $('audition').onclick=()=>{audio();guitar('R61',c,ac.currentTime+.01,2)}
 $$('[data-go]').forEach(a=>a.onclick=()=>{let [b,t]=a.dataset.go.split(',').map(Number);$('box').close();setPage(0);mode=0;jump(b,t);window.scrollTo(0,0)})
}
$('more').onclick=()=>detail(chord(bars[B],T))
$('pair').onclick=$('cards').onclick=e=>{let a=e.target.closest('[data-c]');if(a)detail(a.dataset.c)}
$('cards').innerHTML=Object.keys(shapes).map(c=>'<button class="card" data-c="'+c+'"><b>'+fmt(c)+'</b>'+neck(c)+'<span>'+shapes[c][0].toUpperCase()+'</span></button>').join('')
function instructions(){
 openBox('怎么跟练','<p><b>按曲目设置变调夹</b>　谱图从左到右是六弦至一弦。数字 1、2、3、4 依次为食指、中指、无名指、小指，T 是拇指。○ 为空弦，× 不弹。品位从变调夹起算。</p><p><b>点字或点格</b>　跳到对应位置试听。底部中间播放，旁边的小尖角逐格走，最外侧切换前后句。空格键播放，方向键逐格走。</p><p><b>连段练习</b>　选定起止句和小节后可连续播放、跟练或录音。跨句衔接专练上句最后一小节和下句第一小节。选择范围外的句子会退出连段。</p><p><b>一拍四格</b>　按 1 e &amp; a 平均数。右手行是弦号，加号表示同时拨，点表示不拨，延表示连音。P、I、M、A 是右手拇、食、中、无名指。H 击弦，S 滑弦，琶为琶音，↓ 下扫，↑ 上扫。三连音每拍三等分。</p><p><b>唱词对齐</b>　紫色简谱是唱的音，1 上点为高八度，下点为低八度，0 休止。长线延续上一字，遇到新的简谱音只转音。弹唱对拍直接点一格，顶部会提示此刻唱什么。</p><p>《泪桥》按原图逐格整理，参照山山吉他的 G 调谱，在“替、去、织、成”处补了低音点。原图保留原标记。扫弦范围、装饰音时值及指法为练习建议。音色由浏览器合成。点击实时跟练可核对和弦、节奏与唱词。点击原谱可随时核对。</p>')
}
$('help').onclick=$('key').onclick=instructions
function scan(n){pg=n;$('scan').src='p'+n+'.png';$('pg1').classList.toggle('active',n===1);$('pg2').classList.toggle('active',n===2);$('paper').scrollLeft=0}
function setPage(p){
 if(custom&&!readySong()&&p!==2){editCurrent();return}
 $('mySongs').hidden=true;$('songs').classList.remove('active')
 stop();hideMenu();page=p
 $$('nav [data-page]').forEach((a,i)=>a.classList.toggle('active',i===p))
 ;['practice','library','source'].forEach((a,i)=>$(a).hidden=p!==i)
 document.querySelector('footer').hidden=p!==0
 if(p===2)showSource(custom?1:bars[B].page)
 if(!p)render()
 window.scrollTo(0,0)
}
$$('nav [data-page]').forEach((a,i)=>a.onclick=()=>setPage(i))
$('origin').onclick=()=>setPage(2);
$('zoom').onclick=()=>{let on=$('paper').classList.toggle('large');$('zoom').innerHTML=icon('zoom')+(on?'适宽':'放大')}
document.addEventListener('keydown',e=>{
 if($('box').open||page!==0)return
 if(e.key==='Escape')hideMenu()
 if(e.code==='Space'){e.preventDefault();$('play').click()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){stop();render()}})
$('extra').onclick=e=>{let a=e.target.closest('[data-off]');if(a)jump(B,+a.dataset.off,true)}
