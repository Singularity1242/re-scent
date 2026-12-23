'use client'
import {useId,useRef} from 'react'
import {newestFirst} from '@/lib/pulse/record-order'
import {useChartFrame} from './chart-frame'
import {ArrowDown,ArrowUp,ChevronDown,Minus} from 'lucide-react'
import {reports,reportYear,rankedMembers,compare,type Artist} from '@/lib/pulse/brand'
import {axis,fmt,md} from './visual'
import {useLocale} from './locale'
import {usePlotScroll} from './plot-scroll'
import {useTouchAxis} from './touch-axis'
import MonthPicker from './month-picker'

const changeText=(percent:number)=>(percent<0?'−':percent>0?'+':'')+Math.abs(percent).toFixed(2)+'%'
function Compared({index,artist,rank=false}:{index:number,artist:Artist,rank?:boolean}){
 const {t}=useLocale()
 const {percent,movement}=compare(index,artist)
 if(rank){
  if(movement===null)return null
  const n=Math.abs(movement)
  const up=movement>0,flat=movement===0
  const Icon=flat?Minus:up?ArrowUp:ArrowDown
  const same=t('持平','Same','유지','変動なし')
  const label=flat?same:up?t('上升 '+n+' 位','Up '+n,n+'위 상승',n+'位上昇'):t('下降 '+n+' 位','Down '+n,n+'위 하락',n+'位下降')
  return <small><span className={'rankMove '+(flat?'flat':up?'up':'down')} role="img" aria-label={label}>
   <Icon size={14} strokeWidth={2.5} aria-hidden="true"/>{flat?same:t(n+' 位',String(n),n+'위',n+'位')}
  </span></small>
 }
 return percent===null?null:<small>{changeText(percent)}</small>
}

const available=reports.map(r=>r.month)
const first=available[0],last=available[available.length-1]
const noPaging={canTurn:()=>false,turn:()=>false}
type Props={month:string,focused:boolean,onChange:(m:string,focused?:boolean)=>void}

