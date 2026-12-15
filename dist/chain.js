// Bar indices are inclusive. The player and the microphone use the same
// half-open interval on the sixteenth-note timeline.
const Chain=(()=>{
 const valid=r=>r&&Number.isInteger(r.first)&&Number.isInteger(r.last)&&r.first>=0&&r.first<=r.last&&r.last<bars.length
 const position=b=>lines[bars[b].part].bars.indexOf(b)+1
 const point=b=>(bars[b].part+1)+' 句 · 小节 '+position(b)
 const range=(a,z)=>{
  const start=bars[a].part,end=bars[z].part
  if(start===end)return '第 '+(start+1)+' 句 · 小节 '+position(a)+(a===z?'':'–'+position(z))
  if(a===lines[start].bars[0]&&z===lines[end].bars.at(-1))return '第 '+(start+1)+'–'+(end+1)+' 句'
  return point(a)+' → '+point(z)
 }
 function set(first,last,repeat=false){
  if(!valid({first,last}))return
  stop();mode=5;chain={first,last,repeat};B=first;T=0
  oldB=-1;oldPair='';render();save()
 }
 function leave(){
  stop();mode=0;chain=null;oldB=-1;render();save()
 }
 let stamp=''
 function paint(){
  const on=mode===5&&valid(chain)
  const key=[on,chain?.first,chain?.last,chain?.repeat,B,mode,bpm,custom?.id,document.body.classList.contains('listening')].join('/')
  if(stamp===key)return
  stamp=key
  const strip=$('chainStrip')
  strip.hidden=!on&&mode!==2
  $('chainOpen').setAttribute('aria-pressed',String(!!on))
  $$('#directory [data-line]').forEach((el,i)=>el.classList.toggle('chained',!!on&&i>=bars[chain.first].part&&i<=bars[chain.last].part))
  if(strip.hidden)return
  const first=on?chain.first:0,last=on?chain.last:bars.length-1
  const part=bars[B].part
  $('chainName').textContent=on?range(first,last)+(chain.repeat?' · 循环':''):'按谱连播'
  $('chainCount').textContent='第 '+(B-first+1)+' / '+(last-first+1)+' 小节'
  const next=part<bars[last].part?part+1:null
  $('chainNext').textContent=next!=null?'下一句　'+lines[next].title:
   (on&&chain.repeat&&!document.body.classList.contains('listening')?'接回　'+lines[bars[first].part].title:'最后一句')
 }
 function picker(){
  stop();render()
  if(!readySong())return editCurrent()
  const part=bars[B].part,active=mode===5&&valid(chain)
  openBox('连段练习',`
   <div class="chainPick">
    <div class="choices" id="chainPresets">
     <button id="pairLines" class="opt">本句＋下一句</button>
     <button id="joinBars" class="opt">跨句衔接</button>
     <button id="fromHere" class="opt">从这里到结尾</button>
     <button id="allBars" class="opt">全曲</button>
    </div>
    <div class="chainFields">
     <label>起始句<select id="fromLine"></select></label>
     <label>起始小节<select id="fromBar"></select></label>
     <label>结束句<select id="toLine"></select></label>
     <label>结束小节<select id="toBar"></select></label>
    </div>
    <div class="chainSummary"><strong id="chainSpan"></strong><span id="chainDuration"></span></div>
    <label class="toggleLine"><input id="chainRepeat" type="checkbox">循环播放选段</label>
    <p id="chainHelp">按目录顺序衔接。实时跟练和录音只在开头预备四拍，连续弹一遍后评分。</p>
    <div class="choices chainActions">
     <button class="primary" id="chainPlay">${icon('play',16)}播放连段</button>
     <button class="opt" id="chainLive">实时跟练</button>
     <button class="opt" id="chainRec">录音对比</button>
    </div>
    <button id="chainUse">只设置范围</button>
   </div>`)
  const from=$('fromLine'),to=$('toLine'),a=$('fromBar'),z=$('toBar'),repeat=$('chainRepeat')
  repeat.checked=!!active&&chain.repeat
  for(const line of lines){
   for(const field of [from,to])field.add(new Option((line.id+1)+' · '+line.section+' · '+line.title,line.id))
  }
  const populate=(field,line)=>field.replaceChildren(...lines[line].bars.map((b,i)=>new Option('小节 '+(i+1),b)))
  function show(){
   const i=+a.value,j=+z.value,units=starts[j]+bars[j].n-starts[i],sec=Math.round(units*15/bpm)
   $('chainSpan').textContent=range(i,j)
   $('chainDuration').textContent=(j-i+1)+' 小节 · '+bpm+' BPM · '+Math.floor(sec/60)+' 分 '+sec%60+' 秒'
   $('chainHelp').textContent=(!custom&&i<=bars.length-1&&i<=lines[16].bars.at(-1)&&j>=lines[17].bars[0]?'按目录依次弹第一房和第二房，不自动反复。':'按目录顺序衔接。')+'跟练和录音只在开头预备四拍，弹完一遍后评分。'
  }
  function fill(i,j){
   from.value=bars[i].part;to.value=bars[j].part
   populate(a,from.value);populate(z,to.value);a.value=i;z.value=j;show()
  }
  from.onchange=()=>{const i=lines[+from.value].bars[0];fill(i,+z.value<i?lines[+from.value].bars.at(-1):+z.value)}
  to.onchange=()=>{const j=lines[+to.value].bars.at(-1);fill(+a.value>j?lines[+to.value].bars[0]:+a.value,j)}
  a.onchange=()=>{if(+a.value>+z.value)z.value=a.value;show()}
  z.onchange=()=>{if(+z.value<+a.value)a.value=z.value;show()}
  const last=lines.length-1
  $('pairLines').onclick=()=>fill(lines[part].bars[0],lines[Math.min(last,part+1)].bars.at(-1))
  $('pairLines').disabled=part===last
  $('joinBars').disabled=lines.length===1
  $('joinBars').onclick=()=>{
   const i=Math.min(last-1,part)
   fill(lines[i].bars.at(-1),lines[i+1].bars[0]);repeat.checked=true
  }
  $('fromHere').onclick=()=>fill(B,bars.length-1)
  $('allBars').onclick=()=>fill(0,bars.length-1)
  if(active)fill(chain.first,chain.last)
  else if(mode===2)fill(B,bars.length-1)
  else fill(lines[part].bars[0],lines[Math.min(last,part+1)].bars.at(-1))
  function use(action){
   set(+a.value,+z.value,repeat.checked)
   $('box').close()
   if(action==='play')start()
   if(action==='live')$('mic').click()
   if(action==='rec')$('compare').click()
  }
  $('chainUse').onclick=()=>use()
  $('chainPlay').onclick=()=>use('play')
  $('chainLive').onclick=()=>use('live')
  $('chainRec').onclick=()=>use('rec')
 }
 $('chainOpen').onclick=$('chainName').onclick=picker
 $('chainOff').onclick=leave
 $('chainHome').onclick=()=>jump(mode===5?chain.first:0,0,false,true)
 return {set,valid,position,point,range,picker,paint}
})()

if(mode===5&&(!Chain.valid(chain)||B<chain.first||B>chain.last)){mode=0;chain=null}
directory();playIcon();render()
