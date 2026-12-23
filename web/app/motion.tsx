'use client'
import {useLayoutEffect,useRef,useState,type ReactNode,type RefObject} from 'react'

type Reading={views:number|null,likes:number|null}
export type Bar=Reading&{height:number,fill:number}
type Frame={progress:number,origin?:Bar[]}
const mix=(a:number,b:number,p:number)=>p===1?b:a+(b-a)*p
const count=(a:number|null|undefined,b:number|null,p:number)=>b==null?null:p===1||a===b?b:Math.floor(mix(a??0,b,p))

// Align posts from the newest end. Interpolate screen heights independently
// of counts, since two categories can have different vertical scales.
export function transitionBars(readings:Reading[],maximum:number,{progress,origin}:Frame):Bar[]{
 return readings.map(({views,likes},i)=>{
  const old=origin?.[origin.length-readings.length+i]
  return {
   views:count(old?.views,views,progress),
   likes:count(old?.likes,likes,progress),
   height:views==null?0:mix(old?.height??0,views/maximum,progress),
   fill:likes==null?0:mix(old?.fill??0,likes/maximum,progress)
  }
 })
}
type Props={
 run:number
 youtubeKind?:string
 readings:Reading[]
 panel:RefObject<HTMLElement|null>
 maximum:number
 selection:string|null
 children:(frame:{progress:number,bars:Bar[]})=>ReactNode
}

// The speed starts and ends at zero, with its peak a third of the way in.
export function ease(t:number){
 return t*t*(6+t*(-8+3*t))
}

export function PlotMotion({run,panel,maximum,selection,readings,youtubeKind,children}:Props){
 const [frame,setFrame]=useState<Frame>({progress:1})
 const last=useRef({run:0,maximum,youtubeKind})
 const visible=useRef<Bar[]>([])
 const bars=transitionBars(readings,maximum,frame)
 useLayoutEffect(()=>{
  const prior=last.current
  const enter=run!==prior.run
  const rescale=!enter&&prior.maximum!==maximum
  const switching=enter&&prior.run>0&&prior.youtubeKind&&youtubeKind&&prior.youtubeKind!==youtubeKind
  last.current={run,maximum,youtubeKind}
  const plot=panel.current?.querySelector('.pc-input,.curve')
  const origin=switching||rescale?visible.current:undefined
  function paint(progress:number){
   setFrame(progress===1?{progress}:{progress,origin})
  }
  if(!plot||!run||window.matchMedia('(prefers-reduced-motion: reduce)').matches||(!enter&&!rescale)){
   paint(1)
   return
  }
  const desktop=window.matchMedia('(min-width: 901px)').matches
  const duration=switching?560:enter?(desktop?900:740):420
  let previous:number|undefined,elapsed=0,request=0,deadline=0
  let inView=false,done=false
  function pause(){
   cancelAnimationFrame(request)
   window.clearTimeout(deadline)
   previous=undefined
  }
  function finish(){
   if(done)return
   done=true
   pause()
   paint(1)
  }
  function tick(now:number){
   if(done||document.hidden||!inView)return
   if(previous===undefined){
    // Start the clock on the first visible frame, never during startup.
    deadline=window.setTimeout(finish,3000)
   }else{
    // A single late frame shouldn't consume the entire transition.
    elapsed+=Math.min(duration/8,Math.max(0,now-previous))
   }
   previous=now
   if(elapsed>=duration){finish();return}
   paint(ease(elapsed/duration))
   request=requestAnimationFrame(tick)
  }
  function sync(){
   pause()
   if(!done&&inView&&!document.hidden)request=requestAnimationFrame(tick)
  }
  const observer=new IntersectionObserver(entries=>{
   const entry=entries[entries.length-1]
   inView=entry.isIntersecting&&entry.intersectionRatio>=.1
   sync()
  },{threshold:.1})
  paint(0)
  observer.observe(plot)
  document.addEventListener('visibilitychange',sync)
  return ()=>{
   done=true
   pause()
   observer.disconnect()
   document.removeEventListener('visibilitychange',sync)
  }
 },[run,panel,maximum,selection,youtubeKind])
 // Each new transition starts at the last committed frame, even on quick taps.
 useLayoutEffect(()=>{visible.current=bars})
 return children({progress:frame.progress,bars})
}
