const stock={bars:[...bars],lines:[...lines],words:[...words],shapes:{...shapes}}
const book=new Map()
let storage=null,urls=[],tempUrls=[]
const safe=s=>String(s).replace(/[<>"&']/g,'').trim().slice(0,80)
const pitchNames=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
const presets={Am:['x02210','002310'],A:['x02220','001230'],A7:['x02020','002030'],Amaj7:['x02120','002130'],Asus2:['x02200','002300'],Asus4:['x02230','002340'],D:['xx0232','000132'],Dm:['xx0231','000231'],D7:['xx0212','000213'],Dsus4:['xx0233','000134'],Dsus2:['xx0230','000130'],Dmaj7:['xx0222','000111'],E:['022100','023100'],Em:['022000','023000'],Em7:['020000','020000'],B7:['x21202','021304'],Cmaj7:['x32000','032000'],Cadd9:['x32033','032034'],C7:['x32310','032410'],Fmaj7:['xx3210','003210'],Gmaj7:['320002','320001'],'D/F#':['200232','T00132'],'C/G':['332010','432010'],'G/D':['xx0003','000004'],'Am/G':['302210','403210'],'D/A':['x00232','000132'],'F/C':['x33211','034211'],'A/C#':['x42220','041110'],'Em/B':['x22000','023000'],'G/F#':['200003','200004']}
function makeShape(c){
 if(!/^[A-G][a-zA-Z0-9#b/\-]{0,12}$/.test(c))return null
 if(Object.hasOwn(stock.shapes,c))return stock.shapes[c]
 const tip='按图从低音往高音依次落指，标为相同数字的按点可用同一根手指横按。'
 if(Object.hasOwn(presets,c))return [...presets[c],tip]
 const r=c.match(/^([A-G][#b]?)(m|7|m7|maj7|sus4|sus2|dim|dim7|add9|m7b5)?$/)
 if(!r)return null
 const root=(pitchNames.indexOf(r[1][0])+(r[1][1]==='#'?1:r[1][1]==='b'?-1:0)+12)%12
 const e=(root+8)%12,a=(root+3)%12,kind=r[2]||'M'
 const A={M:['x02220','013330'],m:['x02210','013421'],7:['x02020','013141'],m7:['x02010','013121'],maj7:['x02120','013241'],sus2:['x02200','013411'],sus4:['x02230','012341'],m7b5:['x01010','013141'],dim:['x0121x','012430']}
 const E={M:['022100','134211'],m:['022000','134111'],7:['020100','131211'],m7:['020000','131111'],maj7:['021100','142311'],sus4:['022200','123411']}
 const useA=!E[kind]||a<e,base=(useA?A:E)[kind],off=useA?a:e
 if(!base)return null
 let frets=[...base[0]].map(v=>v==='x'?'x':String(+v+off)).join('')
 if(frets.length!==6)return null
 return [frets,[...base[1]].map((v,i)=>frets[i]==='0'?'0':v).join(''),tip]
}
function customChange(c,n){
 if(!n)return shapes[c][2]
 const [f,d]=shapes[c],[g,e]=shapes[n],keep=[],add=[]
 for(let i=0;i<6;i++){
  if(!+g[i])continue
  if(f[i]===g[i]&&e[i]===d[i])keep.push(hand[e[i]]+'留在'+(6-i)+'弦')
  else add.push(hand[e[i]]+'按'+(6-i)+'弦 '+g[i]+' 品')
 }
 return (keep.length?keep.join('，')+'。':'先让手指放松，贴近弦。')+(add.length?add.join('，')+'。':'')+'从'+(6-[...g].findIndex(a=>a!=='x'))+'弦开始。'
}
function pickPattern(c,shape,style,n){
 let bass=6-[...shape[0]].findIndex(a=>a!=='x')
 if(style==='quarter')return [{t:0,x:'D'+bass+'1'}]
 if(style==='pop')return [{t:0,x:'D'+bass+'1'},{t:2,x:'U13'}]
 return [{t:0,x:String(n%2?2:bass)},{t:2,x:'3'}]
}
function tokens(s){
 const out=s.match(/[a-zA-Z]+(?:’[a-zA-Z]+)?(?:\^\d{1,2})?|[\p{L}\p{N}](?:\^\d{1,2})?|[-_]/gu)||[]
 return out.map(t=>{let [ch,n]=t.split('^');return {ch,pitch:+n>=30&&+n<97?+n:undefined}})
}
function compileSong(song){
 const out={bars:[],lines:[],words:[],shapes:{}},beatCount=+song.beats
 if(!['finger','quarter','pop'].includes(song.style))throw Error('请选择右手节奏。')
 if(![2,3,4].includes(beatCount))throw Error('请选择 2、3 或 4 拍。')
 let rows=song.text.split(/\r?\n/),section='练习',n=0
 // Pair a plain-text chord row with the following lyric row.
 for(let i=0;i<rows.length-1;i++){
  const chords=[...rows[i].matchAll(/[^\s|]+/g)]
  const next=rows[i+1].trim()
  if(!next||/^[#>{[]/.test(next)||!chords.length||!chords.every(m=>makeShape(m[0]))||next.split(/[ |]+/).every(c=>makeShape(c)))continue
  const syllables=tokens(next).map(a=>a.ch+(a.pitch?'^'+a.pitch:''))
  if(!syllables.length)continue
  rows[i]=chords.map((m,k)=>{
   const group=syllables.slice(Math.floor(k*syllables.length/chords.length),Math.floor((k+1)*syllables.length/chords.length))
   return '['+m[0]+']'+group.join(' ')
  }).join('')
  rows[++i]=''
 }
 for(let raw of rows){
  n++;let row=raw.trim()
  if(!row||row.startsWith('#')||row.startsWith('{'))continue
  if(row.startsWith('>')){section=safe(row.slice(1))||'练习';continue}
  if(!row.includes('[')&&/^[| ]*[A-G][\w#b/| \-]*$/.test(row))row=row.split(/[ |]+/).filter(Boolean).map(c=>'['+c+']').join('')
  if(!row.startsWith('['))throw Error('第 '+n+' 行请从和弦开始，例如 [C]第一句[G]第二句。')
  const parts=[...row.matchAll(/\[([^\]]+)\]([^\[]*)/g)]
  if(!parts.length||parts.length!==(row.match(/\[/g)||[]).length)throw Error('第 '+n+' 行的方括号不完整。')
  const line={id:out.lines.length,section,bars:[],title:'',hint:'右手采用所选的练习节奏。没有旋律的句子可选择只唱歌，按起音估计唱词节奏。'}
  let seq=[],lyrics=[],names=[],time=0
  for(let [,tag,text] of parts){
   let [c,len]=tag.trim().split(':');c=c.replace(/♭/g,'b').replace(/♯/g,'#').replace('ø7','m7b5')
   if(!/^[A-G][a-zA-Z0-9#b/\-]{0,12}$/.test(c)||!makeShape(c))throw Error('第 '+n+' 行暂不支持和弦 '+c+'，请改用常用指法。')
   out.shapes[c]=makeShape(c)
   const count=len===undefined?beatCount:Number(len)
   if(!Number.isInteger(count)||count<1||count>16)throw Error('和弦的拍数应为 1 到 16 的整数。')
   const units=count*4,ts=tokens(text)
   if(ts.some(v=>v.ch.length>36))throw Error('单个词过长，请用空格分开。')
   if(ts.length>units)throw Error('第 '+n+' 行 '+c+' 后的歌词太多。请拆句或增加拍数，例如 ['+c+':8]。')
   for(let i=0;i<count;i++)seq.push(c)
   names.push(c)
   ts.forEach((token,j)=>{if(token.ch==='-')return;lyrics.push({...token,at:time+Math.floor(j*units/ts.length)})})
   time+=units
   if(time>beatCount*4*8)throw Error('第 '+n+' 行超过 8 小节，请拆成短句。')
  }
  if(song.style==='finger')line.hint='练习编配为低音、三弦、二弦、三弦循环。奇数拍从低音起，偶数拍弹二弦。'
  else line.hint=song.style==='quarter'?'练习编配为每拍下扫一次，换和弦时先找低音。':'练习编配为每拍下扫一次，后半拍上扫高音弦。'
  line.hint+=song.xml?' 旋律和歌词按导入时值对齐至十六分音符。':' 每组唱词按格分配，短横线延长，底线休止。'
  line.title=lyrics.filter(a=>a.ch!=='_').map(a=>a.ch).join('')||names.join(' · ')
  if(line.title.length>48)line.title=line.title.slice(0,48)+'…'
  out.lines.push(line)
  let prev=null
  for(let i=0;i<seq.length;i+=beatCount){
   let count=Math.min(beatCount,seq.length-i)
   const b={id:out.bars.length,part:line.id,page:1,n:count*4,ts:Array.from({length:count*4},(_,k)=>k),p:[],ch:[],v:[]}
   for(let j=0;j<count;j++){
    const c=seq[i+j];if(!j||c!==seq[i+j-1])b.ch.push({t:j*4,x:c})
    for(let h of pickPattern(c,out.shapes[c],song.style,j))b.p.push({x:h.x,t:h.t+j*4})
   }
   const events=lyrics.filter(a=>a.at>=i*4&&a.at<i*4+b.n)
   if(prev?.word&&events[0]?.at!==i*4)b.v.push({...prev,t:0,x:'?~'})
   for(let {at,ch,pitch} of events){
    const t=at-i*4
    if(ch==='_'){prev={t,x:'0'};b.v.push(prev);continue}
    let word={ch,b:b.id,t,part:b.part};out.words.push(word)
    prev={t,word,pitch,x:'?'+ch,label:pitch?pitchNames[pitch%12]:'·'}
    b.v.push(prev)
   }
   line.bars.push(b.id);out.bars.push(b)
   if(out.bars.length>500)throw Error('谱子过长，请分成几个部分导入。')
  }
 }
 if(!out.lines.length)throw Error('请填入至少一行和弦或选择只保存原谱。')
 return out
}
function refreshTimeline(){
 order=bars.flatMap(b=>b.ch.map(o=>({...o,b:b.id})));lengthAll=0;steps.length=starts.length=0
 for(const b of bars){starts.push(lengthAll);for(let t of b.ts)steps.push({b:b.id,t,pos:lengthAll+t});lengthAll+=b.n}
 oldB=-1;oldPair=''
}
function clearURLs(arr){for(let u of arr)URL.revokeObjectURL(u);arr.length=0}
function activate(song){
 let chart=song?song.text.trim()?compileSong(song):null:stock
 stop();hideMenu();clearReview();clearURLs(urls);custom=song;capo=song?song.capo:6
 if(song)for(const blob of song.files)urls.push(URL.createObjectURL(blob))
 document.body.classList.toggle('custom',!!song)
 let title=song?.title||'泪桥'
 document.title=title+' · 弦间练习室'
 document.querySelector('.album h1').textContent=title
 document.querySelector('.album h1+div').textContent=song?'我的曲库 · 自选练习谱':'AI 陶喆 · 革命吉他制谱'
 document.querySelector('.spec').innerHTML='<span>Capo '+capo+'</span><span>'+(song?song.bpm+' BPM':'1 = F♯')+'</span><span>'+(song?.beats||4)+' / 4 拍</span>'
 $('editSong').hidden=!song;$('lessonNote').textContent=song?'自选节奏':'建议戴耳机'
 if(!chart){setPage(2);return}
 for(const a of [bars,lines,words])a.length=0
 bars.push(...chart.bars);lines.push(...chart.lines);words.push(...chart.words)
 for(const k of Object.keys(shapes))delete shapes[k]
 Object.assign(shapes,chart.shapes)
 refreshTimeline()
 B=song?0:7;T=0;mode=0;chain=null;bpm=song?song.bpm:50
 document.querySelector('.sect span').textContent=lines.length+' 句'
 directory()
 $('cards').innerHTML=Object.keys(shapes).map(c=>'<button class="card" data-c="'+c+'"><b>'+fmt(c)+'</b>'+neck(c)+'<span>'+shapes[c][0].toUpperCase()+'</span></button>').join('')
 setPage(0)
}
function readySong(){return !custom||!!custom.text.trim()}
function editCurrent(){editor(custom)}
function showSource(n){
 const file=custom?.files[n-1],pdf=file?.type==='application/pdf'||file?.name?.toLowerCase().endsWith('.pdf'),text=!!custom&&!file
 const num=custom?urls.length:2
 $('pages').innerHTML=Array.from({length:num},(_,i)=>'<button data-pg="'+(i+1)+'" class="'+(n===i+1?'active':'')+'">第 '+(i+1)+' 页</button>').join('')+(custom?'<button id="editSource">编辑练习</button>':'')
 $$('[data-pg]').forEach(a=>a.onclick=()=>showSource(+a.dataset.pg))
 if(custom)$('editSource').onclick=editCurrent
 document.querySelector('#source h1').textContent=(custom?.title||'泪桥')+' · 原谱'
 document.querySelector('#source p').textContent=custom?readySong()?'变调夹 '+capo+' 品 · '+custom.bpm+' BPM':'已保存原谱。点击编辑练习，填入和弦和歌词即可跟练。':'革命吉他制谱 · 变调夹 6 品 · 可放大后左右滑动'
 $('paper').classList.remove('large');$('paper').scrollLeft=0;$('zoom').hidden=!!pdf;$('zoom').innerHTML=icon('zoom')+'放大'
 $('scan').hidden=!!pdf||text;$('pdfView').hidden=$('pdfLink').hidden=!pdf;$('plain').hidden=!text
 $('pdfView').removeAttribute('data');$('pdfLink').removeAttribute('href')
 if(pdf){$('pdfView').data=urls[n-1];$('pdfLink').href=urls[n-1]}
 else if(text)$('plain').textContent=custom.text
 else{$('scan').src=custom?urls[n-1]:'p'+n+'.png';$('scan').alt=(custom?.title||'泪桥')+'原谱'}
}
function songPage(){
 stop();hideMenu();page=3
 $$('nav button').forEach(a=>a.classList.toggle('active',a.id==='songs'))
 ;['library','practice','source'].forEach(a=>$(a).hidden=true)
 $('mySongs').hidden=false;document.querySelector('footer').hidden=true;window.scrollTo(0,0)
 $('songList').innerHTML=''
 for(const s of [null,...[...book.values()].reverse()]){
  let card=document.createElement('div');card.className='songRow'
  card.innerHTML='<button class="openSong"><span class="cover"></span><span><b></b><small></small></span></button>'+(s?'<button class="changeSong">编辑</button><button class="export">导出文本</button><button class="remove">移除</button>':'<span class="tag">内置</span>')
  card.querySelector('b').textContent=s?.title||'泪桥'
  card.querySelector('small').textContent=s?(s.text.trim()?s.bpm+' BPM · Capo '+s.capo+' · '+s.beats+'/4':'仅原谱')+' · '+s.files.length+' 个附件':'26 句 · Capo 6 · 两页原谱'
  card.querySelector('.openSong').onclick=()=>activate(s)
  if(s){
   card.querySelector('.changeSong').onclick=()=>editor(s)
   card.querySelector('.export').disabled=!s.text.trim()
   card.querySelector('.export').onclick=()=>{
    const a=document.createElement('a'),u=URL.createObjectURL(new Blob(['{title: '+s.title+'}\n{capo: '+s.capo+'}\n{tempo: '+s.bpm+'}\n{beats: '+s.beats+'}\n{style: '+s.style+'}\n'+s.text],{type:'text/plain'}))
    a.href=u;a.download=s.title+'.cho';a.click();setTimeout(()=>URL.revokeObjectURL(u),10000)
   }
   card.querySelector('.remove').onclick=()=>{
    openBox('从曲库移除？','<p id="removeTitle"></p><div class="choices"><button class="opt" id="keepSong">取消</button><button class="opt warning" id="confirmRemove">确认移除</button></div>')
    $('removeTitle').textContent='将移除「'+s.title+'」和它在本浏览器保存的附件。'
    $('keepSong').onclick=()=>$('box').close()
    $('confirmRemove').onclick=async()=>{try{await persist(s,true);book.delete(s.id);if(s.id===custom?.id)activate(null);$('box').close();songPage()}catch{$('removeTitle').textContent='未能移除，请稍后重试。'}}
   }
  }
  $('songList').append(card)
 }
}
async function persist(s,remove=false){
 await storeReady
 if(!storage)throw Error('此浏览器未开放本机存储，请切换至普通浏览窗口。')
 return new Promise((ok,no)=>{
  let tx=storage.transaction('songs','readwrite'),st=tx.objectStore('songs')
  if(remove)st.delete(s.id);else st.put(s)
  tx.oncomplete=ok;tx.onerror=tx.onabort=()=>no(Error('无法保存，请检查可用空间或缩小附件。'))
 })
}
const storeReady=new Promise(ok=>{
 try{
  const req=indexedDB.open('strings-practice',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('songs',{keyPath:'id'})
  req.onerror=req.onblocked=()=>ok()
  req.onsuccess=()=>{storage=req.result
   const get=storage.transaction('songs').objectStore('songs').getAll()
   get.onsuccess=()=>{for(const s of get.result)book.set(s.id,s);if(page===3)songPage();ok()}
   get.onerror=()=>ok()
  }
 }catch{ok()}
})
$('songs').onclick=songPage;$('addSong').onclick=()=>editor(null);$('editSong').onclick=editCurrent
// MusicXML import reads the lyric-bearing part and explicit harmonies; keep the editable grid text.
function readXML(str){
 const doc=new DOMParser().parseFromString(str,'application/xml')
 if(doc.querySelector('parsererror')||doc.documentElement.localName!=='score-partwise')throw Error('请使用未压缩的 score-partwise MusicXML。')
 const one=(e,q)=>e?.querySelector(q)?.textContent.trim()||''
 const parts=[...doc.querySelectorAll('score-partwise > part')]
 const melody=parts.find(p=>p.querySelector('lyric text'))||parts[0],chords=parts.find(p=>p.querySelector('harmony'))
 if(!chords)throw Error('此文件没有和弦标记。请另导出含和弦的 MusicXML 或导入 ChordPro。')
 let beats=+(one(melody,'time beats')||4)
 if(![2,3,4].includes(beats)||+(one(melody,'time beat-type')||4)!==4)throw Error('目前支持 2/4、3/4、4/4 拍的 MusicXML。')
 const suffix={major:'',minor:'m',dominant:'7','major-seventh':'maj7','minor-seventh':'m7','suspended-fourth':'sus4','suspended-second':'sus2','half-diminished':'m7b5',diminished:'dim','diminished-seventh':'dim7'}
 const alter=x=>+x===-1?'b':+x===1?'#':''
 function readPart(part,isChord){
  let d=1
  return [...part.querySelectorAll('measure')].map(m=>{
   let pos=0,res=new Map()
   for(let item of m.children){
    const tag=item.localName
    if(tag==='attributes'){
     d=+one(item,'divisions')||d
     if(one(item,'beats')&&(+one(item,'beats')!==beats||+one(item,'beat-type')!==4))throw Error('请把变拍曲目分成固定拍号的片段。')
    }
    const len=+one(item,'duration')/d
    if(tag==='backup')pos-=len
    if(tag==='forward')pos+=len
    if(tag==='harmony'&&isChord){
     const kind=one(item,'kind')
     if(!Object.hasOwn(suffix,kind))throw Error('暂不支持这类和弦 '+kind)
     const bass=one(item,'bass-step')
     let c=one(item,'root-step')+alter(one(item,'root-alter'))+suffix[kind]+(bass?'/'+bass+alter(one(item,'bass-alter')):'')
     res.set(Math.max(0,Math.min(beats-1,Math.round(pos+Number(one(item,'offset'))/d))),c)
    }
    if(tag==='note'&&!item.querySelector('chord,grace')){
     const t=Math.round(pos*4),syll=one(item,'lyric text')
     if(!isChord&&t>=0&&t<beats*4){
      if(syll){
       const note=12*(+one(item,'pitch octave')+1)+pitchNames.indexOf(one(item,'pitch step'))+Number(one(item,'pitch alter'))
       const w=tokens(syll)[0]?.ch
       if(w)res.set(t,w+'^'+note)
      }else if(item.querySelector('rest')&&!res.has(t))res.set(t,'_')
     }
     pos+=len
    }
   }
   return res
  })
 }
 const h=readPart(chords,true),v=readPart(melody,false)
 let c=h.find(x=>x.size)?.values().next().value
 if(!c)throw Error('没有读到和弦。')
 const rows=h.map((m,i)=>{
  let text=''
  for(let j=0;j<beats;j++){
   c=m.get(j)||c;text+='['+c+':1]'
   for(let k=0;k<4;k++)text+=(v[i]?.get(j*4+k)||'-')+' '
  }
  return text.trim()
 })
 return {text:rows.join('\n'),beats,title:one(doc,'work-title')||one(doc,'movement-title'),bpm:Number(doc.querySelector('sound[tempo]')?.getAttribute('tempo'))}
}
function editor(original){
 stop();let files=original?.files?.slice()||[],xml=original?.xml||false
 openBox(original?'编辑曲目':'上传新谱','<div class="editGrid"><div><label class="dropFile">选择图片、PDF 或乐谱文件<span>多张 JPG / PNG / WebP，或 PDF、ChordPro、TXT、MusicXML</span><input hidden type="file" id="pickFiles" multiple accept=".jpeg,.jpg,.png,.webp,.pdf,.cho,.chopro,.pro,.txt,.musicxml,.xml"></label><div id="fileSummary"></div><div class="preview" id="preview"></div><div class="editorButtons"><button id="zoomFile" hidden>切换放大</button><button id="removeFiles" hidden>移除附件</button></div><p>图片和 PDF 作为对照原谱保存，不会自动转谱。照着谱点选和弦，再填唱词。也可导入带和弦的文本或未压缩 MusicXML。</p><details><summary>怎样标记节奏和唱词？</summary><p>每行一句。每个方括号默认一小节，[C:2] 表示 C 占两拍。纯和弦可直接写 C G Am F。和弦单独占一行、歌词在下一行时，歌词按和弦数均分。写 &gt;副歌 来分段。</p><p>唱词均分和弦时长，用 - 延音、_ 休止。例如 [C:1]我心-落[G:1]--花-。字后可填 ^60 指定实际 MIDI 音高，60 为中央 C。没有音高时不会合成示范旋律。</p><p>MusicXML 读取和弦标记和首个有歌词的声部，按四分音符对齐和弦，按十六分音符对齐唱词。导入不展开反复，右手使用练习编配。请核对弱起与转位。</p></details></div><div><div class="fields"><label>曲名<input id="songTitle" maxlength="65" placeholder="输入歌名"></label><label>速度 BPM<input type="number" min="30" max="130" id="songTempo"></label><label>变调夹品位<input type="number" min="0" max="12" id="songCapo"></label><label>拍号<select id="beats"><option value="4">4 / 4</option><option value="3">3 / 4</option><option value="2">2 / 4</option></select></label><label>右手练习型<select id="pattern"><option value="finger">分解和弦</option><option value="quarter">每拍下扫</option><option value="pop">下上扫弦</option></select></label></div><label class="uiLabel" for="notation">和弦与唱词 · 每行一句</label><textarea id="notation" spellcheck="false" placeholder="[C]星光落在[G]安静海面&#10;[Am]和你一起[F]走向明天"></textarea><div class="editorButtons" id="insertChords"></div><p id="chartCheck"></p><p class="warning" id="songError" role="alert"></p><div class="choices"><button class="primary" id="saveSong">保存并练习</button><button class="opt" id="onlyPages" hidden>只保存原谱</button></div></div></div>')
 $('box').classList.add('wideBox')
 $('songTitle').value=original?.title||'';$('songTempo').value=original?.bpm||60;$('songCapo').value=original?.capo??0
 $('beats').value=original?.beats||4;$('pattern').value=original?.style||'finger';$('notation').value=original?.text||''
 const showFiles=()=>{
  clearURLs(tempUrls);$('preview').replaceChildren()
  $('fileSummary').textContent=files.length?'原谱附件 · '+files.length+' 个':''
  $('onlyPages').hidden=$('removeFiles').hidden=!files.length;$('zoomFile').hidden=!files.length||/\.pdf$/i.test(files[0]?.name)
  for(let file of files){
   const u=URL.createObjectURL(file);tempUrls.push(u)
   if(/\.pdf$/i.test(file.name)){
    const o=document.createElement('object');o.type='application/pdf';o.data=u;$('preview').append(o)
   }else{const img=new Image();img.src=u;img.alt=file.name;$('preview').append(img)}
  }
 }
 const read=()=>({id:original?.id||Date.now().toString(36),title:safe($('songTitle').value),bpm:+$('songTempo').value,capo:+$('songCapo').value,beats:+$('beats').value,style:$('pattern').value,text:$('notation').value.trim(),files,xml})
 function check(){
  $('songError').textContent='';$('chartCheck').textContent=''
  if(!$('notation').value.trim())return
  try{const c=compileSong(read());$('chartCheck').textContent=c.lines.length+' 句 · '+c.bars.length+' 小节 · '+Object.keys(c.shapes).length+' 种指法'+(c.words.length?' · '+c.words.length+' 个唱词落点':'')}
  catch(e){$('songError').textContent=e.message}
 }
 $('notation').oninput=()=>{xml=false;check()};$('beats').onchange=check
 for(const chord of ['C','G','Am','F','Em','Dm','D','Am7','G7','-','_']){
  let a=document.createElement('button');a.textContent=chord
  a.onclick=()=>{const el=$('notation');el.setRangeText('_-'.includes(chord)?chord:'['+chord+']',el.selectionStart,el.selectionEnd,'end');el.focus();check()};$('insertChords').append(a)
 }
 $('pickFiles').onchange=async e=>{
  const list=[...e.target.files];if(!list.length)return
  $('songError').textContent=''
  const file=list[0],name=file.name.replace(/\.[^.]+$/,'')
  try{
   if(list.some(f=>f.size>30e6)||list.reduce((n,f)=>n+f.size,0)>70e6)throw Error('单个附件最多 30 MB，一次最多 70 MB。')
   if(list.every(f=>/\.(jpe?g|webp|png)$/i.test(f.name))){
    if(files.some(f=>/\.pdf$/i.test(f.name)))throw Error('请先移除 PDF，再添加图片。')
    files=files.concat(list);showFiles()
   }else if(list.length!==1)throw Error('多选仅适用于图片。')
   else if(/\.pdf$/i.test(file.name)){files=[file];showFiles()}
   else{
    if(file.size>5e6)throw Error('文本谱过大，请分段导入。')
    const text=await file.text()
    if(!e.target.isConnected)return
    xml=/\.(musicxml|xml)$/i.test(file.name)
    if(xml){
     const data=readXML(text)
     $('notation').value=data.text;$('beats').value=data.beats;if(data.title)$('songTitle').value=data.title
     if(data.bpm)$('songTempo').value=Math.max(30,Math.min(130,Math.round(data.bpm)))
     $('songCapo').value=0
    }else{
     for(let m of text.matchAll(/\{(title|t|capo|tempo|beats|style):\s*([^}]+)\}/gi)){
      const field={title:'songTitle',t:'songTitle',capo:'songCapo',tempo:'songTempo',beats:'beats',style:'pattern'}[m[1].toLowerCase()]
      $(field).value=m[2].trim()
     }
     $('notation').value=text.replace(/^\s*\{.*?\}\s*$/gm,'').trim()
    }
   }
   if(!$('songTitle').value)$('songTitle').value=name
   check()
  }catch(err){$('songError').textContent=err.message}finally{e.target.value=''}
 }
 $('removeFiles').onclick=()=>{files=[];showFiles()}
 $('zoomFile').onclick=()=>$('preview').classList.toggle('big')
 async function saveNew(only){
  try{
   const song=read()
   if(!song.title)throw Error('请填写曲名。')
   if(!$('songCapo').value||!Number.isInteger(song.capo)||song.capo<0||song.capo>12||!Number.isInteger(song.bpm)||song.bpm<30||song.bpm>130)throw Error('请输入 0 到 12 的变调夹品位及 30 到 130 的整数速度。')
   if(only){if(song.text)throw Error('已有练习内容，请点“保存并练习”。');if(!files.length)throw Error('请先选择图片或 PDF。')}
   else compileSong(song)
   $('saveSong').disabled=$('onlyPages').disabled=true
   await persist(song);book.set(song.id,song);$('box').close();activate(song)
  }catch(e){$('songError').textContent=e.message;$('saveSong').disabled=$('onlyPages').disabled=false}
 }
 $('saveSong').onclick=()=>saveNew(false);$('onlyPages').onclick=()=>saveNew(true);showFiles();check()
}
$('box').addEventListener('close',()=>{$('box').classList.remove('wideBox');clearURLs(tempUrls)})
