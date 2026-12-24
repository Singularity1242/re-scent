'use client'
import {memo,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {centerFrame,columns,stillView,tileSize} from '@/lib/pulse/honor-gallery'

// Consecutive wins can share a trophy. Share the decoded image but keep
// the draw surface and viewing angle local to each occurrence.
type Texture={image:HTMLImageElement,ready:Promise<void>,users:number}
const textures=new Map<string,Texture>()
function acquire(model:string){
 let texture=textures.get(model)
 if(!texture){
  const image=new Image()
  image.src='awards/'+model+'-turn.webp?v=close53'
  texture={image,ready:image.decode(),users:0}
  textures.set(model,texture)
 }
 texture.users++
 return texture
}
function release(model:string,texture:Texture){
 if(--texture.users===0)textures.delete(model)
}

export default memo(function HonorModel({model,frame}:{model:string,frame:number}){
 const surface=useRef<HTMLCanvasElement>(null)
 const [sheet,setSheet]=useState<HTMLImageElement|null>(null)
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)')
  let active:Texture|undefined
  function unload(){
   if(active)release(model,active)
   active=undefined
  }
  function load(){
   unload()
   setSheet(null)
   if(media.matches)return
   const next=active=acquire(model)
   next.ready.then(()=>{
    if(active===next)setSheet(next.image)
   }).catch(()=>{}) // Keep the angle-specific stills on a slow or failed decode.
  }
  load()
  media.addEventListener('change',load)
  return ()=>{unload();media.removeEventListener('change',load)}
 },[model])
 useLayoutEffect(()=>{
  const canvas=surface.current
  if(!canvas)return
  // Each resting pose is independent of canvas, motion settings and
  // sheet availability. The middle still retains the full resolution.
  if(!sheet||frame===centerFrame){delete canvas.dataset.frame;return}
  const ctx=canvas.getContext('2d')
  if(!ctx){delete canvas.dataset.frame;return}
  // Blend neighbouring views, so a slow turn glides instead of ticking.
  const first=Math.floor(frame),part=Math.min(1,Math.max(0,(frame-first-.5)/.36+.5))
  const draw=(n:number)=>ctx.drawImage(sheet,(n%columns)*tileSize,Math.floor(n/columns)*tileSize,tileSize,tileSize,0,0,tileSize,tileSize)
  ctx.clearRect(0,0,tileSize,tileSize)
  ctx.globalAlpha=1
  draw(part>.5?first+1:first)
  if(part>.01&&part<.99){ctx.globalAlpha=part>.5?1-part:part;draw(part>.5?first:first+1)}
  canvas.dataset.frame=String(frame)
 },[sheet,frame])
 const face=stillView(frame)
 // The sharp still takes over gradually near the centre.
 const off=Math.abs(frame-centerFrame),soft=Math.min(1,off/1.6)
 return <>
  <canvas ref={surface} width={tileSize} height={tileSize} aria-hidden="true" data-over={off<1.6||undefined} style={{opacity:soft}}/>
  {(['center','left','right'] as const).map(view=>{
   const size=view==='center'?768:tileSize
   const suffix=view==='center'?'':'-'+view
   return <img key={view} data-visible={view===face||undefined}
    src={'awards/'+model+suffix+'.webp?v=close53'} alt="" draggable={false} width={size} height={size}/>
  })}
 </>
})
