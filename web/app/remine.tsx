'use client'
import {useId,useLayoutEffect,useRef,useState} from 'react'
import type {XY} from '@/lib/pulse/curve'
import {advance,blink,returnFrame,type Origin,landing,movingPose,resting,spriteOrigin,tile,type Pose,type Step} from '@/lib/pulse/remine'

type Props={dragging:boolean,index:number,at?:(day:number)=>XY,pitch:number,point:XY,segment?:string,
 overview:boolean,home?:number,origin?:Origin}

export default function Remine({dragging,index,at,pitch,point,segment,overview,home,origin}:Props){
 const maskId='remine'+useId().replace(/[^a-zA-Z0-9]/g,'')
 const previous=useRef({segment,overview})
 const [pose,display]=useState(resting)
 const anchor=useRef(index)
 const stride=useRef<Step|undefined>(undefined)
 const beat=useRef(0)
 const stop=useRef(0)
 const reduced=useRef(false)
 useLayoutEffect(()=>{
  const media=window.matchMedia('(prefers-reduced-motion: reduce)')
  function cancel(){
   window.clearTimeout(beat.current)
   window.clearTimeout(stop.current)
   stride.current=undefined
  }
  function reset(){
   cancel()
   reduced.current=media.matches
   display(resting)
  }
  reset()
  media.addEventListener('change',reset)
  return ()=>{media.removeEventListener('change',reset);cancel()}
 },[])
 useLayoutEffect(()=>{
  const switched=previous.current.segment!==segment
  const changed=switched||previous.current.overview!==overview
  if(changed){
   previous.current={segment,overview}
   window.clearTimeout(beat.current)
   window.clearTimeout(stop.current)
   stride.current=undefined
   display(resting)
  }
  // Preserve the last visible anchor for the first step out of month view.
  if(switched||!at||overview){anchor.current=index;return}
  // Reduced motion follows the pointer only. No landing or blink timers.
  if(reduced.current&&!dragging){
   anchor.current=index
   stride.current=undefined
   display(resting)
   return
  }
  const prev=stride.current,now=performance.now()
  const next=advance(prev,anchor.current,index,pitch,at,now)
  if(!next||prev===next)return
  stride.current=next
  anchor.current=next.at
  if(reduced.current){display(movingPose(next,false));return}
  window.clearTimeout(beat.current)
  window.clearTimeout(stop.current)
  const remaining=next.lastFrame+55-now
  const moving=movingPose(next,remaining>0)
  display(p=>p.frame===moving.frame&&p.offset===moving.offset?p:moving)
  if(next.transition!==undefined&&remaining>0){
   beat.current=window.setTimeout(()=>display(movingPose(next,false)),remaining)
  }
  stop.current=window.setTimeout(()=>{
   stride.current=undefined
   const frames=landing(next)
   function play(i:number){
    display(frames[i])
    if(i+1<frames.length)beat.current=window.setTimeout(()=>play(i+1),90)
    else beat.current=window.setTimeout(()=>{
     display(blink)
     beat.current=window.setTimeout(()=>display(resting),105)
    },650)
   }
   play(0)
  },145)
 },[index,at,pitch,segment,overview,dragging])
 // Leave the atlas mounted throughout, even during the brief hidden handoff.
 // A drag cancels the plot clock and restores normal walking immediately.
 const returning=overview&&home!=null?returnFrame(home,point,origin):undefined
 return <g aria-hidden="true" pointerEvents="none">
  {!returning&&<rect data-remine-handle="" x={point.x-21} y={point.y-31} width={42} height={42} fill="transparent" pointerEvents="all" style={{cursor:"grab"}}/>}
  <defs><clipPath id={maskId} clipPathUnits="userSpaceOnUse"><path d={returning?.clip}/></clipPath></defs>
  <g clipPath={returning?.clip?'url(#'+maskId+')':undefined} visibility={returning?.hidden?'hidden':undefined}>
   <RemineFrame point={returning?.point??point} pose={returning?.pose??(overview?resting:pose)}/>
  </g>
  {returning?.paws?.map(p=><Paw key={p.side} {...p}/>)}
 </g>
}

function Paw({x,y,side,opening}:XY & {side:number,opening:number}){
 if(opening<.14)return null
 const tiny=opening<.35,small=opening<.68
 const width=tiny?3:small?4:5
 return <g shapeRendering="crispEdges" transform={`translate(${Math.round(x*2)/2-width/2} ${Math.round(y*2)/2-(tiny?3:4)})`}>
  <path fill="#0b080b" d={tiny?'M1 0h1v1h1v1H2v1H1V2H0V1h1Z':small?'M1 0h2v1h1v2H3v1H1V3H0V1h1Z':'M1 0h3v1h1v2H4v1H1V3H0V1h1Z'}/>
  <rect x={1} y={1} width={width-2} height={tiny?1:2} fill="#fff2dd"/>
  {!tiny&&<path fill="#f2d4bf" d={small||side>0?'M1 2h1v1H1Z':'M1 2h1v1H1ZM3 2h1v1H3Z'}/>}
 </g>
}

function RemineFrame({pose,point}:{pose:Pose,point:XY}){
 const {frame}=pose
 const {x,y}=spriteOrigin(pose,point)
 const view=[frame%10*tile,Math.floor(frame/10)*tile,tile,tile].join(' ')
 // Only the pixel art snaps to the pixel grid. Preserve exact chart coordinates.
 return <svg aria-hidden="true" pointerEvents="none" className="remine"
  x={x} y={y}
  width={tile} height={tile} viewBox={view} overflow="hidden">
  <image href="remine-steps.png" width={10*tile} height={10*tile} style={{imageRendering:'pixelated'}}/>
 </svg>
}
