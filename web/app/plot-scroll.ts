'use client'
import {useRef,useLayoutEffect,useState,type PointerEvent,type RefObject} from 'react'
import {pullsMascot,scrubPosition,plotGeometry,snap,damp,nearest,axisLock,isPlotTap,plotThreshold,prominence,edgeTurn,edgeSpring,endDirection,type Direction} from '@/lib/pulse/scroll'

import {handoff,homeDuration,homeProgress} from '@/lib/pulse/remine'
import {isPlotControl} from './touch-axis'

// The card owns pointer capture, including its padding, legend and totals.
// Only the active graph measures its scale and repaints during a drag.
type PlotEvents=ReturnType<typeof usePlotScroll>['handling']
export function usePlotPanel(){
 const events=useRef<PlotEvents|null>(null)
 const bind={
  'data-plot-card':'true','data-browse':'true',
  onPointerDown:(e:PointerEvent<HTMLElement>)=>events.current?.onPointerDown(e),
  onPointerMove:(e:PointerEvent<HTMLElement>)=>events.current?.onPointerMove(e),
  onPointerUp:(e:PointerEvent<HTMLElement>)=>events.current?.onPointerUp(e),
  onPointerCancel:(e:PointerEvent<HTMLElement>)=>events.current?.onPointerCancel(e),
  onLostPointerCapture:(e:PointerEvent<HTMLElement>)=>events.current?.onLostPointerCapture(e)
 }
 return {events,bind}
}

