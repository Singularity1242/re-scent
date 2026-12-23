'use client'
import {useState} from 'react'
import {useLocale} from './locale'
import {TRACKING_START} from '@/lib/pulse/history'

// Source centres on the sprite sheet. Keep LIV and MAY next to one another
// and allow the wider hairstyles to clear their neighbours in either row.
const slots=[
 {name:'WONI',  x:234, toy:235, position:190},
 {name:'MINAMI',x:996, toy:984, position:616},
 {name:'ZENA',  x:1745,toy:1742,position:1044},
 {name:'LIV',   x:608, toy:610, position:1448},
 {name:'MAY',   x:1372,toy:1363,position:1812},
]

export default function Lineup(){
 const {t}=useLocale()
 const [pets,toggle]=useState(false)
 const height=pets?315:460
 const change=pets?t('切换到成员','Show members','멤버 보기','メンバーを表示'):t('切换到玩偶','Show mascots','캐릭터 보기','マスコットを表示')
 return <small className="eventNote">
  <span>{t('记录始于','Recording since','기록 시작','記録開始')}</span>
  <button type="button" className="lineup" aria-label={change} title={change} onClick={()=>toggle(v=>!v)}>
   <svg aria-hidden="true" viewBox={`0 0 2000 ${height}`} width="100%">
    <image className="lineup-glow" href={pets?"toy-glow.webp":"member-glow.webp"} x="-150" y="-150" width="2300" height={height+300} preserveAspectRatio="none"/>
    {slots.map(({name,x,toy,position})=>
     <svg key={name} x={position-186} width="372" height={height} overflow="hidden"
          viewBox={`${(pets?toy:x)-186} ${pets?478:0} 372 ${height}`}>
      <image href="rescene-pixel.webp?v=5" width="1983" height="793"/>
     </svg>
    )}
   </svg>
  </button>
  <time dateTime={TRACKING_START}>{TRACKING_START.replaceAll('-','/')}</time>
 </small>
}
