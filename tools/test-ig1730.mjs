import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
for(const name of ['sofa','gift']){
 const script=readFileSync('public/experiences/'+name+'.html','utf8').split('<script>')[1].split('</script>')[0]
 for(const mode of ['auto','reduce','unsupported']){
  let tick,vertices
  const gl=new Proxy({bufferData:(_,data)=>{vertices=data;assert(data.length>0 && data.every(Number.isFinite))}},{get:(obj,key)=>obj[key]??(()=>true)})
  const el={c:{getContext:()=>mode==='unsupported'?null:gl,hasPointerCapture:()=>true,setPointerCapture(){}},b:{},s:{},reset:{},nav:{},p:{}}
  runInNewContext(script,{document:{getElementById:id=>el[id],querySelector:key=>el[key]},matchMedia:()=>({matches:mode==='reduce'}),setInterval:fn=>{tick=fn}})
  if(mode==='unsupported'){assert(el.nav.hidden && el.c.hidden && el.p.textContent.includes('WebGL'));continue}
  if(mode==='reduce'){tick();assert.equal(el.s.value,0);el.b.onclick()}
  for(let i=0;i<240;i++)tick()
  assert.equal(el.s.value,239);assert.equal(el.b.textContent,'再生')
  el.b.onclick();tick();assert.equal(el.s.value,0)
  el.s.value=120;el.s.oninput();tick();const initial=vertices
  el.c.onpointerdown({clientX:0});el.c.onpointermove({clientX:70});tick()
  assert.notDeepEqual(initial,vertices);assert.equal(el.s.value,120)
  el.reset.onclick();tick();assert.equal(el.s.value,0)
 }
 console.log(name,'PASS 240 frames, reduced motion, replay, seek, rotate, reset, no WebGL')
}
