'use client'
import {useMemo,useRef} from 'react'
import {Trophy,Music2,Landmark} from 'lucide-react'
import type {HonorTitles,HonorEntry} from '@/lib/pulse/honor-titles'
import {honorTimeline,honorYears} from '@/lib/pulse/honor-stats'
import {captionPose,quotePose,type Quote,galleryPitch,galleryPose,honorFit} from '@/lib/pulse/honor-gallery'
import {useLocale} from './locale'
import {useHonorSwipe} from './honor-swipe'
import {useTouchAxis} from './touch-axis'
import {Dust} from './dissolve'
import HonorModel from './honor-model'
import './honors.css'

export type HonorProps={years:HonorTitles}
type Props=HonorProps&{year:string,selected?:string|null,onChange:(year:string,id:string)=>void}
type TimelineProps=Pick<Props,'year'|'onChange'>&{timeline:ReturnType<typeof honorTimeline>}

// Still points of light around the trophy: x %, y %, size.
const glints=[[27,33,34],[33,71,20],[69,29,22],[74,55,40],[13,30,14],[86,74,16]]

function useHonorLabels(){
 const {t}=useLocale()
 const localized=(names:string[])=>names.length===1?names[0]:t(names[0],names[1],names[2],names[3])
 const context=(e:HonorEntry)=>localized(e.name)+(e.category==='song'?' · '+t('一位','No. 1','1위','1位'):'')
 const prize=(e:HonorEntry)=>localized(e.title)
 return {context,prize}
}

export default function Honors({years,year,selected=null,onChange}:Props){
 const {t}=useLocale()
 const panel=useRef<HTMLElement>(null)
 useTouchAxis(panel,true,true)
 const label=t('奖项与成就','Awards & honors','수상 및 위촉','受賞・就任歴')
 const yearsList=honorYears(years)
 const timeline=useMemo(()=>honorTimeline(years,year,selected),[years,year,selected])
 const {total}=timeline
 const press=useRef<{x:number,y:number}|null>(null)
 function chooseYear(y:string){
  if(year===y)return
  const next=honorTimeline(years,y,null).current
  if(next)onChange(y,next.key)
 }
 const yearLabel=t('选择年份','Choose year','연도 선택','年を選択')
 return <>
 <section id="honors" className="panel mainpanel honorPanel" ref={panel} aria-label={label}>
  <div className="heading">
   <div className="honorSummary">
    <h1>{label}</h1>
    <span className="honorTotal" aria-live="polite" aria-atomic="true">
     {t(year+' 年共 '+total+' 项',total+(total===1?' entry in ':' entries in ')+year,year+'년 총 '+total+'건',year+'年 計'+total+'件')}
    </span>
   </div>
   <div className="switch honorYears" role="group" aria-label={yearLabel}
    onPointerDown={e=>{press.current={x:e.clientX,y:e.clientY}}}
    onClickCapture={e=>{
     const start=press.current
     press.current=null
     if(e.detail&&start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>8)e.stopPropagation()
    }}>
    {yearsList.map(y=><button type="button" key={y} aria-pressed={year===y} onClick={()=>chooseYear(y)}>{y}</button>)}
   </div>
  </div>
  <YearGallery key={year} timeline={timeline} year={year} onChange={onChange} label={label}/>
 </section>
 <HonorLedger timeline={timeline} year={year} onChange={onChange}/>
 </>
}

