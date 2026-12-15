// Keep the original inspector and toolbar for the layout comparisons.
const editorRoot=document.querySelector('main.editor')
if(editorRoot){
  editorRoot.classList.remove('editor')
  const actions=editorRoot.querySelector('.clipActions')
  for(const [id,label] of [['keep','保留選取片段'],['remove','刪除選取片段']]){
    const button=$(id)
    button.lastChild.textContent=label
    $('timePanel').append(button)
  }
  $('keep').className='tint'
  actions.replaceWith($('split'))
  editorRoot.querySelector('.sourceMeta').outerHTML='<span class="hint">點擊縮圖選取片段，拖曳可自訂範圍</span>'
  editorRoot.querySelector('.outputMeta').remove()
  editorRoot.querySelector('aside').insertAdjacentHTML('beforeend',`<section class="summary" aria-label="影片資訊">
      <table aria-label="原始影片與輸出影片比較">
        <thead>
          <tr><th scope="col">影片資訊</th><th scope="col">格式</th><th scope="col">寬 × 高 (px)</th><th scope="col">片長</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">原始影片</th><td id="sourceFormat">—</td><td id="sourceSize">—</td><td id="sourceTime">—</td></tr>
          <tr><th scope="row">輸出影片</th><td id="outputFormat">MP4</td><td id="info">—</td><td id="outputTime">—</td></tr>
        </tbody>
      </table>
      <div class="row sourceDetails"><span data-icon="film">原始檔案</span><span id="sourceDetails">—</span></div>
    </section>`)
  icon(editorRoot.querySelector('.sourceDetails span'),'film')
}
// FrameCut prototype 2: 30 light styles on /?variant=01 … 30, one stylesheet each in /v/NN.css.
// Optional modules: F frame index, D large clock, K action keys, L clip list, X/Y selection start/end frames.
const families=['柔和圓角','紙本印刷','專業工具','色塊幾何','懷舊介面','極簡留白']
const variants=[
  ['薄荷圓角','淺薄荷底色，按鈕和分頁都做成圓頭膠囊形，標題列浮在頁面上方。',''],
  ['糖果按鍵','每個剪輯動作一種顏色的大按鍵，排在預覽右側，按下去有立體感。','K'],
  ['薰衣草黏土','淡紫色大圓角區塊，預覽占左側三分之二，右側疊三塊工具。','D'],
  ['晨光毛玻璃','粉橘到淡藍的漸層背景，工具面板半透明，疊在預覽右下角。',''],
  ['霧面浮雕','灰藍色單色介面，按鈕凸起、輸入框凹下，所有內容集中在中央一欄。',''],
  ['綠格稿紙','綠色格線稿紙底，明體標題，藍黑墨水色字，工具放左側像填表。',''],
  ['朱紅印章','標楷體標題，主要按鈕是方形紅色印章，側欄標題直排。',''],
  ['雜誌跨頁','檔名當成大標題橫跨頁首，預覽與工具不對稱分欄，影片資訊寫成圖說。',''],
  ['雙色孔版','螢光粉紅加藍色兩種油墨，網點底紋，色塊故意錯位疊印。','XY'],
  ['藍色方格紙','整頁淺藍方格，面板只用細線框出來，數字用工程字體。',''],
  ['調色工作站','小字密排的三欄工作區，右欄放畫面索引，時間軸加高，播放頭為琥珀色。','F',8],
  ['時間軸在上','加高的時間軸和波形放在上半部，預覽、工具、資訊並排在下面。',''],
  ['廣播監看','預覽疊上安全框參考線，頂端大型時間碼，左右兩欄窄面板。','D'],
  ['試算表','所有區塊用格線分隔成儲存格，片段清單是表格，剪輯與裁切做成底部的工作表分頁。','L'],
  ['點陣畫布','點狀格線畫布上浮著幾張卡片，像設計軟體的工作區。','F',6],
  ['包浩斯','紅黃藍三原色配黑線，播放鍵是紅色圓形，標題列改成左側黃色直條。',''],
  ['瑞士網格','白底黑字加一道紅色，大字檔名，嚴格對齊的網格，全部靠左。',''],
  ['粉彩粗框','粗黑框線、實心位移陰影，每個區塊填不同的粉彩色。',''],
  ['海岸取色','配色取自範例影片的海水、浪花和沙灘，各區塊頂端有一條色帶。','F',6],
  ['路線圖','時間軸畫成捷運路線，分割點是車站圓點，片段清單是站名列表。','L'],
  ['經典視窗','灰色立體按鈕和藍色標題列，各區塊像重疊的舊式視窗。','K'],
  ['終端機','全部用等寬字，按鈕寫成方括號指令，片段清單像指令紀錄。','L'],
  ['錄影帶','彩虹斜紋頁首，預覽框像電視機外殼，影片資訊寫在手寫標籤上。',''],
  ['膠卷印樣','時間軸加上底片齒孔，左側是十二格印樣，標題用粗襯線字。','F',12],
  ['拍立得','預覽放在拍立得相框裡，播放控制放在相框下緣，畫面索引像貼在牆上的照片。','F',6],
  ['巨型時間碼','播放位置用超大數字橫跨頂端，其他元件縮小退到下方。','D'],
  ['單色鋼筆','只用一種深藍墨色，沒有填色只有線條，置中單欄。',''],
  ['劇場模式','預覽占大半個畫面，常用按鍵和時間軸收在底部一條工具列。','K'],
  ['手機直式','桌機上也顯示成置中的手機版面，分組卡片和底部分頁列。',''],
  ['便當格','大小不一的淡彩方塊拼成一整面，數字資訊做成大字卡片。','DF',4]
].map(([name,desc,modules,frames],i)=>({name,desc,modules,frames:frames||6,id:pad(i+1),family:families[Math.floor(i/5)]}))

