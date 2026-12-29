const $ = id => document.getElementById(id)
const workspace=document.querySelector('main')
workspace.inert=true
const {tracks,finish,lengthOf,clipAt,nextJump,cut,splitAt,muteRange,moveClip,renderClips} =
  await import('./timeline.js').catch(error=>{
    $('loading').textContent='時間軸載入失敗。請先執行 close.cmd，再執行 start.cmd 重新啟動 FrameCut。'
    $('upload').disabled=true
    throw error
  })
const video = $('video'), track = $('track'), scrollArea = $('scroll')
const icons = {
  link:'M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2',
  move:'M2 12h20M7 7l-5 5 5 5M17 7l5 5-5 5',
  undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
  redo:'M15 5l6 6-6 6m6-6H10a6 6 0 0 0-6 6v2',
  upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  download:'M12 3v13m-5-5 5 5 5-5M4 15v5h16v-5',
  play:'M7 4 20 12 7 20Z', pause:'M6 5h4v14H6zM15 5h4v14h-4z',
  back:'M4 4v6h6M4 10a8.5 8.5 0 1 1 .9 7',
  next:'M20 4v6h-6m6 0a8.5 8.5 0 1 0-.9 7',
  sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  muted:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  full:'M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5',
  cut:'M9 6a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M9 18a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M8 8l13 13M8 16 21 3',
  crop:'M6 2v16h16M2 6h16v16',
  reset:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
  left:'M9 4H5v16h4m11-8H9m4-4-4 4 4 4',
  right:'M15 4h4v16h-4M4 12h11m-4-4 4 4-4 4',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  trim:'M8 4H4v16h4M16 4h4v16h-4M9 9v6m6-6v6',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  check:'M4 12l5 5L20 6', close:'M6 6l12 12M6 18 18 6',
  film:'M2 4h20v16H2ZM6 4v16M18 4v16M2 9h4m12 0h4M2 15h4m12 0h4',
  timeline:'M3 4h18M3 9h7v5H3zM14 9h7v5h-7zM3 19h18',
  less:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5M7 10.5h7',
  more:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5M7 10.5h7M10.5 7v7',
  fit:'M3 5v14M21 5v14M6 12h12M9 9l-3 3 3 3m6-6 3 3-3 3',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  keyboard:'M1 5h22v14H1ZM5 9h.1M9 9h.1m4 0h.1m4 0h.1M5 12h.1M9 12h.1m4 0h.1m4 0h.1M8 15h8'
}
function icon(el, name, title) {
  el.querySelector('svg')?.remove()
  const skip = ['back','next'].includes(name)
  el.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${['play','pause'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/>${skip?'<text x="12" y="16" text-anchor="middle" stroke="none" fill="currentColor" font-size="10" font-weight="600">5</text>':''}</svg>`)
  if (title) el.title = title
  if (el.title) el.setAttribute('aria-label',el.title)
}
document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon))

const clamp = (x,min,max) => Math.max(min,Math.min(x,max))
const percent = x => (x*100)+'%'
const pad = n => String(n).padStart(2,'0')
function time(t, precise=true) {
  const cs = Math.round(t*100)
  const h = Math.floor(cs/360000)
  return (h ? pad(h)+':' : '') + pad(Math.floor(cs/6000)%60)+':'+pad(Math.floor(cs/100)%60)+(precise?'.'+pad(cs%100):'')
}
let toastTimer
function notify(msg) {
  clearTimeout(toastTimer)
  $('toast').textContent = msg
  $('toast').hidden = false
  toastTimer = setTimeout(()=>$('toast').hidden=true,3500)
}
const whole = [0,0,1,1]
let frameCount=48
let file, url, state, cursor=0, start=0, end=0, duration=0
let undo=[], redo=[], thumbnails=[], peaks, sourceDuration, sourceRatio, hasAudio
let draft, ratio=0, loading=false, generation=0, controller
let mode='both'
const selectedTracks=()=>mode==='both'?tracks:[mode]
function selectedClip() {
  if(mode==='both')return
  return state[mode].find(c=>Math.abs(c.at-start)<1e-6 && Math.abs(finish(c)-end)<1e-6)
}
function select(a,b) {
  start=a; end=b
  $('start').value=time(a)
  $('end').value=time(b)
  $('length').textContent=time(b-a)
  track.style.setProperty('--start',percent(a/duration))
  track.style.setProperty('--length',percent((b-a)/duration))
  track.classList.toggle('movable',!!selectedClip() && !draft)
  const selectedAudio=state.audio.filter(c=>c.at<b-1e-7 && finish(c)>a+1e-7)
  const unmute=selectedAudio.length && selectedAudio.every(c=>c.muted)
  const button=$('silence')
  button.disabled=!!draft || !selectedAudio.length
  button.textContent=unmute?'取消靜音':'靜音'
  icon(button,unmute?'sound':'muted','將選取範圍的音軌'+button.textContent)
}
function setMode(next) {
  mode=next
  for(const k of ['both',...tracks]) $(k+'Label').setAttribute('aria-pressed',k===mode)
  for(const k of tracks) $(k+'Lane').querySelector('.selection').hidden=!selectedTracks().includes(k)
  const linked=mode==='both'
  $('selectionTitle').textContent=linked?'連動剪輯':mode==='audio'?'剪輯音軌':'剪輯影像'
  $('editHint').textContent=!hasAudio?'這支影片沒有音軌。':linked?
    '點左側的「影像」或「音軌」可單獨剪輯。靜音只影響選取範圍。':
    '點選片段，拖曳中央雙箭頭移動。單軌刪除會留下空位，另一軌保持不動。'
  const counts=selectedTracks().map(k=>state[k].length)
  $('clipCount').hidden=counts.every(n=>n<=1)
  $('clipCount').textContent=linked && counts[0]!==counts[1]?'影像 '+counts[0]+' · 音軌 '+counts[1]:counts[0]+' 段'
  select(start,end)
}
for(const k of ['both',...tracks]) $(k+'Label').onclick=()=>setMode(k)
function showCursor(follow=false) {
  $('head').style.left=percent(cursor/duration)
  $('now').textContent=time(cursor)
  if (follow) {
    const x=track.offsetWidth*cursor/duration
    if (x<scrollArea.scrollLeft || x>scrollArea.scrollLeft+scrollArea.clientWidth-30)
      scrollArea.scrollLeft=x-scrollArea.clientWidth*.2
  }
}

// Independent media clocks allow either track to play across gaps in the other.
// Each track has two players. The second one waits at the next jump, so a cut needs no seek.
const videoSpare=$('videoSpare'), sound=new Audio(), soundSpare=new Audio()
const allPlayers=[video,videoSpare,sound,soundSpare]
const players={video:[video,videoSpare],audio:[sound,soundSpare]}, waiting={}
video.muted=videoSpare.muted=true
let playing=false, frame, lastTick
function syncMedia(force=false) {
  const t=cursor===duration?duration-.001:cursor
  for(const k of tracks){
    const c=clipAt(state[k],t)
    if(c && c===waiting[k]){
      players[k].reverse()
      waiting[k]=null
    }
    const [el,spare]=players[k]
    spare.pause()
    if(k==='video'){
      el.style.visibility=c?'visible':'hidden'
      spare.style.visibility='hidden'
    }
    const next=nextJump(state[k],t)
    if(next!==waiting[k]){
      waiting[k]=next
      if(next)spare.currentTime=next.from
    }
    if(!c || c.muted){el.pause();continue}
    const source=c.from+(t-c.at)
    // The sound falls behind while it seeks. A tight limit would make it seek forever.
    const limit=k==='audio'?.25:.08
    if(force || (!el.seeking && Math.abs(el.currentTime-source)>limit))el.currentTime=source
    if(playing && el.paused && !el.ended) {
      el.play().catch(err=>{
        if(playing && err.name!=='AbortError'){pause();notify('無法播放，請確認影片格式。')}
      })
    }
  }
}
function seek(t, follow=true) {
  cursor=clamp(t,0,duration)
  syncMedia(true)
  showCursor(follow)
}
function pause() {
  playing=false
  cancelAnimationFrame(frame)
  for(const el of allPlayers)el.pause()
  icon($('play'),'play','播放 (空白鍵)')
}
function loop() {
  if(!playing)return
  const now=performance.now()
  // Follow decoded frames instead of repeatedly seeking during a slow decode.
  // The wall clock takes over when the playhead is in a gap on both tracks.
  const picture=clipAt(state.video,cursor), audio=clipAt(state.audio,cursor)
  const clip=picture || (audio?.muted?null:audio)
  const clock=players[picture?'video':'audio'][0]
  if(clip && !clock.ended){
    if(!clock.seeking)cursor=clamp(clip.at+(clock.currentTime-clip.from),cursor,duration)
  }else cursor=Math.min(duration,cursor+(now-lastTick)*video.playbackRate/1000)
  lastTick=now
  if(cursor>=duration){pause();seek(duration);return}
  syncMedia()
  showCursor(true)
  frame=requestAnimationFrame(loop)
}
function toggle() {
  if (!state || loading) return
  if (playing) return pause()
  if (cursor>=duration-.001) seek(0)
  playing=true
  icon($('play'),'pause','暫停 (空白鍵)')
  lastTick=performance.now()
  syncMedia()
  frame=requestAnimationFrame(loop)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden && playing)pause()})
$('play').onclick=video.onclick=videoSpare.onclick=toggle
$('back').onclick=()=>seek(cursor-5)
$('next').onclick=()=>seek(cursor+5)
function setSpeed() {
  for(const el of allPlayers)el.playbackRate=parseFloat($('speed').value)
}
$('speed').onchange=setSpeed
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('preview').requestFullscreen()
function fill(el) {
  el.style.setProperty('--fill',percent((el.value-el.min)/(el.max-el.min || 100)))
}
sound.volume=.8
function volume() {
  soundSpare.muted=sound.muted
  soundSpare.volume=sound.volume
  const silent=sound.muted||!sound.volume
  icon($('mute'),silent?'muted':'sound',silent?'取消預覽靜音':'預覽靜音')
  $('volume').value=silent?0:sound.volume*100
  fill($('volume'))
}
$('volume').oninput=e=>{sound.muted=false;sound.volume=e.target.value/100;volume()}
$('mute').onclick=()=>{sound.muted=!sound.muted;if(!sound.volume){sound.volume=.8;sound.muted=false}volume()}
volume()

function restore(snapshot,position=0) {
  pause()
  state=snapshot
  duration=lengthOf(state)
  $('total').textContent=time(duration)
  $('undo').disabled=!undo.length
  $('redo').disabled=!redo.length
  $('outputTime').textContent=time(duration)
  start=0;end=duration
  setCropMode(false)
  setMode(mode)
  draw()
  seek(position)
}
function commit(next,position) {
  if(!lengthOf(next))return notify('請至少保留一段影像或聲音。')
  for(const k of tracks){
    if(next[k].length>500)return notify('每軌最多可保留 500 段。')
    if(next[k].some(c=>c.to-c.from<.09999))return notify('每個片段至少需要 0.1 秒，請調整選取範圍。')
  }
  undo.push(state)
  redo=[]
  restore(next,position)
  return true
}
$('undo').onclick=()=>{if(undo.length){redo.push(state);restore(undo.pop())}}
$('redo').onclick=()=>{if(redo.length){undo.push(state);restore(redo.pop())}}
function selectClip(k,t) {
  const clip=clipAt(state[k],t===duration?t-.001:t)
  if(!clip)return
  let a=clip.at,b=finish(clip)
  if(mode==='both'){
    // A linked selection stops at cuts on either track.
    for(const other of state[k==='audio'?'video':'audio']){
      for(const edge of [other.at,finish(other)]){
        if(edge<=t+1e-7 && edge<duration-1e-7)a=Math.max(a,edge)
        else b=Math.min(b,edge)
      }
    }
  }
  select(a,b)
}
function split() {
  if (!state || loading || draft) return
  pause()
  const point=snap(cursor), next={...state}
  let hit
  for(const k of selectedTracks()){
    const c=clipAt(state[k],point)
    if(!c || point-c.at<1e-7)continue
    next[k]=splitAt(state[k],point)
    hit=k
  }
  if(!hit)return notify('請把播放位置移到片段內再分割。')
  if(commit(next,point))selectClip(hit,point)
}
$('split').onclick=split
function edit(keep) {
  if (!state || draft) return
  if (start===0 && end===duration && (keep || mode==='both')) return notify('請先拖曳時間軸，選取部分片段。')
  const next={...state}
  for(const k of selectedTracks())next[k]=cut(state[k],start,end,keep,mode==='both')
  commit(next,keep && mode==='both'?0:start)
}
$('keep').onclick=()=>edit(true)
$('remove').onclick=()=>edit(false)
$('silence').onclick=()=>{
  const a=start,b=end
  const mute=state.audio.some(c=>!c.muted && c.at<b-1e-7 && finish(c)>a+1e-7)
  if(commit({...state,audio:muteRange(state.audio,a,b,mute)},a))select(a,b)
}
$('all').onclick=()=>select(0,duration)
function moveSelected(clip,at) {
  const {clips,moved}=moveClip(state[mode],clip,Math.max(0,at))
  if(Math.abs(moved.at-clip.at)<1e-7)return
  if(commit({...state,[mode]:clips},moved.at))select(moved.at,finish(moved))
}
// Match pointer edits to the displayed centisecond, preserving the exact last frame.
function snap(t) {
  if (t>=duration-.005) return duration
  return Math.max(0,Math.round(t*100)/100)
}
function mark(first,t) {
  if (t>=0 && t<=duration+.0051) t=snap(t)
  if (!Number.isFinite(t) || t<0 || t>duration+.0051 || (first?end-t:t-start)<.09999) {
    notify('請確認起點早於終點，且選取至少 0.1 秒。')
    select(start,end)
    return false
  }
  select(first?t:start,first?end:Math.min(duration,t))
  return true
}
for (const first of [true,false]) {
  $(first?'markIn':'markOut').onclick=()=>mark(first,cursor)
  const el=$(first?'start':'end')
  el.onkeydown=e=>{if(e.key==='Enter')el.blur()}
  el.onchange=()=>{
    const value=el.value.trim()
    if (!/^(?:\d+:){0,2}\d+(?:\.\d+)?$/.test(value)) {
      select(start,end)
      return notify('請輸入秒數或分:秒，例如 01:23.50')
    }
    const t=value.split(':').reduce((s,n)=>s*60+Number(n),0)
    if(mark(first,t)){pause();seek(first?start:end)}
  }
}

async function sourceFormat(file) {
  // Check the container header before falling back to the file name.
  const header=await file.slice(0,256).arrayBuffer()
  const data=String.fromCharCode(...new Uint8Array(header))
  if(data.slice(4,8)==='ftyp'){
    const brand=data.slice(8,12)
    if(brand==='qt  ')return 'MOV'
    if(brand.startsWith('3gp'))return '3GP'
    if(brand.startsWith('3g2'))return '3G2'
    if(brand.startsWith('M4V'))return 'M4V'
    if(/^(iso|mp4|avc1|dash|MSNV)/i.test(brand))return 'MP4'
  }
  if(data.startsWith('\x1a\x45\xdf\xa3')){
    if(data.includes('webm'))return 'WebM'
    if(data.includes('matroska'))return 'MKV'
  }
  if(data.startsWith('RIFF') && data.slice(8,12)==='AVI ')return 'AVI'
  if(data.startsWith('OggS'))return 'Ogg'
  const ext=file.name.match(/\.([a-z0-9]{1,8})$/i)?.[1].toUpperCase()
  const mime={'video/mp4':'MP4','video/webm':'WebM','video/quicktime':'MOV','video/x-matroska':'MKV','video/ogg':'Ogg'}
  return mime[file.type] || ext || '未知'
}
async function showSourceInfo() {
  const {videoWidth:w,videoHeight:h}=video
  $('sourceSize').textContent=w+' × '+h
  $('sourceTime').textContent=time(sourceDuration)
  let a=w,b=h
  while(b) [a,b]=[b,a%b]
  const aspect=(w/a)+':'+(h/a)
  $('sourceFormat').textContent=await sourceFormat(file)
  const unit=Math.min(3,Math.floor(Math.log10(Math.max(1,file.size))/3))
  const bytes=Number((file.size/1000**unit).toFixed(2))+' '+['B','KB','MB','GB'][unit]
  const aspectLabel=$('sourceAspect')
  $('sourceDetails').textContent=aspectLabel ? bytes : bytes+' · '+aspect
  if(aspectLabel) aspectLabel.textContent='比例 '+aspect
}
function size(crop) {
  const even=n=>Math.floor(n/2+1e-7)*2
  return even(video.videoWidth*crop[2])+' × '+even(video.videoHeight*crop[3])
}
function layout() {
  if (!state) return
  const stage=$('stage'), area=$('viewport')
  $('info').textContent=size(draft||state.crop)
  const [x,y,w,h]=draft?whole:state.crop
  const aspect=sourceRatio*w/h
  const width=Math.min(stage.clientWidth,stage.clientHeight*aspect)
  area.style.width=width+'px'
  area.style.height=width/aspect+'px'
  for(const el of [video,videoSpare])Object.assign(el.style,{width:percent(1/w),height:percent(1/h),left:percent(-x/w),top:percent(-y/h)})
  if (!draft) return
  Object.assign($('box').style,{left:percent(draft[0]),top:percent(draft[1]),width:percent(draft[2]),height:percent(draft[3])})
  $('dimensions').textContent=size(draft)
  for (const b of $('ratios').children) b.setAttribute('aria-pressed',Number(b.dataset.ratio)===ratio)
}
new ResizeObserver(layout).observe($('stage'))
function setCropMode(on) {
  if(on)pause()
  draft=on?[...state.crop]:null
  ratio=0
  $('box').hidden=$('cropPanel').hidden=!on
  $('timePanel').hidden=on
  for(const id of ['split','keep','remove']) $(id).disabled=on
  if(state)select(start,end)
  $('cropTab').setAttribute('aria-pressed',on)
  $('timeTab').setAttribute('aria-pressed',!on)
  layout()
}
$('cropTab').onclick=()=>{if(!draft)setCropMode(true)}
$('timeTab').onclick=$('cancel').onclick=()=>setCropMode(false)
$('resetCrop').onclick=()=>{ratio=0;draft=[...whole];layout()}
$('ratios').onclick=e=>{
  if(!e.target.dataset.ratio)return
  ratio=Number(e.target.dataset.ratio)
  if(ratio){
    const w=Math.min(1,ratio/sourceRatio+1e-8),h=Math.min(1,sourceRatio/ratio+1e-8)
    draft=[(1-w)/2,(1-h)/2,w,h]
  }
  layout()
}
$('apply').onclick=()=>{
  if (draft.every((v,i)=>v===state.crop[i])) return setCropMode(false)
  const a=start,b=end
  commit({...state,crop:draft},cursor)
  select(a,b)
}
function drag(el,ev,move,finish=()=>{}) {
  el.setPointerCapture(ev.pointerId)
  el.onpointermove=move
  el.onlostpointercapture=()=>{el.onpointermove=null;el.onlostpointercapture=null;finish()}
}
$('box').onpointerdown=e=>{
  const [x,y,w,h]=draft, rect=$('viewport').getBoundingClientRect()
  const corner=e.target.dataset.corner
  drag($('box'),e,ev=>{
    const dx=(ev.clientX-e.clientX)/rect.width,dy=(ev.clientY-e.clientY)/rect.height
    if(!corner) draft=[clamp(x+dx,0,1-w),clamp(y+dy,0,1-h),w,h]
    else {
      const left=corner.includes('w'),top=corner.includes('n')
      const maxW=left?x+w:1-x,maxH=top?y+h:1-y
      let nw=clamp(w+(left?-dx:dx),.05,maxW),nh=clamp(h+(top?-dy:dy),.05,maxH)
      if(ratio) {
        const k=ratio/sourceRatio
        nw=clamp(Math.abs(dx)>Math.abs(dy)?nw:nh*k,.05,Math.min(maxW,maxH*k))
        nh=nw/k
      }
      draft=[left?x+w-nw:x,top?y+h-nh:y,nw,nh]
    }
    layout()
  })
}

function draw() {
  if(!state)return
  const width=track.offsetWidth
  const step=([.05,.1,.2,.5,1,2,3,5,10,15,30,60,120,300,600,1200,1800,3600]
    .find(s=>width*s/duration>78) || Math.ceil(duration*90/width))
  let ticks=''
  for(let n=0;n*step/5<duration;n++){
    const t=n*step/5, x=percent(t/duration)
    if(n%5===0 && (!n || width*(1-t/duration)>65))
      ticks+='<span style="left:'+x+'">'+time(t,step<1)+'</span>'
    ticks+='<i style="left:'+x+'" class="'+(n%5?'':'major')+'"></i>'
  }
  $('ruler').innerHTML=ticks+'<span style="left:100%">'+time(duration,step<1)+'</span>'
  for(const k of tracks){
    const nodes=state[k].map(c=>{
      const block=document.createElement('b')
      block.style.left=percent(c.at/duration)
      block.style.width=percent((c.to-c.from)/duration)
      if(c.muted){
        block.className='silent'
        icon(block,'muted')
      }
      return block
    })
    $(k+'Lane').querySelector('.cuts').replaceChildren(...nodes)
  }
  drawFrames()
  drawWave()
}
function drawFrames() {
  if(!state || !thumbnails.length)return
  const nodes=[]
  for(const c of state.video){
    const strip=document.createElement('div')
    strip.style.left=percent(c.at/duration)
    const fraction=(c.to-c.from)/duration
    strip.style.width=percent(fraction)
    const count=Math.ceil(track.offsetWidth*fraction/100)
    for(let i=0;i<count;i++){
      const t=c.from+(c.to-c.from)*(i+.5)/count
      const img=new Image()
      img.src=thumbnails[Math.min(thumbnails.length-1,Math.floor(t/sourceDuration*frameCount))]
      img.alt=''
      strip.append(img)
    }
    nodes.push(strip)
  }
  $('frames').replaceChildren(...nodes)
}
function drawWave() {
  if(!state)return
  const canvas=$('wave'),ctx=canvas.getContext('2d')
  const width=track.offsetWidth,height=canvas.clientHeight
  canvas.width=width*2;canvas.height=height*2
  ctx.scale(2,2)
  const style=getComputedStyle(canvas)
  for(const c of state.audio){
    const left=width*c.at/duration, right=width*finish(c)/duration
    ctx.fillStyle=style.getPropertyValue('--sel')
    ctx.fillRect(left,0,right-left,height)
    if(!peaks || c.muted)continue
    ctx.fillStyle=style.getPropertyValue('--accent')
    ctx.globalAlpha=.67
    for(let x=left+1;x<right-1;x+=3){
      const t=c.from+(x-left)/width*duration
      const amplitude=peaks[Math.floor(t*peaks.length/audioDuration)]||0
      const h=Math.max(1,(height-6)*amplitude)
      ctx.fillRect(x,(height-h)/2,1.8,h)
    }
    ctx.globalAlpha=1
  }
}
new ResizeObserver(draw).observe(track)
matchMedia('(prefers-color-scheme: dark)').onchange=drawWave
function zoom(value) {
  $('scale').value=value
  fill($('scale'))
  track.style.width=percent(+$('scale').value)
  scrollArea.scrollLeft=track.offsetWidth*cursor/duration-scrollArea.clientWidth/2
}
$('scale').oninput=e=>zoom(e.target.value)
$('more').onclick=()=>zoom(+$('scale').value+.5)
$('less').onclick=()=>zoom(+$('scale').value-.5)
$('fit').onclick=()=>zoom(1)
track.onpointerdown=e=>{
  if(!state||e.button!==0)return
  pause()
  const lane=e.target.closest('.lane'), kind=lane?.dataset.kind
  if(kind && mode!=='both' && kind!==mode && !draft)setMode(kind)
  const raw=ev=>(ev.clientX-track.getBoundingClientRect().left)/track.getBoundingClientRect().width*duration
  const anchor=snap(raw(e)),handle=e.target.dataset.handle
  const offset=(handle==='in'?start:end)-raw(e)
  let moved=false
  if(e.target.closest('.move')){
    const clip=selectedClip()
    if(!clip || draft)return
    let at=clip.at
    const selection=lane.querySelector('.selection')
    drag(track,e,ev=>{
      at=Math.max(0,Math.round((clip.at+raw(ev)-raw(e))*100)/100)
      const target=moveClip(state[mode],clip,at).moved.at
      selection.style.left=percent(target/duration)
      selection.dataset.time=time(target)
      moved=true
    },()=>{
      selection.style.left=''
      delete selection.dataset.time
      if(moved && selectedClip()===clip)moveSelected(clip,at)
    })
    return
  }
  if(!handle)seek(anchor,false)
  drag(track,e,ev=>{
    if(!moved && Math.abs(ev.clientX-e.clientX)<3)return
    moved=true
    const t=snap(raw(ev))
    if(handle==='in'){select(clamp(snap(raw(ev)+offset),0,end-.1),end);seek(start,false)}
    else if(handle==='out'){select(start,clamp(snap(raw(ev)+offset),start+.1,duration));seek(end,false)}
    else {
      if(lane && Math.abs(t-anchor)>=.1)
        select(Math.min(t,anchor),Math.max(t,anchor))
      seek(t,false)
    }
  },()=>{
    if(!moved && kind && !handle && !draft)selectClip(kind,anchor)
  })
}
// Decode a bounded set of thumbnails, independently of the playback element.
async function sampleFrames(id,sample) {
  const probe=document.createElement('video'), canvas=document.createElement('canvas')
  probe.muted=true
  canvas.width=192; canvas.height=108
  const ctx=canvas.getContext('2d')
  probe.src=url
  try {
    if(sample){
      const sprite=new Image()
      sprite.src='/strip.jpg'
      try{
        await sprite.decode()
        if(id!==generation)return
        for(let i=0;i<48;i++){
          ctx.drawImage(sprite,(i%8)*192,Math.floor(i/8)*108,192,108,0,0,192,108)
          thumbnails.push(canvas.toDataURL('image/jpeg',.88))
        }
        drawFrames()
        return
      } catch { /* Fall back to decoding the clip. */ }
    }
    for(let i=0;i<frameCount && id===generation;i++) {
      await new Promise((resolve,reject)=>{
        probe.onseeked=resolve;probe.onerror=reject
        probe.currentTime=(i+.5)/frameCount*sourceDuration
      })
      if(id!==generation)return
      const scale=Math.max(192/probe.videoWidth,108/probe.videoHeight)
      const w=probe.videoWidth*scale,h=probe.videoHeight*scale
      ctx.drawImage(probe,(192-w)/2,(108-h)/2,w,h)
      thumbnails.push(canvas.toDataURL('image/jpeg',.82))
      drawFrames()
    }
  } catch { /* Scrubbing is still available without thumbnails. */ }
  finally {probe.removeAttribute('src');probe.load()}
}
let audioDuration
async function sampleAudio(id) {
  const status=$('waveStatus')
  if(!hasAudio){status.textContent='無音軌';return}
  // Avoid decoding large files into uncompressed PCM in browser memory.
  if(file.size>100*1024*1024 || sourceDuration>600){status.textContent='已略過波形預覽';return}
  status.textContent='正在讀取波形…'
  try{
    const context=new OfflineAudioContext(1,1,11025)
    const audio=await context.decodeAudioData(await file.arrayBuffer())
    if(id!==generation)return
    const samples=audio.getChannelData(0)
    audioDuration=audio.duration
    const bins=new Float32Array(Math.min(12000,samples.length))
    let max=0
    for(let i=0;i<samples.length;i++){
      const j=Math.floor(i*bins.length/samples.length)
      bins[j]=Math.max(bins[j],Math.abs(samples[i]))
      max=Math.max(max,bins[j])
    }
    peaks=bins.map(v=>Math.sqrt(v/(max||1)))
    status.textContent=''
    drawWave()
  } catch { if(id===generation)status.textContent='無法預覽波形' }
}

async function loadFile(next,sample=false) {
  if(!next || loading || $('saving').open)return
  loading=true
  pause()
  const nextUrl=URL.createObjectURL(next)
  const probe=document.createElement('video')
  $('loading').hidden=false
  try {
    await new Promise((resolve,reject)=>{
      probe.onloadeddata=resolve;probe.onerror=reject
      probe.muted=true;probe.src=nextUrl
    })
    if(!Number.isFinite(probe.duration)||probe.duration<.1||!probe.videoWidth)throw Error()
    if (undo.length && !confirm('更換影片會清除目前的剪輯紀錄，確定繼續？')) {
      URL.revokeObjectURL(nextUrl)
      return
    }
    if(url)URL.revokeObjectURL(url)
    file=next;url=nextUrl
    generation++
    thumbnails=[];peaks=null;undo=[];redo=[]
    $('frames').replaceChildren()
    $('filename').textContent=file.name
    $('filename').title=file.name
    $('sample').hidden=!sample
    sourceDuration=probe.duration
    sourceRatio=probe.videoWidth/probe.videoHeight
    hasAudio=true
    try{
      if(probe.captureStream){
        const stream=probe.captureStream()
        hasAudio=stream.getAudioTracks().length>0
        stream.getTracks().forEach(t=>t.stop())
      }
    }catch{ /* Track inspection is optional for local preview. */ }
    for(const el of [sound,soundSpare]){
      el.removeAttribute('src')
      if(hasAudio)el.src=url
      el.load()
    }
    videoSpare.src=url
    mode='both'
    $('audioLabel').disabled=$('mute').disabled=$('volume').disabled=!hasAudio
    $('audioLane').classList.toggle('empty',!hasAudio)
    await new Promise((resolve,reject)=>{
      video.onloadedmetadata=resolve;video.onerror=reject;video.src=url
    })
    setSpeed()
    await showSourceInfo()
    zoom(1)
    const clip={at:0,from:0,to:sourceDuration}
    restore({video:[clip],audio:hasAudio?[{...clip}]:[],crop:whole},sample?4.25:0)
    $('export').disabled=false
    frameCount=sample?48:Math.min(32,Math.max(14,Math.ceil(sourceDuration/5)))
    sampleFrames(generation,sample)
    sampleAudio(generation)
  } catch {
    URL.revokeObjectURL(nextUrl)
    notify('無法讀取此影片，請選擇瀏覽器可播放的影片，例如 H.264 MP4。')
  } finally {
    probe.removeAttribute('src');probe.load()
    workspace.inert=!state
    loading=false
    $('loading').hidden=true
  }
}
$('upload').onclick=()=>$('file').click()
$('file').onchange=e=>{loadFile(e.target.files[0]);e.target.value=''}
window.ondragover=e=>{e.preventDefault();$('drop').hidden=false}
window.ondragleave=e=>{if(!e.relatedTarget)$('drop').hidden=true}
window.ondrop=e=>{e.preventDefault();$('drop').hidden=true;loadFile(e.dataTransfer.files[0])}
$('shortcuts').onclick=()=>$('help').showModal()
for (const dialog of document.querySelectorAll('dialog'))
  dialog.querySelector('button').onclick=()=>dialog.close()

window.onkeydown=e=>{
  if(!state||loading||document.querySelector('dialog[open]')||e.target.matches('input,select'))return
  const key=e.key.toLowerCase()
  if(e.ctrlKey||e.metaKey){
    if(key==='z'||key==='y'){e.preventDefault();$(key==='y'||e.shiftKey?'redo':'undo').click()}
    return
  }
  if(key===' '){e.preventDefault();toggle()}
  if(key==='arrowleft'||key==='arrowright'){
    e.preventDefault();pause()
    const delta=key==='arrowleft'?-.1:.1
    if(e.altKey && !draft){
      const clip=selectedClip()
      if(clip)moveSelected(clip,clip.at+delta)
      else notify('請先點選左側軌道名稱，再選取一個完整片段。')
    }else seek(cursor+delta)
  }
  if(key==='escape') draft?setCropMode(false):select(0,duration)
  if(draft)return
  if(key==='b' && !e.repeat && !e.altKey)split()
  if(key==='i')mark(true,cursor)
  if(key==='o')mark(false,cursor)
  if(key==='delete')edit(false)
}

function exportEdit(){
  return {video:renderClips(state.video),audio:renderClips(state.audio),duration,
    crop:draft||state.crop,format:format(),bitrate:Number(choice.bitrate)}
}

const saving=$('saving')
const choice={kind:'video',video:'mp4',audio:'mp3',bitrate:'192'}
const format=()=>choice[choice.kind]
const bareName=()=>$('output').value.trim().replace(/\.(mp4|mov|webm|mp3|wav|m4a)$/i,'')
function showChoice() {
  const audio=choice.kind==='audio'
  for(const button of document.querySelectorAll('[data-choice]')){
    const chosen=choice[button.dataset.choice]===button.value
    button.setAttribute('aria-pressed',chosen)
    if(chosen && button.dataset.choice===choice.kind)$('outputFormat').textContent=button.textContent
  }
  $('videoFormats').hidden=$('info').hidden=audio
  $('audioFormats').hidden=!audio
  $('quality').hidden=!audio||format()==='wav'
  $('output').value=bareName()+'.'+format()
  $('status').textContent='匯出'
  $('description').textContent=audio?time(duration)+' · 只輸出聲音，不受裁切畫面影響':
    size(draft||state.crop)+' · '+time(duration)+' · 匯出時間軸上所有保留片段'
}
for(const button of document.querySelectorAll('[data-choice]'))
  button.onclick=()=>{choice[button.dataset.choice]=button.value;showChoice()}
$('export').onclick=()=>{
  pause()
  $('output').value=file.name.replace(/\.[^.]*$/,'')+'-剪輯'
  showChoice()
  $('progress').hidden=true
  $('options').hidden=$('render').hidden=false
  saving.showModal()
}
saving.onclose=()=>controller?.abort()
$('render').onclick=async()=>{
  const name=(bareName().replace(/[\\/:*?"<>|]/g,'_')||'FrameCut')+'.'+format()
  const job=new AbortController()
  let reason
  controller=job
  $('render').hidden=$('options').hidden=true
  $('progress').hidden=false
  $('progress').removeAttribute('value')
  $('status').textContent='正在匯出…'
  $('description').textContent='正在準備本機影片'
  try {
    const response=await fetch('/export',{method:'POST',headers:{'X-FrameCut':JSON.stringify(exportEdit())},body:file,signal:job.signal})
    if(!response.ok) throw Error()
    let buffer='',result
    const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
    while(true){
      const {value,done}=await reader.read()
      if(done)break
      buffer+=value
      const lines=buffer.split('\n')
      buffer=lines.pop()
      for(const line of lines){
        const message=JSON.parse(line)
        if(message.error){reason=message.error;throw Error()}
        if(message.url)result=message.url
        if(message.progress!=null){
          $('progress').value=message.progress
          $('description').textContent='正在編碼'+(choice.kind==='audio'?'聲音':'影片')+' · '+message.progress+'%'
        }
      }
    }
    if(!result)throw Error()
    const link=document.createElement('a')
    link.href=result;link.download=name;link.click()
    saving.close()
    notify('已開始下載 '+name)
  } catch {
    if(job.signal.aborted)return
    $('status').textContent='匯出失敗'
    $('description').textContent=reason||'請確認本機服務正在執行，然後重試。'
    $('render').hidden=$('options').hidden=false
    $('progress').hidden=true
  }
}

fetch('/coast.mp4').then(r=>{if(!r.ok)throw Error();return r.blob()})
  .then(blob=>{if(!file)loadFile(new File([blob],'海岸漫遊.mp4',{type:'video/mp4'}),true)})
  .catch(()=>{$('loading').textContent='請上傳影片或將檔案拖曳至此'})
