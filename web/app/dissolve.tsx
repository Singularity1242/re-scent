import {memo} from 'react'

// Steady pseudo-random numbers, so the motes keep their places.
const at=(n:number)=>{const v=Math.sin(n*127.1+31.7)*43758.5453;return v-Math.floor(v)}

/** Motes of light that show only while the words are fading. The parent sets --gone from 0 to 1. */
export const Dust=memo(function Dust({count=9}:{count?:number}){
 return <span className="dust" aria-hidden="true">{Array.from({length:count},(_,i)=>
  <i key={i} style={{left:(4+at(i+200)*92).toFixed(1)+'%',top:(at(i+260)*100).toFixed(1)+'%','--s':(1.5+at(i+320)*2.5).toFixed(1)+'px',
   '--x':((at(i+380)-.5)*12).toFixed(0)+'px','--y':(-3-at(i+440)*11).toFixed(0)+'px'} as React.CSSProperties}/>)}</span>
})