const q=s=>document.querySelector(s)
const main=q('main'), summary=q('.summary')
const node=(tag,cls,html,parent=main)=>{
  const e=document.createElement(tag)
  e.className=cls;e.innerHTML=html;parent.append(e)
  return e
}
// Lift the info table out of the side panel so each style can place it on its own.
main.append(summary)
const modules={}
const module=(key,id,html)=>{modules[key]=node('section','module',html);modules[key].id=id}
module('F','frameIndex','<div class="row"><h2>畫面索引</h2><small>點選跳轉</small></div><div class="frameGrid"></div>')
module('D','counter','<span>播放位置</span><b></b><div class="row"><button data-step="-.1">− 0.1 秒</button><button data-step=".1">＋ 0.1 秒</button></div>')
const clock=q('#counter b')
clock.textContent=$('now').textContent
new MutationObserver(()=>clock.textContent=$('now').textContent).observe($('now'),{childList:true})
q('#counter .row').onclick=e=>{
  const b=e.target.closest('button')
  if(b&&state){video.pause();seek(cursor+Number(b.dataset.step))}
}
module('L','clipList','<div class="row"><h2>片段清單</h2><small></small></div><div class="clipRows"></div>')
for(const key of ['X','Y']){
  const label=key==='X'?'起點':'終點'
  module(key,key==='X'?'startFrame':'endFrame','<div class="row"><h2>'+label+'</h2><small></small></div><button title="跳至'+label+'"><img alt="'+label+'附近的取樣畫面"></button>')
  modules[key].querySelector('button').onclick=()=>{if(state){video.pause();seek(key==='X'?start:end)}}
}
module('K','keypad','')
const commands=[['timeTab','剪輯'],['cropTab','裁切'],['split','分割'],['markIn','起點'],['markOut','終點'],['keep','保留'],['remove','刪除'],['all','重設']]
for(const [id,label] of commands){
  const b=node('button','',$(id).querySelector('svg').outerHTML+'<span>'+label+'</span>',modules.K)
  b.dataset.command=id
  b.title=$(id).title||$(id).textContent.trim()
  b.onclick=()=>{
    if(draft && !['timeTab','cropTab'].includes(id))return notify('請先套用或取消畫面裁切。')
    $(id).click()
  }
}
modules.K.setAttribute('aria-label','常用按鍵')

let current,gridKey,lastState
function thumbnail(t){
  const source=locate(clamp(t,0,duration))[1]
  return thumbnails[clamp(Math.floor(source/sourceDuration*frameCount),0,thumbnails.length-1)]
}
function updateExtras(){
  if(!state||!current||!thumbnails.length)return
  const grid=q('.frameGrid')
  if(gridKey!==current.id || lastState!==state || grid.dataset.loaded!==String(thumbnails.length)){
    gridKey=current.id;lastState=state
    if(current.modules.includes('F')){
      grid.replaceChildren()
      for(let j=0;j<current.frames;j++){
        const t=snap(duration*j/current.frames)
        const b=node('button','','<img alt=""><span>'+time(t,duration<10)+'</span>',grid)
        b.title='跳至 '+time(t)
        b.firstChild.src=thumbnail(t)
        b.onclick=()=>{video.pause();seek(t)}
      }
    }
    if(current.modules.includes('L')){
      const rows=q('.clipRows');rows.replaceChildren()
      q('#clipList small').textContent=state.ranges.length+' 段'
      let from=0
      state.ranges.forEach(([a,b],i)=>{
        const t=from
        const row=node('button','','<img alt=""><span>片段 '+pad(i+1)+'<small>'+time(t)+' 起 · '+time(b-a)+'</small></span>',rows)
        row.firstChild.src=thumbnail(t)
        row.onclick=()=>{video.pause();seek(t);selectClip(i)}
        from+=b-a
      })
    }
    grid.dataset.loaded=thumbnails.length
  }
  for(const [key,pos] of [['X',start],['Y',end]]){
    if(!current.modules.includes(key))continue
    modules[key].querySelector('small').textContent=time(pos)
    modules[key].querySelector('img').src=thumbnail(key==='Y'?pos-.001:pos)
  }
}
new MutationObserver(updateExtras).observe($('frames'),{childList:true})
new MutationObserver(updateExtras).observe($('length'),{childList:true})

