import {useEffect,useRef} from 'react'

// Fine gold dust thrown up from the foot when a trophy is set down.
// Grains start all around the base: the far half is painted behind the trophy.
type Grain={x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number,age:number,life:number,phase:number}
const foot=.915,flat=.34,grains=64

function burst(s:number):Grain[]{
 return Array.from({length:grains},(_,i)=>{
  const angle=(i+Math.random())/grains*Math.PI*2,force=.55+Math.random()*.9
  const x=Math.cos(angle),z=Math.sin(angle),far=z<0
  return {x:x*s*.13,z:z*s*.13,y:0,vx:x*s*.33*force,vz:z*s*.28*force,
   // The far grains fly higher, or the trophy would hide them all.
   vy:s*(far?.34+Math.random()*.5:.12+Math.random()*.42),
   size:(.55+Math.random()*1.15)*(far?.85:1.1),age:0,life:.8+Math.random()*.9,phase:Math.random()*6}
 })
}

function paint(canvas:HTMLCanvasElement,s:number,list:Grain[],far:boolean,glow:number){
 const c=canvas.getContext('2d')
 if(!c)return
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=canvas.width/Math.max(1,w)
 c.setTransform(dpr,0,0,dpr,0,0)
 c.clearRect(0,0,w,h)
 c.globalCompositeOperation='lighter'
 const spot=(x:number,y:number,r:number,stops:[number,string][])=>{
  const g=c.createRadialGradient(x,y,0,x,y,r)
  for(const [at,color] of stops)g.addColorStop(at,color)
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
 }
 if(far&&glow>.01){              // the floor catches a little light
  c.save();c.translate(w/2,s*foot);c.scale(1,.2)
  spot(0,0,s*.42,[[0,`rgba(255,205,120,${.42*glow})`],[.5,`rgba(255,180,80,${.13*glow})`],[1,'rgba(255,170,60,0)']])
  c.restore()
 }
 for(const p of list){
  if(p.z<0!==far)continue
  const a=Math.min(1,p.age*9)*(1-(p.age/p.life)**2)*(.6+.4*Math.sin(p.age*17+p.phase))*(far?.8:1)
  spot(w/2+p.x,s*foot+p.z*flat-p.y,p.size*4,[[0,`rgba(255,244,210,${a})`],[.18,`rgba(255,214,130,${a*.75})`],[.4,`rgba(255,180,70,${a*.16})`],[1,'rgba(255,170,60,0)']])
 }
}

export default function HonorDust({landings}:{landings:number}){
 const back=useRef<HTMLCanvasElement>(null),front=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  const layers=[back.current,front.current]
  const [a,b]=layers
  if(!landings||!a||!b||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const s=a.parentElement!.clientHeight,dpr=Math.min(2,devicePixelRatio||1)
  for(const c of [a,b]){c.width=c.clientWidth*dpr;c.height=c.clientHeight*dpr}
  let list=burst(s),glow=1,at=performance.now(),frame=0
  function tick(now:number){
   const dt=Math.min(.034,Math.max(0,(now-at)/1000)),drag=Math.exp(-dt*2.4)
   at=now;glow*=Math.exp(-dt*3.4)
   for(const p of list){
    p.age+=dt;p.vx*=drag;p.vz*=drag;p.vy=p.vy*drag-s*.42*dt
    p.x+=p.vx*dt;p.z+=p.vz*dt;p.y=Math.max(0,p.y+p.vy*dt)
   }
   list=list.filter(p=>p.age<p.life)
   paint(a!,s,list,true,glow);paint(b!,s,list,false,0)
   if(list.length)frame=requestAnimationFrame(tick)
   else for(const c of [a!,b!])c.getContext('2d')?.clearRect(0,0,c.width,c.height)
  }
  frame=requestAnimationFrame(tick)
  return ()=>cancelAnimationFrame(frame)
 },[landings])
 return <>
  <canvas ref={back} className="honorDust" aria-hidden="true"/>
  <canvas ref={front} className="honorDust" data-front="" aria-hidden="true"/>
 </>
}
