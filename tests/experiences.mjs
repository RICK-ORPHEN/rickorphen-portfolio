import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
for (const name of ['fish','cube']) {
  const html = readFileSync(new URL('../public/experiences/'+name+'.html',import.meta.url),'utf8')
  const script = html.split('<script>')[1].split('</script>')[0]
  let last, next
  const ctx = {
    createImageData: (w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData: ({data})=>{
      assert(data.some(v=>v))
      last=createHash('sha256').update(data).digest('hex')
    }
  }
  const canvas={width:560,getContext:()=>ctx,setPointerCapture(){}}
  const slider={value:0}, play={}, home={}
  const document={querySelector:s=>({canvas,input:slider,'#play':play,'#home':home})[s]}
  const run=new Function('document','matchMedia','requestAnimationFrame','performance',script+'\nreturn frames.length')
  assert.equal(run(document,()=>({matches:true}),cb=>next=cb,{now:()=>0}),241)
  assert.equal(next,undefined)
  const start=last
  play.onclick()
  next(5000)
  assert.equal(slider.value,120)
  assert.notEqual(last,start)
  next(10000)
  assert.equal(slider.value,240)
  assert.equal(play.textContent,'再生')
  slider.value=0
  slider.oninput()
  assert.equal(start,last)
  home.onclick()
  const front=last
  canvas.onpointerdown({pointerId:1,clientX:0,clientY:0})
  canvas.onpointermove({clientX:50,clientY:35})
  assert.notEqual(front,last)
  home.onclick()
  assert.equal(front,last)
  console.log(name,'PASS reduced motion, playback, end, seek, rotation, reset')
}