export type Paging={turn:(d:Direction)=>boolean,canTurn:(d:Direction)=>boolean}
export type BrowseProps={events:RefObject<PlotEvents|null>,focused:boolean,paging:Paging,overview:boolean,showOverview:()=>void}
type Drag={id:number,x:number,y:number,start:number,origin:number,from:number,armed:Direction|0,
 grab:boolean,direct:boolean,prev:number,time:number,v:number,active:boolean,position:number,shift:number}
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function usePlotScroll(n:number,selected:number,select:(i:number)=>void,span:number,focused:boolean,paging:Paging,overview=false,onTap?:()=>void,overviewOrigin?:number){
 const {pitch,mid}=plotGeometry(span,n)
 const target=focused?selected:mid
 const [frame,setFrame]=useState<{center:number,cursor:number,dragging:boolean,home?:number}|null>(null)
 const drag=useRef<Drag|null>(null)
 const armed=useRef<Direction|0>(0)
 const center=frame?.center??target
 const cursor=frame?.cursor??selected
 const wasOverview=useRef(overview)
 const marker=useRef(selected)
 const live=useRef(target),anim=useRef(0)
 const travel=Math.max(20,pitch)
 function paint(v:number,pos:number,home?:number){
  live.current=v
  marker.current=Math.max(0,Math.min(n-1,pos))
  setFrame({center:v,cursor:marker.current,dragging:!!drag.current?.active,home})
 }
 function stop(){cancelAnimationFrame(anim.current)}
 function settle(to:number,toMarker=selected,edge:Direction|0=0,returning=false){
  stop()
  const from=live.current,old=marker.current
  const distance=Math.max(Math.abs(from-to),Math.abs(old-toMarker))*pitch
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
  if(!returning&&((!edge&&distance<.15)||motion.matches)){
   live.current=to;marker.current=toMarker;setFrame(null);return
  }
  paint(from,old,returning?0:undefined)
  const began=performance.now()
  let prev=began,elapsed=0
  const duration=returning?homeDuration:edge?290:Math.min(330,195+distance*.4)
  const tick=(now:number)=>{
   // Do not skip across the entire chart after a long frame on a busy phone.
   if(returning){
    elapsed+=Math.max(0,Math.min(32,now-prev))
    prev=now
   }
   const t=Math.max(0,Math.min(1,(returning?elapsed:now-began)/duration))
   if(t===1||(!returning&&motion.matches)){live.current=to;marker.current=toMarker;setFrame(null);return}
   // Use one continuous clock for the curve and the mascot.
   const k=returning?homeProgress(elapsed):1-(1-t)**3
   const pos=returning?(elapsed<handoff?old:toMarker):old+(toMarker-old)*k
   paint(from+(to-from)*k+edge*edgeSpring(t)/pitch,pos,returning?elapsed:undefined)
   anim.current=requestAnimationFrame(tick)
  }
  anim.current=requestAnimationFrame(tick)
 }
 useLayoutEffect(()=>{
  if(overview||(!focused&&n>1)||armed.current&&endDirection(selected,n,-armed.current)!==armed.current)armed.current=0
  // A first tap on the latest day still deserves the return even at rest.
  // Mounts and resizes in month view should never replay it.
  const returning=overview&&!wasOverview.current&&overviewOrigin!==undefined&&n>0
  wasOverview.current=overview
  if(!drag.current?.active)settle(target,selected,armed.current,returning)
 },[target,n,span,focused,selected,overview])
 useLayoutEffect(()=>stop,[])
 // Keep the overview in place until a real horizontal drag. Ease the
 // selected record to the centre without skipping to the middle record.
 function follow(g:Drag){
  if(!g.shift||reduced()){g.shift=0;return}
  const initial=g.shift,began=performance.now()
  const searchDrag=overviewOrigin!==undefined
  const tick=(now:number)=>{
   if(drag.current!==g)return
   const t=Math.max(0,Math.min(1,(now-began)/(searchDrag?245:185)))
   g.shift=initial*(searchDrag?1-t*t*(3-2*t):(1-t)**3)
   paint(g.position+g.shift,g.position)
   if(t<1)anim.current=requestAnimationFrame(tick)
  }
  anim.current=requestAnimationFrame(tick)
 }
 const cx=(i:number)=>span/2+(i-center)*pitch
 // Pointer capture can be lost to the OS, a tab switch or another finger.
 // Resolve the last visible record instead of leaving a fractional frame.
 function finishInterrupted(id?:number){
  const g=drag.current
  if(!g||(id!==undefined&&g.id!==id))return
  drag.current=null
  if(!g.active)return
  const index=nearest(g.position,n)
  if(n)select(index)
  settle(index,index)
 }
 useLayoutEffect(()=>{
  const blur=()=>finishInterrupted()
  window.addEventListener('blur',blur)
  return ()=>window.removeEventListener('blur',blur)
 },[n,span,select])
 const handling={
  'data-browse':'true',
  onPointerDown(e:PointerEvent<HTMLElement>){
   if(!e.isPrimary){if(e.pointerType==='touch')finishInterrupted();return}
   if(e.button!==0||isPlotControl(e.target))return
   const el=e.currentTarget
   const x=e.clientX-el.getBoundingClientRect().left-el.clientWidth/2
   if(!onTap&&Math.abs(x)>span/2+9)return
   drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,start:selected,origin:live.current,from:selected,
    grab:e.target instanceof Element&&e.target.hasAttribute('data-remine-handle'),direct:false,
    armed:armed.current,prev:e.clientX,time:e.timeStamp,v:0,active:false,position:selected,shift:0}
   el.setPointerCapture(e.pointerId)
  },
  onPointerMove(e:PointerEvent<HTMLElement>){
   const g=drag.current
   if(!g||e.pointerId!==g.id)return
   const dx=e.clientX-g.x,dy=e.clientY-g.y
   if(!g.active){
    const axis=axisLock(dx,dy,plotThreshold(e.pointerType))
    if(!axis)return
    if(axis==='y'){drag.current=null;return}
    stop();g.active=true
    armed.current=0
    g.origin=live.current
    // Search starts at the visible mascot. Other overviews pan from the midpoint.
    g.from=overview?(frame?.home!=null?marker.current:overviewOrigin??mid):g.armed?g.start:focused&&Math.abs(g.origin-g.start)<.5?g.origin:g.start
    g.direct=overviewOrigin!==undefined&&pullsMascot(g.grab,focused,g.from,n,dx)
    if(!g.direct){
     g.shift=g.origin-g.from
     follow(g)
    }
   }
   if(g.direct){
    const {day,center}=scrubPosition(g.from,dx,pitch,g.origin,n)
    g.position=day
    paint(center,day)
    const i=nearest(day,n)
    if(i!==selected||!focused)select(i)
    return
   }
   if(e.timeStamp>g.time){
    g.v=(e.clientX-g.prev)/(e.timeStamp-g.time)
    g.prev=e.clientX;g.time=e.timeStamp
   }
   const raw=g.from-dx/travel
   // Let the edge resist in screen pixels even on a densely populated month.
   const bound=Math.max(0,Math.min(Math.max(n-1,0),raw))
   const opening=!!g.armed&&g.armed*dx<0&&paging.canTurn(g.armed)
   g.position=damp(bound+(raw-bound)*travel/pitch,Math.max(1,n),pitch,opening)
   paint(g.position+g.shift,g.position)
   const i=nearest(g.position,n)
   if(n&&(i!==selected||!focused))select(i)
  },
  onPointerUp(e:PointerEvent<HTMLElement>){
   const g=drag.current
   if(!g||e.pointerId!==g.id)return
   drag.current=null
   const dx=e.clientX-g.x,dy=e.clientY-g.y
   if(!g.active){
    if(isPlotTap(dx,dy,plotThreshold(e.pointerType))&&onTap){armed.current=0;onTap()}
    return
   }
   stop()
   if(g.direct){
    const day=nearest(g.position,n)
    select(day)
    settle(day,day)
    return
   }
   if(g.armed&&edgeTurn(g.armed,g.start,n,dx,dy)&&paging.turn(g.armed))return
   const raw=g.from-dx/travel
   const index=snap(raw,Math.max(1,n),travel,e.timeStamp-g.time<75?g.v:0)
   if(n)select(index)
   armed.current=endDirection(index,n,dx)
   settle(index,index,armed.current)
  },
  onPointerCancel(e:PointerEvent<HTMLElement>){finishInterrupted(e.pointerId)},
  onLostPointerCapture(e:PointerEvent<HTMLElement>){finishInterrupted(e.pointerId)}
 }
 return {cx,center,cursor,dragging:!!frame?.dragging,home:frame?.home,emphasis:(i:number)=>focused?prominence(i-center):0,pitch,handling,zoomed:focused||frame!=null}
}
