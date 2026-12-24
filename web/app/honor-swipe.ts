'use client'
import {useRef,useState,useLayoutEffect,type PointerEvent,type MouseEvent,type KeyboardEvent} from 'react'
import {axisLock,damp} from '@/lib/pulse/scroll'
import {honorStep} from '@/lib/pulse/honor-stats'

type Pointer={id:number,x:number,y:number,lastX:number,time:number,velocity:number,pitch:number,locked:boolean,start:number}
// A weighted row moves like a heavy turntable. It always travels to its place,
// however fast the finger was, slows into the notch, and the trophies sway out.
// Under the finger it follows closely. Once let go the pull starts faint and
// gathers, so it glides off from wherever it was instead of being yanked.
const pace=1.15          // the whole movement runs a little faster than real time
const follow=90,faint=16,firm=60,gather=.5
const swing=7.6,calm=2*.23*swing,push=52,lag=.05
// Close to a place it is drawn in. The trophy travels slightly raised and is set
// down on arrival, with one small bounce and a puff of gold dust: that is the click.
const capture=120,reach=.16,seat=520,thud=2*.36*Math.sqrt(seat)
// Between two places the row resists, gives way past the middle, and clicks in.
function notch(n:number){
 const base=Math.floor(n),f=n-base
 return base+.4*f+.6*f*f*f*(f*(6*f-15)+10)
}

