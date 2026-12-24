import {memo} from 'react'

// Steady pseudo-random numbers, so a letter always leaves and returns the same way.
const at=(n:number)=>{const v=Math.sin(n*127.1+31.7)*43758.5453;return v-Math.floor(v)}

/** Text that can come apart into drifting letters. The parent sets --gone from 0 to 1. */
export const Letters=memo(function Letters({text}:{text:string}){
 let n=0
 return <>{text.split(/(\s+)/).map((word,w)=>/^\s*$/.test(word)?word:
  <span className="word" key={w}>{[...word].map((c,i)=>{
   const k=++n
   return <span className="letter" key={i} style={{'--x':((at(k)-.5)*2.6).toFixed(2)+'em','--y':(-.35-at(k+50)*1.5).toFixed(2)+'em',
    '--r':((at(k+90)-.5)*50).toFixed(0)+'deg','--late':(at(k+130)*.45).toFixed(2)} as React.CSSProperties}>{c}</span>
  })}</span>)}</>
})

/** Motes of light that show only while something is coming apart or together. */
export const Dust=memo(function Dust({count=26}:{count?:number}){
 return <span className="dust" aria-hidden="true">{Array.from({length:count},(_,i)=>
  <i key={i} style={{left:(4+at(i+200)*92).toFixed(1)+'%',top:(at(i+260)*100).toFixed(1)+'%','--s':(2+at(i+320)*4.5).toFixed(1)+'px',
   '--x':((at(i+380)-.5)*70).toFixed(0)+'px','--y':(-14-at(i+440)*52).toFixed(0)+'px'} as React.CSSProperties}/>)}</span>
})
