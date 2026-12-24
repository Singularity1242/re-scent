import {memo} from 'react'

// Steady pseudo-random numbers, so the flecks keep their places.
const at=(n:number)=>{const v=Math.sin(n*127.1+31.7)*43758.5453;return v-Math.floor(v)}

/** Flecks of light that flutter up where the words are being lost. The parent
    sets --quick from 0 to 1; each fleck leaves as the edge passes under it. */
const Flecks=memo(function Flecks({count=22}:{count?:number}){
 return <span className="flecks" aria-hidden="true">{Array.from({length:count},(_,i)=>{
  const x=(i+at(i+200))/count
  return <i key={i} style={{left:(x*100).toFixed(1)+'%',top:(18+at(i+260)*72).toFixed(1)+'%','--from':(x*.62).toFixed(3),
   '--s':(3.5+at(i+320)*5).toFixed(1)+'px','--x':(6+(at(i+380)-.35)*26).toFixed(0)+'px','--y':(-10-at(i+440)*30).toFixed(0)+'px',
   '--r':((at(i+500)-.5)*150).toFixed(0)+'deg','--beat':(.24+at(i+560)*.2).toFixed(2)+'s'} as React.CSSProperties}/>
 })}</span>
})

export function Quote({quote,note,quick}:{quote:string,note:string,quick:number}){
 return <span className="honorFact" data-whole={quick<.004||undefined} style={{'--quick':quick.toFixed(3)} as React.CSSProperties}>
  <span className="words"><q lang="ko" translate="no">“{quote}”</q><small>{note}</small></span>
  <Flecks/>
 </span>
}