export function useHonorSwipe(index:number,length:number,change:(n:number)=>void,slots:number,limit=1,weighted=false){
 const drag=useRef<Pointer|null>(null)
 const moved=useRef(false)
 const wheel=useRef({last:0,amount:0,done:false})
 const frame=useRef(0)
 const live=useRef(index)
 const [position,setPosition]=useState(index)
 const [sway,setSway]=useState(0)
 const [veil,setVeil]=useState(1)
 const [lift,setLift]=useState(0)
 const [landings,setLandings]=useState(0)
 const motion=useRef({goal:index,speed:0,angle:0,turn:0,at:0,veil:1,jump:null as number|null,side:1,held:false,free:1,felt:0,up:false,lift:0,rise:0})
 const bounded=(i:number)=>Math.max(0,Math.min(length-1,i))
 function display(n:number){
  live.current=n
  setPosition(n)
 }
 function stop(){
  cancelAnimationFrame(frame.current)
  frame.current=0
 }
 function roll(now:number){
  const m=motion.current
  const steps=8,dt=Math.min(.034,Math.max(0,(now-m.at)/1000))*pace/steps
  m.at=now
  let x=live.current
  // A distant month: fade out on the way, then come in from right next to it.
  if(m.jump!==null){
   m.veil=Math.max(0,m.veil-dt*steps/.17)
   if(m.veil===0){x=m.jump-m.side*.6;m.goal=m.jump;m.jump=null;m.speed=0}
  }else m.veil=Math.min(1,m.veil+dt*steps/.3)
  for(let i=0;i<steps;i++){
   m.free=Math.min(1,m.free+dt/gather)
   const near=Math.max(0,1-Math.abs(m.goal-x)/reach)
   const pull=m.held?follow:faint+(firm-faint)*m.free*m.free*(3-2*m.free)+capture*near*near*m.free
   const a=pull*(m.goal-x)-1.84*Math.sqrt(pull)*m.speed
   m.felt+=(a-m.felt)*Math.min(1,dt/lag)
   m.speed+=a*dt;x+=m.speed*dt
   m.turn+=(push*m.felt-swing*swing*m.angle-calm*m.turn)*dt
   m.angle+=m.turn*dt
   m.rise+=(seat*((m.up?1:0)-m.lift)-(m.up?2:1)*thud*m.rise)*dt
   m.lift+=m.rise*dt
  }
  // Raised once it leaves a place; set down when it is all but there.
  const apart=Math.abs(m.goal-x)
  if(!m.up&&(m.held?Math.abs(x-Math.round(x))>.07:apart>.1))m.up=true
  else if(m.up&&!m.held&&m.jump===null&&apart<.045){
   m.up=false
   m.rise-=13
   setLandings(n=>n+1)
   navigator.vibrate?.(9)
  }
  const there=Math.abs(m.goal-x)<.0015&&Math.abs(m.speed)<.01
  const still=there&&m.jump===null&&m.veil===1&&!m.up&&Math.abs(m.lift)<.004&&Math.abs(m.rise)<.05&&Math.abs(m.angle)<.06&&Math.abs(m.turn)<.5
  if(there){x=m.goal;m.speed=0}
  if(still)m.angle=m.turn=m.felt=m.lift=m.rise=0
  display(x);setLift(m.lift);setSway(m.angle);setVeil(m.veil)
  frame.current=still?0:requestAnimationFrame(roll)
 }
 function aim(goal:number,held=false){
  const m=motion.current
  if(!held&&(m.held||m.goal!==goal))m.free=0
  m.held=held
  m.goal=goal;m.jump=null
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){
   stop();m.speed=m.angle=m.turn=m.lift=m.rise=0;m.up=false;m.veil=1;setLift(0)
   display(goal);setSway(0);setVeil(1)
   return
  }
  const span=goal-live.current
  if(Math.abs(span)>limit+.15){
   m.jump=goal;m.side=Math.sign(span)
   m.goal=live.current+m.side*.4
  }
  if(frame.current)return
  m.at=performance.now()
  frame.current=requestAnimationFrame(roll)
 }
 // A release only covers the remaining fraction of the same path. A direct
 // jump between distant months must not spin through unrelated trophies.
 function settle(target:number){
  if(weighted){aim(target);return}
  stop()
  const start=live.current,span=target-start
  if(Math.abs(span)<.001||Math.abs(span)>limit+.15||matchMedia('(prefers-reduced-motion: reduce)').matches){
   display(target)
   return
  }
  const duration=105+190*Math.min(1,Math.sqrt(Math.abs(span)))
  const at=performance.now()
  function tick(now:number){
   const t=Math.min(1,Math.max(0,(now-at)/duration))
   if(t===1){display(target);frame.current=0;return}
   display(target-span*(1-t)**3)
   frame.current=requestAnimationFrame(tick)
  }
  frame.current=requestAnimationFrame(tick)
 }
 function cancel(){
  if(!drag.current)return
  drag.current=null
  settle(index)
 }
 useLayoutEffect(()=>{
  drag.current=null
  settle(index)
  window.addEventListener('blur',cancel)
  return ()=>{stop();window.removeEventListener('blur',cancel)}
 },[index,length])
 const events={
  'data-browse':'true',
  onPointerDown(e:PointerEvent<HTMLDivElement>){
   if(!e.isPrimary||e.button!==0)return
   moved.current=false
   if(!e.currentTarget.clientWidth)return
   if(!weighted)stop()
   const pitch=e.currentTarget.clientWidth/slots
   drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,time:e.timeStamp,velocity:0,pitch,locked:false,start:live.current}
   const target=(e.target as HTMLElement).closest('button')??e.currentTarget
   target.setPointerCapture(e.pointerId)
  },
  onPointerMove(e:PointerEvent<HTMLDivElement>){
   const d=drag.current
   if(!d||e.pointerId!==d.id)return
   const dx=d.x-e.clientX
   if(!d.locked){
    const axis=axisLock(dx,e.clientY-d.y)
    if(!axis)return
    moved.current=true
    if(axis==='y'){cancel();return}
    d.locked=true
   }
   if(e.timeStamp>d.time){
    d.velocity=(d.lastX-e.clientX)/(e.timeStamp-d.time)
    d.time=e.timeStamp;d.lastX=e.clientX
   }
   const unbounded=d.start+dx/d.pitch
   const next=Math.max(index-limit,Math.min(index+limit,unbounded))
   const place=damp(next,length,d.pitch)
   if(weighted)aim(notch(place),true)
   else display(place)
  },
  onPointerUp(e:PointerEvent<HTMLDivElement>){
   const d=drag.current
   if(d?.id!==e.pointerId)return
   drag.current=null
   const distance=d.start-index+(d.x-e.clientX)/d.pitch
   const step=d.locked?honorStep(distance,e.timeStamp-d.time<80?d.velocity:0,limit):0
   const next=bounded(index+step)
   if(next!==index)change(next)
   else settle(index)
  },
  onPointerCancel:cancel,onLostPointerCapture:cancel,
  onClickCapture(e:MouseEvent<HTMLDivElement>){
   if(moved.current&&e.detail){e.preventDefault();e.stopPropagation()}
   moved.current=false
  },
  onWheel(e:React.WheelEvent<HTMLDivElement>){
   if(e.ctrlKey||drag.current||Math.abs(e.deltaX)<1.35*Math.abs(e.deltaY))return
   const w=wheel.current
   if(e.timeStamp-w.last>170){w.amount=0;w.done=false}
   w.last=e.timeStamp
   w.amount+=e.deltaX
   if(!w.done&&Math.abs(w.amount)>32){
    const next=bounded(index+Math.sign(w.amount))
    if(next!==index)change(next)
    w.done=true
   }
  },
  onKeyDown(e:KeyboardEvent<HTMLDivElement>){
   const n=({ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:length-1} as Record<string,number>)[e.key]
   if(n==null)return
   e.preventDefault()
   change(bounded(n))
  }
 }
 return {position,sway,veil,lift,landings,events}
}