export default function BrandReport({month:requested,focused,onChange}:Props){
 const {t,month}=useLocale()
 const {report,index,issues,archiveIndex}=reportYear(requested)
 const maximum=4e6*Math.ceil(Math.max(1,...issues.map(r=>r.group?.result.score??0))/4e6)
 const {group,members}=report
 const artists=rankedMembers(report)
 const history=newestFirst(issues,r=>r.month)
 const showRanks=artists.some(a=>members?.entries[a]?.rank!=null)
 // Keep January's month-over-month comparison against the preceding December.
 const hasChanges=artists.some(a=>compare(archiveIndex,a).percent!=null)
 const {percent}=compare(archiveIndex,'RESCENE')
 const rank=(v:number|null)=>v==null?'—':t('第 '+v+' 名','#'+v,v+'위',v+'位')
 const period=(p:{first:string,last:string})=>md(p.first)+' – '+md(p.last)
 const rankText=t('名次','Rank','순위','順位')
 const scoreText=t('品牌指数','Brand index','브랜드평판지수','ブランド指数')
 const score=group?.result.score==null?'—':fmt(group.result.score)
 const panel=useRef<HTMLElement>(null)
 const {ref:chart,width,height:availableHeight,left:gutter,right:axisWidth,top:plotTop,footer}=useChartFrame(!!group)
 const clip='brand'+useId().replace(/[^a-zA-Z0-9]/g,'')
 useTouchAxis(panel,!!group,true)
 const right=width-axisWidth,span=right-gutter
 const height=Math.max(220,availableHeight),base=height-footer
 const y=(value:number)=>base-(base-plotTop)*value/maximum
 const select=(i:number)=>{
  if(issues[i]&&(!focused||i!==index))onChange(issues[i].month,true)
 }
 const showYear=()=>{
  const latest=issues[issues.length-1].month
  if(focused||report.month!==latest)onChange(latest)
 }
 const {handling,pitch,cx,emphasis}=usePlotScroll(issues.length,index,select,span,focused,noPaging,!focused,showYear)
 return <>
  <section id="brand" ref={panel} {...(group?handling:{})} data-plot-card="true" className="panel mainpanel study groupReport">
   <div className="heading">
    <h1>{t('韩国品牌评价','Korean brand reputation','한국 브랜드평판','韓国ブランド評判')}</h1>
    <time className="activeTime" dateTime={report.month} title={group?.period&&period(group.period)}>{report.month.replace('-','.')}</time>
   </div>
   {group&&<>
   <div className="scoreRow">
    <div className="metric" aria-live="polite">
     <div className="metricLabel"><i/>RESCENE<span className="peakHint">{t('女团榜','Girl groups','걸그룹','ガールズグループ')} {rank(group.result.rank)}</span></div>
     <div className="valuebar">
      <strong>{score}</strong>
      {percent!=null&&<span className="deltawrap wide">
       <b className={percent>0?'up':percent<0?'down':'flat'}>{changeText(percent)}</b>
       <span>{t('指数环比','vs. prior month','전월 대비','前月比')}</span>
      </span>}
     </div>
    </div>
   </div>
   <div className="curve rankBars" ref={chart}>
    <div className="chartinput" data-centered={focused||undefined} tabIndex={0} role="slider"
     aria-label={t('品牌月报','Brand reports','브랜드평판','ブランド月報')}
     aria-valuemin={1} aria-valuemax={issues.length} aria-valuenow={index+1}
     aria-valuetext={report.month+' · '+scoreText+' '+score+' · '+rank(group.result.rank)}
     onKeyDown={e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();showYear();return}
      const next=({ArrowLeft:index-1,ArrowRight:index+1,ArrowDown:index-1,ArrowUp:index+1,Home:0,End:issues.length-1} as Record<string,number>)[e.key]
      if(next!=null){e.preventDefault();select(Math.max(0,Math.min(issues.length-1,next)))}
     }}>
     <svg width={width} height={height} viewBox={'0 0 '+width+' '+height} aria-hidden="true">
      {[0,1,2,3,4].map(k=>{
       const value=maximum*k/4
       return <g key={k}>
        <line x1={gutter} x2={right} y1={y(value)} y2={y(value)} className="gridline" strokeDasharray={k?'3 4':undefined}/>
        <text x={width-1} y={y(value)+4} textAnchor="end">{axis(value,t)}</text>
       </g>
      })}
      <defs><clipPath id={clip}><rect x={gutter} width={span} height={height}/></clipPath></defs>
      <g clipPath={'url(#'+clip+')'} className="plotContent">
       {issues.map((row,i)=>{
        const x=gutter+cx(i),value=row.group?.result.score,top=y(value??0)
        const active=index===i,bar=Math.min(50,pitch*.51)
        const stride=Math.ceil(32/pitch)
        const showMonth=Math.abs(index-i)%stride===0
        const labelX=Math.min(right-14,Math.max(gutter+14,x))
        if(x-bar/2<gutter||x+bar/2>right)return null
        return <g key={row.month} textAnchor="middle">
         {value!=null&&<rect x={x-bar/2} y={top} width={bar} height={base-top} rx={Math.min(5,bar*.2)}
          fill="currentColor" opacity={focused ? .48+.52*emphasis(i) : active ? 1 : .48}/>}
         {pitch>=92&&x>=gutter+44&&x<=right-44&&<text className={active?'hot':''} x={x} y={top-8}>{value==null?'—':fmt(value)}</text>}
         {showMonth&&<text className={active?'hot':''} x={labelX} y={base+21}>{month(row.month)}</text>}
        </g>
       })}
      </g>
     </svg>
    </div>
   </div>
   </>}
   <div className="graphcaption">
    <span className="monthRange">{t('共 '+issues.length+' 期',issues.length+(issues.length===1?' report':' reports'),'총 '+issues.length+'회','全'+issues.length+'回')}</span>
    <MonthPicker yearOnly available={available} first={first} last={last} month={report.month} onChange={onChange}/>
   </div>
  </section>
  {members&&<section className="panel records study memberReport" data-without-ranks={!showRanks||undefined}>
   <div className="rowheading monthRecords">
    <h2 title={members.period&&period(members.period)}>{t('女团成员榜','Girl group members','걸그룹 개인','女性グループのメンバー')} {members.population!=null&&<span>{t('共 '+members.population+' 人',members.population+' members','총 '+members.population+'명','計'+members.population+'名')}</span>}</h2>
   </div>
   <div className="artistGrid studyHint"><span>{t('成员','Member','멤버','メンバー')}</span>{showRanks&&<span>{rankText}</span>}<span>{hasChanges?t('指数 / 环比','Index / MoM','지수 / 전월비','指数 / 前月比'):scoreText}</span></div>
   {artists.map(a=>{
    const artist=members.entries[a]!
    return <details key={a}>
     <summary className="artistGrid">
      <b translate="no">{a}</b>
      {showRanks&&<span>{rank(artist.rank)}<Compared index={archiveIndex} artist={a} rank/></span>}
      <span>{artist.score==null?<small>—</small>:<><b>{fmt(artist.score)}</b><Compared index={archiveIndex} artist={a}/></>}</span>
      <ChevronDown size={16} aria-hidden="true"/>
     </summary>
     <div className="artistHistory">
      <div className="artistLine studyHint"><span>{t('月份','Month','월','対象月')}</span><span>{rankText}</span><span>{scoreText}</span></div>
      {history.map(row=>{
       const point=row.members?.entries[a]
       if(!point||!row.members)return null
       return <div className="artistLine" key={row.month} aria-current={row.month===report.month?'true':undefined}>
        <span>{row.month.replace('-','.')}</span>
        <span>{rank(point.rank)}</span>
        <span>{point.score==null?'—':fmt(point.score)}</span>
       </div>
      })}
     </div>
    </details>
   })}
  </section>}
 </>
}
