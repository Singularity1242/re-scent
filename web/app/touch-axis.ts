'use client'
import {useLayoutEffect,type RefObject} from 'react'
import {axisLock,plotThreshold} from '@/lib/pulse/scroll'

export const isPlotControl=(target:EventTarget|null)=>target instanceof Element&&!!target.closest('button,a,input,select,textarea,summary,.monthPicker,.switch')

// iOS can hand an ongoing diagonal gesture back to the page. Cancel native
// scrolling only after a single-finger sideways drag, never for pinch or tap.
export function useTouchAxis(ref:RefObject<HTMLElement|null>,enabled=true,plotOnly=false){
 useLayoutEffect(()=>{
  const node=ref.current
  if(!node||!enabled)return
  let start:Touch|undefined,axis:ReturnType<typeof axisLock>=null
  let threshold=5
  function begin(e:TouchEvent){
   const card=node!.hasAttribute('data-plot-card')
   threshold=card?plotThreshold('touch'):5
   if(card&&isPlotControl(e.target)){start=undefined;return}
   start=e.touches.length===1&&(!plotOnly||(e.target as Element).closest('[data-browse]'))&&!(e.target as Element).closest('.monthPopover,input,select')?e.touches[0]:undefined
   axis=null
  }
  function move(e:TouchEvent){
   if(!start||e.touches.length!==1||e.touches[0].identifier!==start.identifier)return
   const t=e.touches[0]
   axis??=axisLock(t.clientX-start.clientX,t.clientY-start.clientY,threshold)
   if(axis==='x'&&e.cancelable)e.preventDefault()
  }
  node.addEventListener('touchstart',begin,{passive:true})
  node.addEventListener('touchmove',move,{passive:false})
  return ()=>{
   node.removeEventListener('touchstart',begin)
   node.removeEventListener('touchmove',move)
  }
 },[ref,enabled,plotOnly])
}
