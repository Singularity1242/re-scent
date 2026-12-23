'use client'
import {useLayoutEffect,useRef,useState} from 'react'

// CSS allocates space after the title, metrics, legend and notes have wrapped.
// Measure that space, not the SVG, so changing the drawing cannot resize its host.
export function useChartFrame(enabled=true){
 const ref=useRef<HTMLDivElement>(null)
 const [{width,height},setSize]=useState({width:330,height:0})
 useLayoutEffect(()=>{
  const el=ref.current
  if(!el||!enabled)return
  function update(){
   if(!el)return
   const width=el.clientWidth,height=el.clientHeight
   if(width>0&&height>0)setSize(old=>old.width===width&&old.height===height?old:{width,height})
  }
  update()
  // Recheck once after inserting a new card, including engines that defer
  // the initial grid layout. Subsequent size changes use the observer.
  const frame=requestAnimationFrame(update)
  const observer=new ResizeObserver(update)
  observer.observe(el,{box:'border-box'})
  return ()=>{cancelAnimationFrame(frame);observer.disconnect()}
 },[enabled])
 const small=width<480
 return {ref,width,height,small,left:small?8:44,right:small?46:54,top:28,footer:34}
}
