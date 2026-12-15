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
// FrameCut prototype: compare 30 light editing layouts on /?variant=01 … 30.
// P preview, A edit panel, T timeline, I properties, F frames, D clock,
// K action keypad, E selection boundaries, L clip list.
const families=['側欄剪輯','橫向工具','時間軸優先','分鏡導覽','多畫面','精簡工作區']
const layouts=[
  ['右側檢視器','預覽與工具並排，時間軸橫跨底部。','1fr 340px','PA/PI/TT','classic tabs'],
  ['左手控制台','左側集中時間碼與剪輯，影片資訊置於時間軸旁。','320px 1fr','DP/AP/IT','paper high stack'],
  ['固定工具塔','右欄由上至下放剪輯、常用按鍵與輸出資訊。','1fr 345px','PA/PK/TI','flat tall'],
  ['左右雙欄','左側查看規格與片段，右側調整時間範圍。','300px 1fr 300px','IPA/LPA/TTT','paper slim vertical'],
  ['工具沿左緣','直向分頁放左邊，右側串接預覽和時間軸。','360px 1fr','AP/IP/IT','rail tall compact'],
  ['底部剪輯桌','畫面置中，下方依序放剪輯工具與時間軸。','1fr 320px','PP/AI/TT','wide cinema'],
  ['上方指令列','上方選範圍，左下預覽，右下對照片段與規格。','1fr 343px','AA/PL/PI/TT','wide flat compact'],
  ['中央工具帶','上半部並排畫面與影片資訊，工具緊貼時間軸。','1fr 328px','PI/AA/TT','wide paper stats'],
  ['播放器底座','將剪輯操作放在時間軸下方，右側獨立顯示時間與規格。','1fr 324px','PD/PI/TT/AA','wide raised high'],
  ['直式頁面','沿著中央窄欄由預覽往下操作，資訊收在最下方。','1fr','P/T/A/I','wide book line compact'],
  ['頂部時間軸','先從頂部選定位置，再往下看畫面及右側工具。','1fr 336px','TT/PA/PI','flat tabs bigtrack'],
  ['左側精剪台','時間軸與範圍工具放左側，右側保留完整預覽。','435px 1fr','TP/AP/AI','paper miniTrack stack'],
  ['右側剪輯台','右上角看時間碼，下方整合軌道與剪輯按鍵。','1fr 470px','PD/PT/PA/IA','compact high flat miniTrack'],
  ['聲波工作區','加高音訊波形，讓時間軸與播放器同寬。','1fr 314px','PA/TA/TI','audio paper tabs'],
  ['雙層時間尺','畫面索引與時間軸分居上下，中央操作剪輯。','316px 1fr','FF/AP/IP/TT','compact ribbon flat'],
  ['左側膠卷','左側直排取樣畫面，點選縮圖即可跳轉。','166px 1fr 318px','FPA/FPI/FTT','paper film'],
  ['下方分鏡列','預覽下方橫排時間標記，工具固定在右邊。','1fr 340px','PA/FA/TI','ribbon compact tabs'],
  ['分鏡九宮格','九格取樣預覽搭配底部工具，快速定位場景。','1fr 406px','PF/PI/AA/TT','wide board flat compact'],
  ['分鏡與時間碼','左欄顯示播放時間與六個畫面，中央專注預覽。','305px 1fr 310px','DPA/FPA/TTI','paper six slim'],
  ['整頁故事板','左側六格大圖選鏡頭，右側小播放器即時檢查。','1fr 442px','FP/FI/TT/AA','wide largeBoard flat miniTrack'],
  ['起訖對照','在預覽兩側各放一張起點和終點參考圖。','230px 1fr 230px','XPY/AAA/TTT/III','wide wings line compact'],
  ['雙畫面側欄','右側上下堆疊起訖畫面，工具集中在左邊。','303px 1fr 247px','APX/APY/ITT','paper slim edge'],
  ['下方對照片','選取區間的起訖畫面放在播放器下方。','1fr 1fr 335px','PPA/XYA/TTI','smallEnds compact tabs'],
  ['三畫面監看','左側比對起訖，右側預覽，時間軸與資訊並排。','322px 1fr','XP/YP/IT/AA','wide flat edge'],
  ['區間檢視器','雙縮圖與區間編輯同在右欄，適合反覆修剪。','1fr 213px 213px','PXY/PAA/IAA/TTT','smallEnds compact paper'],
  ['懸浮播放器','播放鍵浮在畫面底部，左側快捷按鍵獨立成列。','94px 1fr 334px','KPA/KPI/TTT','float keyrail paper'],
  ['片段清單','左側依序列出已分割的片段，右側用大按鍵操作。','275px 1fr 319px','LPK/LPI/TTT/AAA','wide compact flat'],
  ['數字工作台','以大型時間碼為中心，時間軸置頂，右側並排剪輯與選段。','1fr 316px','TD/PA/PI','compact numbers tabs'],
  ['鍵盤剪輯室','上方一排快捷指令，預覽與時間軸合成一個工作區。','1fr 325px','KK/PA/TA/TI','keyrow compact flat'],
  ['專注模式','只保留畫面與時間軸，按右側工具鈕展開面板。','1fr 88px','PK/TK','focus float keyrail']
].map(([name,desc,cols,rows,style],i)=>({name,desc,cols,rows,style,id:pad(i+1),family:families[Math.floor(i/5)]}))
const q=s=>document.querySelector(s)
const main=q('main'), side=q('aside'), summary=q('.summary')
const node=(tag,cls,html,parent=main)=>{
  const e=document.createElement(tag)
  e.className=cls;e.innerHTML=html;parent.append(e)
  return e
}
const panels={P:$('preview'),A:side,I:summary,T:q('.timeline')}
main.append(summary)
const extra=(id,cls,html)=>panels[id]=node('section','module '+cls,html)
extra('F','framesPanel','<div class="row"><h2>畫面索引</h2><small>點選跳轉</small></div><div class="frameGrid"></div>')
extra('D','counter','<span>播放位置</span><b></b><div class="row"><button>− 0.1 秒</button><button>＋ 0.1 秒</button></div>')
q('.counter b').textContent=$('now').textContent
new MutationObserver(()=>q('.counter b').textContent=$('now').textContent).observe($('now'),{childList:true})
q('.counter .row').onclick=e=>{
  if(e.target.closest('button')){video.pause();seek(cursor+(e.target===q('.counter button')?-.1:.1))}
}
extra('L','clipList','<div class="row"><h2>片段清單</h2><small></small></div><div class="clipRows"></div>')
for(const key of ['X','Y']){
  const label=key==='X'?'起點':'終點'
  extra(key,'boundary','<div class="row"><h2>'+label+'</h2><small></small></div><button title="跳至'+label+'"><img alt="'+label+'附近的取樣畫面"></button>')
  panels[key].querySelector('button').onclick=()=>{video.pause();seek(key==='X'?start:end)}
}
extra('K','keypad','')
const commands=[['timeTab','剪輯'],['cropTab','裁切'],['split','分割'],['markIn','起點'],['markOut','終點'],['keep','保留'],['remove','刪除'],['all','重設']]
for(const [id,label] of commands){
  const btn=node('button','',$(id).querySelector('svg').outerHTML+'<span>'+label+'</span>',panels.K)
  btn.title=$(id).title||$(id).textContent.trim()
  btn.onclick=()=>{
    if(['timeTab','cropTab'].includes(id) && document.body.classList.contains('focus'))document.body.classList.add('opened')
    if(draft && !['timeTab','cropTab'].includes(id))return notify('請先套用或取消畫面裁切。')
    $(id).click()
  }
}
const closeTools=node('button','closeTools','收起工具 ↑',side)
closeTools.onclick=()=>document.body.classList.remove('opened')
let current,gridKey,lastFrames
function thumbnail(t){
  const source=locate(clamp(t,0,duration))[1]
  return thumbnails[clamp(Math.floor(source/sourceDuration*frameCount),0,thumbnails.length-1)]
}
function updateExtras(){
  if(!state||!current||!thumbnails.length)return
  const n=current.style.includes('board')?9:current.style.includes('ribbon')?8:6
  if(gridKey!==current.id || lastFrames!==state || q('.frameGrid').dataset.loaded!==String(thumbnails.length)){
    gridKey=current.id;lastFrames=state
    if(!panels.F.hidden){
      const grid=q('.frameGrid');grid.replaceChildren()
      for(let j=0;j<n;j++){
        const t=snap(duration*j/n)
        const b=node('button','', '<img alt=""><span>'+time(t,duration<10)+'</span>',grid)
        b.firstChild.src=thumbnail(t)
        b.onclick=()=>{video.pause();seek(t)}
      }
    }
    if(!panels.L.hidden){
      const rows=q('.clipRows');rows.replaceChildren()
      q('.clipList small').textContent=state.ranges.length+' 段'
      let from=0
      state.ranges.forEach(([a,b],i)=>{
        const t=from
        const button=node('button','', '<img alt=""><span>片段 '+pad(i+1)+'<small>'+time(b-a)+'</small></span>',rows)
        button.firstChild.src=thumbnail(t)
        button.onclick=()=>{video.pause();seek(t);selectClip(i)}
        from+=b-a
      })
    }
    q('.frameGrid').dataset.loaded=thumbnails.length
  }
  if(!panels.X.hidden){
    for(const [key,pos] of [['X',start],['Y',end]]){
      const el=panels[key]
      el.querySelector('small').textContent=time(pos)
      el.querySelector('img').src=thumbnail(key==='Y'?pos-.001:pos)
    }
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
    ${q('.brand').outerHTML}<span class="divider"></span><span>排版選擇</span>
    <button id="saved">${symbol('star')}收藏 <b>0</b></button>
    <button class="outline" id="compare">${symbol('compare')}比較收藏</button>
  </div></div>
  <div class="wrap collection">
    <div class="intro"><div><h1>剪輯工作區</h1><p>點選版型即可試剪。按星號收藏兩款以上，就能並排比較。收藏與剪輯會保留到重新整理為止。</p></div>
    <div class="density"><button id="smallCards" title="縮圖瀏覽">${symbol('grid')}</button><button id="largeCards" title="放大瀏覽">${symbol('compare')}</button></div></div>
    <div id="filters"></div><div id="cards"></div>
    <div id="empty" hidden>還沒有收藏。按版型旁的星號即可加入。<button class="outline">瀏覽全部</button></div>
  </div>`,document.body)
const switcher=node('div','switcher',`
  <button title="返回版型總覽" id="overview">${symbol('grid')}<span>總覽</span></button>
  <span class="divider"></span><button id="prevLayout" title="上一款 (←)">${symbol('prev')}</button>
  <select aria-label="選擇版型" id="layoutName"></select>
  <button id="nextLayout" title="下一款 (→)">${symbol('next')}</button>
  <span class="divider"></span><button id="starLayout" title="收藏版型">${symbol('star')}</button>`,document.body)
const saved=new Set()
let family='全部',large=false,comparing=false,scrollTop=0
function favorite(id){
  saved.has(id)?saved.delete(id):saved.add(id)
  if(saved.size<2)comparing=false
  syncStars()
  if(!gallery.hidden && family==='收藏')renderCards()
}
function syncStars(){
  $('saved').querySelector('b').textContent=saved.size
  $('compare').disabled=saved.size<2
  $('compare').title=saved.size<2?'請先收藏至少兩款':'並排比較收藏的版型'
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
  const b=node('button','',label+'<small>'+(label==='全部'?30:5)+'</small>',$('filters'))
  b.dataset.family=label
  b.onclick=()=>filter(label)
}
function density(big){large=big;comparing=false;renderCards()}
$('largeCards').onclick=()=>density(true)
$('smallCards').onclick=()=>density(false)
function renderCards(){
  $('cards').replaceChildren()
  const list=layouts.filter(v=>family==='全部'||family===v.family||family==='收藏'&&saved.has(v.id))
  $('empty').hidden=!!list.length
  $('cards').classList.toggle('large',large||comparing)
  $('largeCards').setAttribute('aria-pressed',large||comparing)
  $('smallCards').setAttribute('aria-pressed',!large&&!comparing)
  $('saved').setAttribute('aria-pressed',family==='收藏')
  $('compare').setAttribute('aria-pressed',comparing)
  $('compare').innerHTML=symbol('compare')+(comparing?'結束比較':'比較收藏')
  q('.intro h1').textContent=comparing?'並排比較':family==='收藏'?'收藏的版型':'剪輯工作區'
  q('.intro p').textContent=comparing?'收藏編號 '+list.map(v=>v.id).join('、')+'。點選任一款可進入試用。':'點選版型即可試剪。按星號收藏兩款以上，就能並排比較。收藏與剪輯會保留到重新整理為止。'
  for(const b of $('filters').children)b.setAttribute('aria-pressed',b.dataset.family===family)
  for(const v of list){
    const card=node('article','layoutCard',`
      <a href="?variant=${v.id}">
        <div class="shot"><img loading="lazy" src="/thumbs/${v.id}.jpg" alt="${v.name}版型預覽"><span>試用排版 ${symbol('open')}</span></div>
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
function openGallery(){
  video.pause()
  switcher.hidden=true
  document.body.classList.add('browsing')
  gallery.hidden=false
  document.body.classList.remove('opened')
  renderCards()
  gallery.scrollTop=scrollTop
  history.replaceState(null,'','/')
  document.title='FrameCut · 30 款淺色排版'
}
function choose(v){
  if(!gallery.hidden)scrollTop=gallery.scrollTop
  gallery.hidden=true;switcher.hidden=false
  current=v
  document.body.className='layout l'+v.id+' '+v.style
  main.style.setProperty('--cols',v.cols)
  main.style.setProperty('--areas',v.rows.split('/').map(row=>'"'+[...row].join(' ')+'"').join(' '))
  const focus=v.style.includes('focus')
  if(focus && draft)document.body.classList.add('opened')
  if(focus)side.append(summary)
  else if(summary.parentElement!==main)main.append(summary)
  for(const [key,el] of Object.entries(panels)){
    el.hidden=!v.rows.includes(key) && !['A','I'].includes(key)
    el.style.setProperty('--area',key)
  }
  $('layoutName').value=v.id
  $('layoutName').title=v.desc
  $('starLayout').dataset.star=v.id
  syncStars()
  history.replaceState(null,'','?variant='+v.id)
  document.title='FrameCut · '+v.id+' '+v.name
  window.scrollTo(0,0)
  updateExtras()
  requestAnimationFrame(()=>{if(state){layout();draw();showCursor(true)}})
}
for(const v of layouts)$('layoutName').add(new Option(v.id+'　'+v.name,v.id))
function cycle(delta){choose(layouts[(Number(current.id)-1+delta+layouts.length)%layouts.length])}
$('overview').onclick=openGallery
$('layoutName').onchange=e=>{choose(layouts[+e.target.value-1]);e.target.blur()}
$('prevLayout').onclick=()=>cycle(-1)
$('nextLayout').onclick=()=>cycle(1)
$('starLayout').onclick=()=>favorite(current.id)
window.addEventListener('keydown',e=>{
  if(!gallery.hidden){
    if(e.key==='Escape'&&current)choose(current)
    e.stopImmediatePropagation()
    return
  }
  if(e.target.matches('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]')||document.fullscreenElement)return
  if(['ArrowRight','ArrowLeft'].includes(e.key) && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey){
    e.preventDefault();e.stopImmediatePropagation()
    cycle(e.key==='ArrowRight'?1:-1)
  }else if(e.key==='Escape'&&!draft){
    e.stopImmediatePropagation()
    if(document.body.classList.contains('opened'))document.body.classList.remove('opened')
    else openGallery()
  }
},true)
q('#help dl').insertAdjacentHTML('afterbegin','<dt>切換排版</dt><dd>← / →</dd>')
q('#help dl').querySelectorAll('dd')[2].textContent='Shift + ← / →'
q('#help dl').querySelectorAll('dd')[6].textContent='按「重設」'
const requested=layouts[Number(new URLSearchParams(location.search).get('variant'))-1]
if(requested)choose(requested)
else openGallery()
