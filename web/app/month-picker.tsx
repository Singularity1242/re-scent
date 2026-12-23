'use client'
import {useEffect,useId,useLayoutEffect,useRef,useState,type KeyboardEvent} from 'react'
import {CalendarDays,ChevronDown} from 'lucide-react'
import {useLocale} from './locale'
import './month-picker.css'

type Props={available?:string[],month:string,first:string,last:string,onChange:(iso:string)=>void,yearOnly?:boolean}
const isoMonth=(year:number,n:number)=>year+'-'+String(n).padStart(2,'0')
export default function MonthPicker({month,first,last,onChange,available,yearOnly=false}:Props){
 const {t,month:monthName}=useLocale()
 const root=useRef<HTMLDivElement>(null)
 const trigger=useRef<HTMLButtonElement>(null)
 const popover=useRef<HTMLDivElement>(null)
 const id=useId()
 const [year,browse]=useState<number|null>(null)
 const open=year!==null
 const label=yearOnly?t('选择年份','Choose year','연도 선택','年を選択'):t('选择月份','Choose month','월 선택','月を選択')
 const display=yearOnly?month.slice(0,4):month.replace('-','.')
 const byYear=yearOnly?[...new Map([...(available??[])].sort().map(m=>[m.slice(0,4),m])).entries()]:[]
 const singleYear=yearOnly&&byYear.length===1
 const action=singleYear?t('查看全年','Show full year','연간 보기','年間表示'):label
 const selectable=(iso:string)=>iso>=first&&iso<=last&&(!available||available.includes(iso))
 const firstYear=Number(first.slice(0,4)),lastYear=Number(last.slice(0,4))
 useLayoutEffect(()=>{
  if(!open)return
  const box=popover.current!
  const place=()=>{
   const bounds=root.current!.getBoundingClientRect()
   const space=window.innerHeight-bounds.bottom
   const above=space<box.scrollHeight+18&&bounds.top>space
   box.dataset.above=String(above)
   box.style.maxHeight=Math.max(70,(above?bounds.top:space)-16)+'px'
  }
  place()
  window.addEventListener('resize',place)
  window.addEventListener('scroll',place,true)
  return ()=>{
   window.removeEventListener('resize',place)
   window.removeEventListener('scroll',place,true)
  }
 },[open])
 useLayoutEffect(()=>{
  if(year===null)return
  const buttons=popover.current!.querySelectorAll<HTMLButtonElement>('.monthGrid button:enabled')
  const selected=Array.from(buttons).find(b=>b.getAttribute('aria-pressed')==='true')
  ;(selected??buttons[0])?.focus({preventScroll:true})
 },[year])
 useEffect(()=>{
  if(!open)return
  const dismiss=(e:Event)=>{if(!root.current?.contains(e.target as Node))browse(null)}
  document.addEventListener('pointerdown',dismiss)
  document.addEventListener('focusin',dismiss)
  return ()=>{
   document.removeEventListener('pointerdown',dismiss)
   document.removeEventListener('focusin',dismiss)
  }
 },[open])
 function choose(iso:string){
  if(!selectable(iso))return
  trigger.current?.focus({preventScroll:true})
  browse(null)
  onChange(iso)
 }
 function keyDown(e:KeyboardEvent<HTMLDivElement>){
  if(!open)return
  if(e.key==='Escape'){e.preventDefault();trigger.current?.focus({preventScroll:true});browse(null);return}
  const columns=yearOnly?Math.min(3,byYear.length):4
  const step=({ArrowRight:1,ArrowLeft:-1,ArrowDown:columns,ArrowUp:-columns} as Record<string,number>)[e.key]
  const cell=(e.target as HTMLElement).dataset.slot
  if(step&&cell){
   e.preventDefault()
   popover.current?.querySelector<HTMLButtonElement>('[data-slot="'+(Number(cell)+step)+'"]:enabled')?.focus()
  }
 }
 return <div className="monthPicker" data-year-only={yearOnly||undefined} ref={root} onKeyDown={keyDown}>
  <button type="button" className="monthTrigger" ref={trigger} title={action+' · '+display} onClick={()=>{
    if(singleYear){onChange(byYear[0][1]);return}
    if(!open&&!yearOnly)onChange(month)
    browse(open?null:Number(month.slice(0,4)))
   }}
    aria-label={action+' · '+display} aria-expanded={singleYear?undefined:open} aria-controls={open?id:undefined} aria-haspopup={singleYear?undefined:'dialog'}>
    <CalendarDays size={19} strokeWidth={1.9} aria-hidden="true"/>
    {yearOnly&&display}
  </button>
  {year!==null&&<div className="monthPopover" ref={popover} id={id} role="dialog" aria-label={label}>
   {yearOnly?<div className="monthGrid" style={{gridTemplateColumns:'repeat('+Math.min(3,byYear.length)+', 1fr)'}}>
    {byYear.map(([y,latest],i)=><button type="button" key={y} data-slot={i+1}
     aria-pressed={y===display} onClick={()=>choose(latest)}>{y}</button>)}
   </div>:<>
   <div className="monthYear">
    {firstYear===lastYear?<strong>{year}</strong>:<label>
     <select value={year} aria-label={t('选择年份','Choose year','연도 선택','年を選択')} onChange={e=>browse(Number(e.target.value))}>
      {Array.from({length:lastYear-firstYear+1},(_,i)=>lastYear-i).map(y=>
       <option key={y} value={y} disabled={!!available&&!available.some(m=>m.startsWith(y+'-'))}>{y}</option>)}
     </select><ChevronDown size={15} aria-hidden="true"/>
    </label>}
   </div>
   <div className="monthGrid">
    {Array.from({length:12},(_,i)=>{
     const value=isoMonth(year,i+1)
     return <button type="button" key={value} data-slot={i+1} aria-pressed={value===month}
      disabled={!selectable(value)} onClick={()=>choose(value)}>{monthName(value)}</button>
    })}
   </div>
   </>}
  </div>}
 </div>
}
