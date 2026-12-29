// "at" uses timeline seconds. "from" and "to" use source seconds.
export const tracks=['video','audio']
export const finish=c=>c.at+(c.to-c.from)
export const lengthOf=state=>Math.max(...tracks.map(k=>state[k].length?finish(state[k].at(-1)):0))
const epsilon=1e-7

export function clipAt(clips,time) {
  return clips.find(c=>c.at<=time+epsilon && finish(c)>time+epsilon)
}

// The next clip that playback cannot reach by simply playing on from the clip before it.
export function nextJump(clips,time) {
  return clips.find((c,i)=>{
    const last=clips[i-1]
    return c.at>time+epsilon && !c.muted && !(last && !last.muted &&
      Math.abs(finish(last)-c.at)<epsilon && Math.abs(last.to-c.from)<epsilon)
  })
}

// Keep intersections, including their original spacing, and optionally shift them.
export function portion(clips,start,end,shift=0) {
  const result=[]
  for(const c of clips) {
    const a=Math.max(start,c.at), b=Math.min(end,finish(c))
    if(b-a>epsilon) result.push({...c,at:a+shift,from:c.from+(a-c.at),to:c.to-(finish(c)-b)})
  }
  return result
}

export function cut(clips,start,end,keep,linked) {
  if(keep) return portion(clips,start,end,linked?-start:0)
  return [...portion(clips,0,start),...portion(clips,end,Infinity,linked?start-end:0)]
}

export function splitAt(clips,t) {
  return [...portion(clips,0,t),...portion(clips,t,Infinity)]
}

export function muteRange(clips,start,end,muted) {
  return [...portion(clips,0,start),
          ...portion(clips,start,end).map(c=>({...c,muted})),
          ...portion(clips,end,Infinity)]
}

// Insert without overwriting material. Push only clips that would overlap.
export function moveClip(clips,clip,at) {
  const moved={...clip,at}
  const result=clips.filter(c=>c!==clip)
  let i=0
  while(i<result.length && (finish(result[i])<=at+epsilon ||
        (result[i].at<clip.at && result[i].at<at-epsilon))) i++
  if(i) moved.at=Math.max(at,finish(result[i-1]))
  result.splice(i,0,moved)
  for(i++;i<result.length;i++){
    const edge=finish(result[i-1])
    if(result[i].at>=edge-epsilon)break
    result[i]={...result[i],at:edge}
  }
  return {clips:result,moved}
}

// Coalesce unchanged cuts for export. Muted spans become gaps in the audio.
export function renderClips(clips) {
  const result=[]
  for(const c of clips) {
    if(c.muted)continue
    const last=result.at(-1)
    if(last && Math.abs(finish(last)-c.at)<epsilon && Math.abs(last.to-c.from)<epsilon)
      last.to=c.to
    else result.push({...c})
  }
  return result.map(c=>[c.at,c.from,c.to].map(n=>Number(n.toFixed(7))))
}