function YearGallery({timeline,year,onChange,label}:TimelineProps&{label:string}){
 const {t,month}=useLocale()
 const {context,prize}=useHonorLabels()
 const {entries,months,index,monthIndex,current}=timeline
 function jump(i:number){
  if(!entries[i]||index===i)return
  onChange(year,entries[i].key)
 }
 function chooseMonth(i:number){
  if(i!==monthIndex&&months[i])onChange(year,months[i])
 }
 const rail=useHonorSwipe(monthIndex,months.length,chooseMonth,5,4)
 const deck=useHonorSwipe(index,entries.length,jump,1/galleryPitch,1,true)
 const quote=useRef<Quote>({near:index,off:0,gone:0})
 if(!current)return null
 const date=current.date.replaceAll('-','.')
 const words=captionPose(deck.position,entries.length)
 const shown=entries[words.near]
 const gone=Math.max(words.gone,1-deck.veil)
 quote.current=quotePose(quote.current,words.near,words.off)
 const quick=Math.max(quote.current.gone,1-deck.veil)
 const dateMonth=current.month.replace('-','.')
 return <>
  <div className="honorShowcase" {...deck.events} role="slider" tabIndex={0}
   aria-label={label} aria-valuemin={1} aria-valuemax={entries.length} aria-valuenow={index+1}
   aria-valuetext={date+' · '+context(current)+' · '+prize(current)}>
   <div className="honorStage" style={{...{'--sway':deck.sway.toFixed(2),'--lift':deck.lift.toFixed(3)}}}>
    {deck.landings>0&&<span className="honorRing" key={deck.landings} aria-hidden="true"/>}
    {entries.map((entry,i)=>{
     const distance=i-deck.position
     if(Math.abs(distance)>1.45)return null
     const pose=galleryPose(distance,entry.model)
     const [fit,drop]=honorFit[entry.model]??[.95,0]
     return <button type="button" tabIndex={-1} key={entry.key} aria-label={context(entry)+' · '+prize(entry)}
      className="honorItem" data-model={entry.model} aria-pressed={i===index} onClick={()=>jump(i)}
      style={{...{'--art-offset':pose.shift+'%','--art-drop':drop+'%','--fit':fit},left:pose.x+'%',top:pose.y+'%',transform:distance===0?'none':'scale('+pose.scale+')',
       opacity:pose.opacity*deck.veil,zIndex:pose.layer,pointerEvents:i!==index&&pose.opacity>.4?'auto':'none',
       filter:distance===0&&deck.veil===1?'none':'brightness('+(pose.brightness+(1-deck.veil)*.7).toFixed(3)+') blur(min('+(pose.blur*1.02+(1-deck.veil)*4).toFixed(3)+'cqw,'+(pose.blur*4.6+(1-deck.veil)*18).toFixed(2)+'px))'}}>
      <span className="honorBody">
       <HonorModel model={entry.model} frame={pose.frame}/>
      </span>
     </button>
    })}
    <div className="honorGlints" aria-hidden="true">
     {glints.map(([x,y,size])=><i key={x} style={{...{'--s':size+'px'},left:x+'%',top:y+'%'}}/>)}
    </div>
   </div>
   <div className="honorCaption" style={{...{'--gone':gone.toFixed(3),'--quick':quick.toFixed(3),'--sway':deck.sway.toFixed(2)}}} data-whole={gone<.004&&quick<.004||undefined}>
    <strong translate={shown.category==='song'?'no':undefined}>{prize(shown)}</strong>
    <div className="honorWhen"><time dateTime={shown.date}>{shown.date.replaceAll('-','.')}</time><span>{context(shown)}</span></div>
    <div className="honorFactSlot" data-open={shown.fact?true:undefined}>
     {shown.fact&&<figure className="honorFact">
      <blockquote lang="ko" translate="no"><span>“{shown.fact.quote}”</span><Dust/></blockquote>
      <figcaption>{t(shown.fact.note[0],shown.fact.note[1],shown.fact.note[2],shown.fact.note[3])}</figcaption>
     </figure>}
    </div>
   </div>
  </div>
  <div className="honorMonths" {...rail.events} role="slider" tabIndex={0}
   aria-label={t('有记录的月份','Months with entries','기록이 있는 달','記録のある月')}
   aria-valuemin={1} aria-valuemax={months.length} aria-valuenow={monthIndex+1} aria-valuetext={dateMonth}>
   {months.map((m,i)=>{
    const d=i-rail.position
    return <button key={m} tabIndex={-1} type="button" aria-pressed={i===monthIndex} onClick={()=>chooseMonth(i)}
     style={{left:(50+20*d)+'%',transform:'translateX(-50%) scale('+(1+.14*Math.max(0,1-Math.abs(d)))+')'}}>
     <b>{month(m)}</b>
    </button>
   })}
  </div>
 </>
}

function HonorLedger({timeline,year,onChange}:TimelineProps){
 const {t}=useLocale()
 const {context,prize}=useHonorLabels()
 const {current,monthEntries}=timeline
 if(!current)return null
 const dateMonth=current.month.replace('-','.')
 return <section className="panel records honorLedger">
  <div className="rowheading">
   <h2>{dateMonth} <span>{t(monthEntries.length+' 项',monthEntries.length+(monthEntries.length===1?' entry':' entries'),monthEntries.length+'건',monthEntries.length+'件')}</span></h2>
  </div>
  <ol key={current.month}>
   {monthEntries.map(e=>{
    const Icon=e.category==='song'?Music2:e.category==='award'?Trophy:Landmark
    return <li key={e.key}>
     <button type="button" aria-pressed={e===current} onClick={()=>onChange(year,e.key)}>
      <time dateTime={e.date}>{e.date.slice(5).replace('-','/')}</time>
      <Icon size={16} strokeWidth={1.9} aria-hidden="true"/>
      <span><b translate={e.category==='song'?'no':undefined}>{prize(e)}</b><small>{context(e)}</small></span>
     </button>
    </li>
   })}
  </ol>
 </section>
}