const paths={
  star:'M12 3 15 9 22 10 17 15 18 22 12 18.5 6 22 7 15 2 10 9 9Z',
  prev:'M15 5 8 12 15 19',next:'M9 5 16 12 9 19',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  compare:'M3 4h7v16H3zM14 4h7v16h-7z',
  open:'M5 19 19 5M7 5h12v12'
}
const symbol=k=>'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
const gallery=node('div','gallery',`
  <div class="galleryHead"><div class="wrap">
    ${q('.brand').outerHTML}<span class="divider"></span><span>風格選擇 · 第二輪</span>
    <button id="saved">${symbol('star')}收藏 <b>0</b></button>
    <button class="outline" id="compare">${symbol('compare')}比較收藏</button>
  </div></div>
  <div class="wrap collection">
    <div class="intro"><div><h1>30 款淺色風格</h1><p></p></div>
    <div class="density"><button id="smallCards" title="縮圖瀏覽">${symbol('grid')}</button><button id="largeCards" title="放大瀏覽">${symbol('compare')}</button></div></div>
    <div id="filters"></div><div id="cards"></div>
    <div id="empty" hidden>還沒有收藏。按風格旁的星號即可加入。<button class="outline">瀏覽全部</button></div>
  </div>`,document.body)
const switcher=node('div','',`
  <button title="返回風格總覽" id="overview">${symbol('grid')}<span>總覽</span></button>
  <span class="sep"></span><button id="prevStyle" title="上一款 (←)">${symbol('prev')}</button>
  <select aria-label="選擇風格" id="styleName"></select>
  <button id="nextStyle" title="下一款 (→)">${symbol('next')}</button>
  <span class="sep"></span><button id="starStyle" title="收藏">${symbol('star')}</button>`,document.body)
