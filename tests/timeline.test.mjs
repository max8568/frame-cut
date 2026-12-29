import {test} from 'node:test'
import assert from 'node:assert/strict'
import {clipAt,cut,finish,lengthOf,moveClip,muteRange,nextJump,renderClips,splitAt} from '../app/web/timeline.js'

const original=[{at:0,from:0,to:10}]

test('a split is editable but exports without an extra seam',()=>{
  const clips=splitAt(original,3)
  assert.equal(clips.length,2)
  assert.equal(clipAt(clips,3),clips[1])
  assert.deepEqual(renderClips(clips),[[0,0,10]])
  assert.deepEqual(original,[{at:0,from:0,to:10}])
})

test('mute and unmute change only the selected source interval',()=>{
  const audio=muteRange(original,2,5,true)
  assert.equal(clipAt(audio,3).muted,true)
  assert.deepEqual(renderClips(audio),[[0,0,2],[5,5,10]])
  assert.deepEqual(renderClips(muteRange(audio,3,4,false)),[[0,0,2],[3,3,4],[5,5,10]])
  assert.deepEqual(renderClips(muteRange(audio,2,5,false)),[[0,0,10]])
})

test('single track edits keep gaps while linked edits close them',()=>{
  const video=cut(original,2,4,false,false)
  assert.equal(clipAt(video,3),undefined)
  assert.deepEqual(renderClips(video),[[0,0,2],[4,4,10]])
  assert.deepEqual(renderClips(cut(video,1,5,false,true)),[[0,0,1],[1,5,10]])
  assert.deepEqual(renderClips(cut(video,1,5,true,true)),[[0,1,2],[3,4,5]])
  assert.deepEqual(renderClips(cut(video,1,5,true,false)),[[1,1,2],[4,4,5]])
})

test('dragging moves only one track, preserving source times and preventing overlap',()=>{
  const audio=splitAt(original,4)
  const {clips,moved}=moveClip(audio,audio[0],1.25)
  assert.equal(finish(moved),clips[1].at)
  assert.equal(lengthOf({video:original,audio:clips}),11.25)
  assert.deepEqual(renderClips(clips),[[1.25,0,10]])
  assert.deepEqual(renderClips(moveClip(audio,audio[1],0).clips),[[0,4,10],[6,0,4]])
  assert.deepEqual(renderClips(audio),[[0,0,10]])
})

test('only a cut, gap or muted clip needs the second player',()=>{
  assert.equal(nextJump(splitAt(original,3),0),undefined)
  const linked=cut(original,2,4,false,true)
  assert.equal(nextJump(linked,1),linked[1])
  assert.equal(nextJump(linked,2),undefined)
  const gap=cut(original,2,4,false,false)
  assert.equal(nextJump(gap,3),gap[1])
  const muted=muteRange(original,2,5,true)
  assert.equal(nextJump(muted,1),muted[2])
})