switcher.id='pswitch'
const intro='點選任一款即可試剪。按星號收藏兩款以上，就能並排比較。收藏與剪輯會保留到重新整理為止。'
const saved=new Set()
let family='全部',large=false,comparing=false,scrollTop=0,lastChosen
function favorite(id){
  saved.has(id)?saved.delete(id):saved.add(id)
  if(saved.size<2)comparing=false
  syncStars()
  if(!gallery.hidden && family==='收藏')renderCards()
}
function syncStars(){
  $('saved').querySelector('b').textContent=saved.size
  $('compare').disabled=saved.size<2
  $('compare').title=saved.size<2?'請先收藏至少兩款':'並排比較收藏的風格'
  document.querySelectorAll('[data-star]').forEach(el=>{
    const on=saved.has(el.dataset.star)
    el.setAttribute('aria-pressed',on)
    el.title=(on?'取消收藏 ':'收藏 ')+el.dataset.star
  })
}
function filter(next,compare=false){
  family=next;comparing=compare;gallery.scrollTop=0
  renderCards()
}
$('saved').onclick=()=>filter(family==='收藏'?'全部':'收藏')
$('compare').onclick=()=>filter(comparing?'全部':'收藏',!comparing)
q('#empty button').onclick=()=>filter('全部')
for(const label of ['全部',...families]){
  const b=node('button','',label+'<small>'+(label==='全部'?variants.length:5)+'</small>',$('filters'))
  b.dataset.family=label
  b.onclick=()=>filter(label)
}
function density(big){large=big;comparing=false;renderCards()}
$('largeCards').onclick=()=>density(true)
$('smallCards').onclick=()=>density(false)
function renderCards(){
  $('cards').replaceChildren()
  const list=variants.filter(v=>family==='全部'||family===v.family||family==='收藏'&&saved.has(v.id))
  $('empty').hidden=!!list.length
  $('cards').classList.toggle('large',large||comparing)
  $('largeCards').setAttribute('aria-pressed',large||comparing)
  $('smallCards').setAttribute('aria-pressed',!large&&!comparing)
  $('saved').setAttribute('aria-pressed',family==='收藏')
  $('compare').setAttribute('aria-pressed',comparing)
  $('compare').innerHTML=symbol('compare')+(comparing?'結束比較':'比較收藏')
  q('.intro h1').textContent=comparing?'並排比較':family==='收藏'?'收藏的風格':'30 款淺色風格'
  q('.intro p').textContent=comparing?'收藏編號 '+list.map(v=>v.id).join('、')+'。點選任一款可進入試用。':intro
  for(const b of $('filters').children)b.setAttribute('aria-pressed',b.dataset.family===family)
  for(const v of list){
    const card=node('article','styleCard',`
      <a href="?variant=${v.id}">
        <div class="shot"><img loading="lazy" src="/thumbs/${v.id}.jpg" alt="${v.name}預覽截圖"><span>試用 ${symbol('open')}</span></div>
        <h2><small>${v.id}</small>${v.name}</h2><p>${v.desc}</p>
      </a>
      <button data-star="${v.id}">${symbol('star')}</button>`,$('cards'))
    card.querySelector('a').onclick=e=>{
      if(e.ctrlKey||e.metaKey)return
      e.preventDefault();choose(v)
    }
    card.querySelector('button').onclick=()=>favorite(v.id)
  }
  syncStars()
}
// Swap stylesheets only after the next one loads, so the page never shows unstyled.
let sheet=$('variantCss')
function useSheet(id){
  if(!id){sheet.disabled=true;return}
  const next=document.createElement('link')
  next.rel='stylesheet';next.href='/v/'+id+'.css'
  next.onload=next.onerror=()=>{
    if(current?.id!==id){next.remove();return}
    sheet.remove();sheet=next
    document.body.classList.remove('swapping')
    document.fonts.ready.then(()=>{if(state&&current?.id===id){layout();draw();showCursor(true)}})
    if(state){layout();draw();showCursor(true)}
    updateExtras()
  }
  document.body.classList.add('swapping')
  sheet.after(next)
}
function openGallery(){
  video.pause()
  switcher.hidden=true
  document.body.className='browsing'
  gallery.hidden=false
  useSheet()
  if(current)lastChosen=current
  current=null
  renderCards()
  gallery.scrollTop=scrollTop
  history.replaceState(null,'','/')
  document.title='FrameCut · 30 款淺色風格'
}
function choose(v){
  if(!gallery.hidden)scrollTop=gallery.scrollTop
  gallery.hidden=true;switcher.hidden=false
  current=v
  document.body.className='variant v'+v.id
  for(const [key,el] of Object.entries(modules))el.hidden=!v.modules.includes(key)
  gridKey=null
  useSheet(v.id)
  $('styleName').value=v.id
  $('styleName').title=v.desc
  $('starStyle').dataset.star=v.id
  syncStars()
  history.replaceState(null,'','?variant='+v.id)
  document.title='FrameCut · '+v.id+' '+v.name
  window.scrollTo(0,0)
}
for(const v of variants)$('styleName').add(new Option(v.id+'　'+v.name,v.id))
function cycle(delta){choose(variants[(Number(current.id)-1+delta+variants.length)%variants.length])}
$('overview').onclick=openGallery
$('styleName').onchange=e=>{choose(variants[+e.target.value-1]);e.target.blur()}
$('prevStyle').onclick=()=>cycle(-1)
$('nextStyle').onclick=()=>cycle(1)
$('starStyle').onclick=()=>favorite(current.id)
window.addEventListener('keydown',e=>{
  if(!gallery.hidden){
    if(e.key==='Escape'&&lastChosen)choose(lastChosen)
    e.stopImmediatePropagation()
    return
  }
  if(e.target.matches('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]')||document.fullscreenElement)return
  if(['ArrowRight','ArrowLeft'].includes(e.key) && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey){
    e.preventDefault();e.stopImmediatePropagation()
    cycle(e.key==='ArrowRight'?1:-1)
  }else if(e.key==='Escape'&&!draft){
    e.stopImmediatePropagation()
    openGallery()
  }
},true)
q('#help dl').insertAdjacentHTML('afterbegin','<dt>切換風格</dt><dd>← / →</dd>')
q('#help dl').querySelectorAll('dd')[2].textContent='Shift + ← / →'
q('#help dl').querySelectorAll('dd')[6].textContent='按「重設」'
const requested=variants[Number(new URLSearchParams(location.search).get('variant'))-1]
if(requested)choose(requested)
else openGallery()
