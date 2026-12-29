'use client'
import {adjacentMonth,priorPoint,displayPoints,monthData,monthlyAverage,firstMonth,currentMonth,validMonth} from '@/lib/pulse/history'
import {useTouchAxis} from './touch-axis'
import {postList} from '@/lib/pulse/record-order'
import {searchAnchor,type Direction} from '@/lib/pulse/scroll'
import {usePlotScroll,usePlotPanel,type Paging} from './plot-scroll'
import {ThemeButton} from './theme'
import MonthPicker from './month-picker'
import {groupByDay,isDaily,dailyKinds} from '@/lib/pulse/groups'
import {readFeed} from '@/lib/source'
import {LocaleProvider,useLocale,LanguagePicker,type Language} from './locale'
import Combo from './combo'
import {chartScale,dailyChart} from '@/lib/pulse/chart-scale'
import {PlotMotion} from './motion'
import type {seed} from '@/lib/pulse/audience'
import {AudienceTop,AudienceGraph,useAudience} from './audiences'
import Review from './review'
import Lineup from './lineup'
import './series.css'
import BrandInfo from './research'
import BrandReport from './brand-report'
import {reports} from '@/lib/pulse/brand'
import SiteAbout from './site-about'
import MethodNote from './method-note'
import Honors,{type HonorProps} from './honors'
import {resolveHonorYear} from '@/lib/pulse/honor-stats'
import {useState,useEffect,useLayoutEffect,useCallback,useRef} from 'react'
import {Clock3,ChevronDown,ChevronRight,ChartNoAxesCombined} from 'lucide-react'
import {status,shownKinds,type Data,type Kind,type Point} from '@/lib/pulse/model'
import {Mark,Curve,List,Cover,meta,dateText,tones,isSearch,stamp,md,fmt,counter,type View} from './visual'
import {MetricDelta,About,RecordDetails,Modal} from './details'
type Pane='record'|'info'|'batch'|'review'|null
const VISIBLE_RECORDS=3
const brandLinks=['#brand','#research','#events','#quality']
const lastReport=reports[reports.length-1]
// The selected report and chart position always change together.
const reportSelection=(month:string|null,focused=false)=>({
 month:(reports.find(x=>x.month===month)??lastReport).month,focused
})
const num=(v?:number|null)=>v==null?'—':fmt(v)
function LedgerValue({point,likes=false}:{point?:Point,likes?:boolean}){
 const {t}=useLocale()
 const absent=point?.value==null
 const hint=absent?t('缺测','No data','기록 없음','記録なし'):undefined
 return <strong className={likes?'reaction':undefined} data-absent={absent||undefined} title={hint} aria-label={hint}>
  {num(point?.value)}
 </strong>
}
type ExtraSection=Exclude<View,Kind>
type DashboardProps={honors:HonorProps,initial:Data,startFirst?:boolean,audience:typeof seed,now:number,language?:Language,initialKind?:Kind,initialSection?:ExtraSection|null,initialYear?:string|null,initialHonor?:string|null}
export default function Dashboard(props:DashboardProps){
 return <LocaleProvider initial={props.language}><Board {...props}/></LocaleProvider>
}
function EmptyPlot({paging,search}:{paging:Paging,search:boolean}){
 const {t}=useLocale()
 const {handling,center}=usePlotScroll(1,0,()=>{},300,false,paging)
 return <div className="noRows emptyPlot" {...handling}>
  <span style={{transform:'translateX('+(-300*center)+'px)'}}>{search?
   t('本月暂无搜索指数','No search data this month','이번 달 검색 지수 없음','今月の検索指数はありません'):
   t('本月暂无发布记录','No posts recorded this month','이번 달 게시 기록이 없습니다','今月の投稿記録はありません')}</span>
 </div>
}
function Board({initial,now,audience,honors,startFirst=false,initialKind='video',initialSection=null,initialYear=null,initialHonor=null}:DashboardProps){
 const {lang,t,name,short,date,title,state}=useLocale()
 const [data,setData]=useState(initial)
 const [clock,setClock]=useState(now)
 const [kind,setKind]=useState<Kind>(initialKind)
 const [section,setSection]=useState<ExtraSection|null>(initialSection)
 const brand=section==='brand',achievements=section==='honors'
 const [honorYear,setHonorYear]=useState(()=>resolveHonorYear(honors.years,initialYear,initialHonor))
 const [honorId,setHonorId]=useState<string|null>(initialHonor)
 const [report,setReport]=useState(()=>reportSelection(null))
 const a=useAudience(audience)
 const view:View=section??kind
 const workspace=useRef<HTMLDivElement>(null)
 const [workspaceFloor,setWorkspaceFloor]=useState(0)
 // A shorter panel can reduce the maximum scroll offset. Preserve only
 // the portion of the workspace already visible below the navigation.
 function keepViewport(){
  const rect=workspace.current?.getBoundingClientRect()
  const visible=rect?Math.min(rect.height,document.documentElement.clientHeight-rect.top):0
  setWorkspaceFloor(window.scrollY>0?Math.max(0,Math.ceil(visible)):0)
 }
 useEffect(()=>{
  if(!workspaceFloor)return
  const orientation=window.matchMedia('(orientation: portrait)')
  const clear=()=>setWorkspaceFloor(0)
  const atTop=()=>{if(window.scrollY<=0)clear()}
  orientation.addEventListener('change',clear)
  window.addEventListener('scroll',atTop,{passive:true})
  return ()=>{
   orientation.removeEventListener('change',clear)
   window.removeEventListener('scroll',atTop)
  }
 },[workspaceFloor])
 // An optional deep link opens the first recorded search day.
 const [start]=useState(()=>startFirst&&isSearch(initialKind)?
  initial.tracks[initialKind].find(p=>p.value!=null&&!p.pending&&p.at.slice(0,7)>=firstMonth(initial,now)):undefined)
 const [pinnedMonth,pinMonth]=useState<string|null>(start?.at.slice(0,7)??null)
 const first=firstMonth(data,clock)
 const last=currentMonth(clock)
 const month=validMonth(pinnedMonth,first,last)?pinnedMonth:last
 const monthly=monthData(data,month,clock)
 const [expanded,setExpanded]=useState<Set<string>>(()=>new Set())
 const [picked,pick]=useState<string|null>(start?.id??null)
 const [showMonth,setOverview]=useState(false)
 const [sheet,show]=useState<Pane>(null)
 const [detailId,setDetail]=useState<string|null>(null)
 const [listExpanded,setListExpanded]=useState(false)
 const sync=useRef(false)
 const [run,setRun]=useState(0)
 const [skipIntro,skip]=useState(false)
 const panel=useRef<HTMLElement>(null)
 const {events,bind}=usePlotPanel()
 useTouchAxis(panel,!section&&!a.selected,true)
 const [entry,setEntry]=useState<Direction|0>(0)
 const preset={...meta[kind],name:name(kind),short:short(kind)}
 const search=isSearch(kind)
 const samples=displayPoints(monthly,kind,'views')
 const rawLikes=search?[]:displayPoints(monthly,kind,'likes')
 const days=Object.fromEntries(dailyKinds.map(k=>[k,dailyChart(monthly,k,clock)])) as Record<typeof dailyKinds[number],ReturnType<typeof dailyChart>>
 const batches=isDaily(kind)?days[kind as typeof dailyKinds[number]]:null
 function members(id:string){
  const group=batches?.groups.get(id)
  return group?postList(group):undefined
 }
 const points=batches?.views??samples
 const likes=batches?.likes??rawLikes
 const viewsById=new Map((batches?[...samples,...points]:points).map(p=>[p.id,p]))
 const likesById=new Map((batches?[...rawLikes,...likes]:likes).map(p=>[p.id,p]))
 const rows=points
 const ledgerRows=points
 const count=rows.length
 const countText=search?t(count+' 天',count+(count===1?' day':' days'),count+'일',count+'日'):
  batches?t(samples.length+' 条 · '+count+' 天',samples.length+' posts · '+count+(count===1?' day':' days'),samples.length+'개 · '+count+'일',samples.length+'件 · '+count+'日'):
  kind==='live'?t(count+' 场',count+(count===1?' stream':' streams'),count+'회',count+'回'):
  t(count+' 条',count+(count===1?' post':' posts'),count+'개',count+'件')
 const idx=rows.findIndex(r=>r.id===picked)
 const overview=showMonth||(!search&&idx<0)
 const origin=search?searchAnchor(rows):Math.floor(count/2)
 const selected=overview?origin:idx>=0?idx:Math.max(0,rows.length-1)
 const current=overview?undefined:rows[selected]
 const previous=priorPoint(data,kind,month,'views',points[0])
 const priorLike=search?undefined:priorPoint(data,kind,month,'likes',likes[0])
 const viewHistory=previous?[previous,...points]:points
 const likeHistory=priorLike?[priorLike,...likes]:likes
 const index=selected+(previous?1:0)
 const likeIndex=selected+(priorLike?1:0)
 const selectedBatch=current&&members(current.id)
 const detail=(batches?samples:points).find(r=>r.id===detailId)
 const country=t('韩国','Korea','한국','韓国')
 const note=kind==='instagram'||kind==='tiktok'?'@rescene_official':'@RESCENE_official'
 const highlight=(id:string)=>{if(rows.some(row=>row.id===id)){setOverview(false);pick(id)}}
 const open=(p:Point,parent?:string)=>{highlight(parent??p.id);setDetail(p.id);show('record')}
 function toggleBatch(id:string){
  highlight(id)
  setExpanded(previous=>{
   const next=new Set(previous)
   if(next.has(id))next.delete(id)
   else next.add(id)
   return next
  })
 }
 const close=()=>show(null)
 const reset=()=>{setEntry(0);pick(null);setListExpanded(false);setExpanded(new Set())}
 const handledMonth=useRef(month)
 useEffect(()=>{
  // Only an automatic KST rollover needs a reset here. An intentional turn
  // already selected the adjacent record in the incoming month.
  if(handledMonth.current!==month){handledMonth.current=month;reset();close();setDetail(null)}
 },[month])
 function remember(next:View,m:string|null,year:string|null=null,honor:string|null=null){
  try{
   const link=new URL(location.href)
   if(brandLinks.includes(link.hash)||link.hash==='#about')link.hash=''
   link.searchParams.set('view',next)
   link.searchParams.delete('period')
   link.searchParams.delete('start')
   if(next==='honors'&&year)link.searchParams.set('year',year)
   else link.searchParams.delete('year')
   if(next==='honors'&&honor)link.searchParams.set('honor',honor)
   else link.searchParams.delete('honor')
   if(m)link.searchParams.set('month',m)
   else link.searchParams.delete('month')
   window.history.replaceState(null,'',link)
   localStorage.setItem('pulse:kind',next)
  }catch{}
 }
 function selectReport(m:string,focused=false){
  keepViewport()
  const next=reportSelection(m,focused)
  setReport(next)
  remember('brand',next.month)
 }
 function selectHonor(year:string,id:string){
  keepViewport()
  setHonorYear(year)
  setHonorId(id)
  remember('honors',id.slice(0,7),year,id)
 }
 function choose(k:View){
  a.pick(null)
  close()
  if(k===view&&!a.selected){
   if(k==='brand')selectReport(lastReport.month)
   return
  }
  // Only bring a fully off-screen panel back into view from the desktop sidebar.
  const previousPanel=workspace.current?.querySelector('.mainpanel')
  const reposition=window.matchMedia('(min-width:901px)').matches&&previousPanel&&previousPanel.getBoundingClientRect().bottom<=0
  if(reposition)setWorkspaceFloor(0)
  else keepViewport()
  if(k==='brand'){
   setSection(k)
   setReport(reportSelection(null))
   remember(k,lastReport.month)
  }else if(k===view)return
  else if(k==='honors'){
   setSection(k)
   remember(k,honorId?.slice(0,7)??null,honorYear,honorId)
  }else{
   setSection(null)
   skip(false);setKind(k);setRun(n=>n+1);reset()
   remember(k,showMonth||month!==last?month:null)
  }
  if(reposition)requestAnimationFrame(()=>workspace.current?.querySelector('.mainpanel')?.scrollIntoView({block:'start'}))
 }
 const refresh=useCallback(async()=>{
   if(sync.current)return
   sync.current=true
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),11000)
   try{
    const d=await readFeed<Data>('feed.json',ctrl.signal)
    if(d.offline||!d.tracks||!d.ytLikes)throw Error()
    setData(d);setClock(Date.now())
   }catch { /* Keep the last valid snapshot until connectivity returns. */ }
   finally{clearTimeout(timer);sync.current=false}
 },[])
 useEffect(()=>{
   // Restore the requested view before starting the first transition.
   queueMicrotask(()=>{
    try{
     const params=new URLSearchParams(location.search)
     const qp=params.get('view')
     const requested=params.get('month')
     const k=(qp||localStorage.getItem('pulse:kind')) as View
     if(brandLinks.includes(location.hash)||k==='brand'){
      setSection('brand')
      setReport(reportSelection(requested))
     }else if(k==='honors'){
      const year=params.get('year')
      setSection('honors')
      setHonorId(params.get('honor')||requested)
      setHonorYear(resolveHonorYear(honors.years,year,params.get('honor')||requested))
     }else if(validMonth(requested,firstMonth(initial,now),currentMonth(now))){
      if(requested!==currentMonth(now))pinMonth(requested)
      setOverview(true)
     }
     if(k!=='brand'&&k!=='honors'&&shownKinds.includes(k))setKind(k)
    }catch{}
    setRun(n=>n||1)
   })
   const oldLink=()=>{
    if(!brandLinks.includes(location.hash))return
    setSection('brand');selectReport(lastReport.month);show(null)
    requestAnimationFrame(()=>document.getElementById('brand')?.scrollIntoView({block:'start'}))
   }
   window.addEventListener('hashchange',oldLink)
   const onFocus=()=>{if(document.visibilityState==='visible')void refresh()}
   const timer=setInterval(()=>{setClock(Date.now());onFocus()},60000)
   document.addEventListener('visibilitychange',onFocus)
   window.addEventListener('pageshow',onFocus)
   window.addEventListener('online',onFocus)
   onFocus()
   return ()=>{
    clearInterval(timer)
    window.removeEventListener('hashchange',oldLink)
    document.removeEventListener('visibilitychange',onFocus)
    window.removeEventListener('pageshow',onFocus)
    window.removeEventListener('online',onFocus)
   }
 },[refresh,initial,now,honors.years])
 const canExpand=ledgerRows.length>VISIBLE_RECORDS
 const list=postList(ledgerRows,listExpanded?undefined:VISIBLE_RECORDS)
 function selectPoint(i:number){
  setOverview(false)
  pick(rows[i]?.id??null)
 }
 function toggleRecords(){
  if(listExpanded)setExpanded(new Set())
  setListExpanded(!listExpanded)
 }
 function changeMonth(next:string,fromPlot=false){
  if(!validMonth(next,first,last))return
  setOverview(!fromPlot)
  remember(kind,next)
  if(next===month){
   skip(true);pick(null);setEntry(0);close()
   return
  }
  skip(true);pinMonth(next===last?null:next)
  setRun(n=>n+1);reset();close()
  handledMonth.current=next
  const direction=next>month?1:-1
  setEntry(direction)
  if(fromPlot){
   const incoming=monthData(data,next,clock)
   const items=isDaily(kind)?dailyChart(incoming,kind,clock).views:incoming.tracks[kind]
   const landing=items.at(direction===1?0:-1)
   if(landing)pick(landing.id)
  }

 }
 const paging={canTurn:(d:Direction)=>d===1?month<last:month>first,turn:(direction:Direction)=>{
  const next=adjacentMonth(month,direction)
  if(!validMonth(next,first,last))return false
  changeMonth(next,true)
  return true
 }}
 function showOverview(){
  if(overview)return
  setOverview(true);pick(null);setEntry(0);skip(true)
 }
 const browse={events,focused:!overview&&idx>=0&&rows.length>1,paging,overview,showOverview}
 const visibleBatch=current&&selectedBatch&&list.includes(current)
 const lastSearch=search?points.at(-1):undefined
 const reviewName=t('月度概览','Overview','월간 요약','月間まとめ')
 const average=overview?monthlyAverage(samples):null
 const averageLikes=overview&&!search?monthlyAverage(rawLikes):null
 const value=search&&average?average.mean:current?.value
 const likeValue=current?likesById.get(current.id)?.value:null
 const comparison=!search&&!!current&&((value!=null&&viewHistory[index-1]?.value!=null)||(likeValue!=null&&likeHistory[likeIndex-1]?.value!=null))
 const comparisonName=batches?t('较上个发布日','vs. prior day','직전 게시일 대비','前回の投稿日比'):t('较上一条','vs. previous','직전 대비','前回比')
 const missingText=!current?'—':current.pending?t('待采','Pending','대기 중','集計待ち'):
  current.item&&status(current,clock)==='未满 3 小时'?t('未满 3h','Under 3 h','3시간 미만','3時間未満'):
  current.removed?t('已删除','Removed','삭제됨','削除済み'):
  current.conflictTime||current.item&&current.item.timeBasis!=='published'&&current.item.timeBasis!=='actual'?t('待核','Unconfirmed','확인 중','確認中'):
  t('缺测','No data','기록 없음','欠測')
 const coverage=lastSearch?t('截至 '+date(lastSearch.at),'Through '+date(lastSearch.at),date(lastSearch.at)+'까지',date(lastSearch.at)+'まで'):''
 const youtube=!search&&kind!=='instagram'&&kind!=='tiktok'
 const plotScale=chartScale(kind,rows,likes)
 const readings=search?[]:rows.map(p=>({views:p.value,likes:likesById.get(p.id)?.value??null}))
 const likesOnly=kind==='instagram'&&!samples.some(p=>p.value!=null)
 const readable=search?0:samples.filter(p=>p.value!=null||likesById.get(p.id)?.value!=null).length
 const hasReadings=search?rows.some(p=>p.value!=null):readable>0
 const unit=kind==='live'?'场':'条'
 const allMonth=t('全月','Full month','월 전체','月全体')
 const range=count?md(rows[0].at)+(md(rows[0].at)===md(rows[count-1].at)?'':' – '+md(rows[count-1].at)):''
 function meanMetric(label:string,stat:ReturnType<typeof monthlyAverage>){
  const amount=num(stat.mean)
  return <div><div className="pairTitle"><span>{label}</span>
   {stat.count>0&&<small className="metricSample">{t(stat.count+' '+unit,'n = '+stat.count,stat.count+(kind==='live'?'회':'개'),stat.count+(kind==='live'?'回':'件'))}</small>}
  </div><strong className={stat.mean==null?'noMetric':amount.length>9?'longMean':undefined}>{amount}</strong></div>
 }
 const totalLabel=search?t('本月收录 '+countText+'搜索指数','Daily index · '+countText,'이달 지수 '+countText,'今月の指数 '+countText):
  t((kind==='live'?'本月开播 ':'本月发布 ')+countText,'This month · '+countText,'이달 '+countText,'今月 '+countText)
 const coverageLabel=search||readable===samples.length?'':t(' · '+readable+' '+unit+'有读数',' · '+readable+' with data',' · 측정 '+readable,' · 計測済み '+readable)
 const listingOnly=!search&&current&&value==null&&likeValue==null&&!current.removed&&!current.pending&&!current.conflict&&!current.conflictTime&&!likesById.get(current.id)?.conflict&&
  (selectedBatch||status(current,clock).includes('缺'))
 const channelLabel=(k:Kind)=>lang==='zh'&&k==='shorts'?'短视频':short(k)
 function navButton(k:Kind){
  const active=!a.selected&&view===k
  return <button type="button" key={k} style={tones(k)} className={active?'selected':''} aria-pressed={active} onClick={()=>choose(k)}>
   <Mark k={k}/><span>{channelLabel(k)}</span>
  </button>
 }
 const listingText=(listingOnly?(selectedBatch?t('组内读数不全','Incomplete group data','그룹 수치 미완성','グループの記録不足'):
  kind==='live'?t('仅有开播记录','Start time only','방송 시작 기록만 있음','配信記録のみ'):t('仅有发布记录','Publication only','게시 기록만 있음','投稿記録のみ')):'')
 return <div className="shell" data-tone={a.selected??view} data-likes-only={!section&&likesOnly||undefined} data-lang={lang} style={tones(a.selected==='spotify'?'naver':a.selected==='youtube'?'video':a.selected??view)}>
 <header className="top"><div className="bound toolbar">
 <div className="identity">
  <img src="rescene-frost.png" alt="" width="45" height="45"/>
  <div><div className="brand" translate="no">RESCENE <span>Data</span></div>
  <small className="fanLabel">{t('非官方粉丝站','Unofficial fan site','비공식 팬 사이트','非公式ファンサイト')}</small></div>
 </div>
 <AudienceTop a={a}/>
 <div className="tools"><ThemeButton/><LanguagePicker/></div>
 </div></header>
 <main className="bound columns">
 <aside><nav className="panel" aria-label={t('数据分类','Categories','카테고리','カテゴリー')}><List data={monthly} selected={a.selected?null:view} choose={choose}/></nav></aside>
 <div ref={workspace} className="workspace" style={workspaceFloor?{minHeight:workspaceFloor,overflowAnchor:'none'}:undefined}>
 <nav className="mobile-nav" aria-label={t('数据分类','Categories','카테고리','カテゴリー')}>
 <div className="contentNav" role="group" aria-label={t('官方内容','Official posts','공식 콘텐츠','公式投稿')}>
 {shownKinds.filter(k=>!isSearch(k)).map(navButton)}
 </div>
 <div className="infoNav" role="group" aria-label={t('搜索、榜单与成就','Search, charts & honors','검색·순위·수상','検索・ランキング・受賞')}>
 {shownKinds.filter(isSearch).map(navButton)}
 <button type="button" style={tones('brand')} className={!a.selected&&brand?'selected':''} aria-pressed={!a.selected&&brand} aria-label={t('品牌月报','Brand report','브랜드평판','ブランド月報')} onClick={()=>choose('brand')}><Mark k="brand"/><span>{t('品牌','Brand','브랜드','ブランド')}</span></button>
 <button type="button" style={tones('honors')} className={!a.selected&&achievements?'selected':''} aria-pressed={!a.selected&&achievements} aria-label={t('奖项与成就','Awards & honors','수상 및 위촉','受賞・就任歴')} onClick={()=>choose('honors')}><Mark k="honors"/><span>{t('成就','Awards','수상','受賞')}</span></button>
 </div>
 </nav>
 {a.selected?<AudienceGraph key={a.selected} k={a.selected} data={a.data}/>:
  achievements?<Honors {...honors} year={honorYear} selected={honorId} onChange={selectHonor}/>:brand?<BrandReport {...report} onChange={selectReport}/>:<>
 <section ref={panel} {...(count?bind:{})} data-entry={entry||undefined} data-overview={overview||undefined} className="panel mainpanel" data-preparing={!run||undefined}>
 <div className={search?'heading':'heading reportHeading'}>
 <h1>{lang==='zh'&&youtube?channelLabel(kind):preset.name}</h1>
 {!search&&<span className="reportType"><Clock3 size={14} strokeWidth={2.2} aria-hidden="true"/><Journal key={kind+month} kind={kind}
   active={monthly.tracks[kind].some(p=>p.value==null&&!p.missed&&!p.conflictTime&&status(p,clock)==='未满 3 小时')}/></span>}
 {search?<span className="activeTime">{t('韩国 · 日指数','Korea · Daily','한국 · 일별 지수','韓国 · 日次指数')}</span>:
 overview?<span className="activeTime">{month.replace('-','.')} · {allMonth}</span>:
 current&&<span className="activeTime">{selectedBatch?stamp(current.at):dateText(current,t)} KST</span>}
 </div>
 <PlotMotion key={month} run={hasReadings&&!skipIntro?run:0} panel={panel} readings={readings} youtubeKind={youtube?kind:undefined} maximum={plotScale.maximum} selection={picked}>{({progress,bars})=>
 !count?<EmptyPlot key={kind} paging={paging} search={search}/>:search?<><div className="scoreRow">
 <div className="metric" aria-live={progress===1?'polite':'off'}>
 <div className="metricLabel"><i/>{overview?t('日均指数','Daily average','일평균 지수','日平均指数'):current?(current===lastSearch?coverage:date(current.at)):t('暂无记录','No records','기록 없음','記録なし')}
 {(overview||current)&&<span className="peakHint">{t('月内峰值 = 100','Monthly peak = 100','월 최고점 100','月間最高値 100')}</span>}</div>
 <div className="valuebar">
 <strong className={value==null?'scoreValue missing':'scoreValue'}><span aria-hidden="true">{num(value)}</span><span>{counter(value,progress)}</span></strong>
 {current&&(value==null?<span className="missingtag">{state(current,clock)}</span>:<MetricDelta data={viewHistory} i={index} detail/>)}
 </div></div></div>
 <Curve key={kind} {...browse} progress={progress} mode={kind} rows={rows} selected={selected} select={selectPoint}/></>:
 <>
 {hasReadings&&<div className="paired" aria-live={progress===1?'polite':'off'}>
 {average&&averageLikes?<>{!likesOnly&&meanMetric(kind==='instagram'?t('平均浏览','Avg. views','평균 조회수','平均閲覧数'):t('平均播放','Avg. views','평균 조회수','平均再生数'),average)}
 {meanMetric(t('平均点赞','Avg. likes','평균 좋아요','平均いいね'),averageLikes)}</>:<>
 {!likesOnly&&<div><div className="pairTitle"><span>{selectedBatch&&kind!=='instagram'?t('平均播放','Avg. views','평균 조회수','平均再生数'):selectedBatch?t('平均浏览','Avg. views','평균 조회수','平均閲覧数'):kind==='instagram'?t('浏览量','Views','조회수','閲覧数'):t('播放量','Views','조회수','再生数')}</span>{value!=null&&viewHistory[index-1]?.value!=null&&<MetricDelta data={viewHistory} i={index}/>}</div><strong className={value==null?'noMetric':undefined}>{value==null?(listingText?'—':missingText):num(bars[selected]?.views)}</strong></div>}
 <div><div className="pairTitle"><span>{selectedBatch?t('平均点赞','Avg. likes','평균 좋아요','平均いいね'):t('点赞数','Likes','좋아요','いいね')}</span>{likeValue!=null&&likeHistory[likeIndex-1]?.value!=null&&<MetricDelta data={likeHistory} i={likeIndex}/>}</div><strong className={likeValue==null?'noMetric':undefined}>{likeValue==null?(listingText?'—':missingText):num(bars[selected]?.likes)}</strong></div>
 {(comparison||listingText)&&<small className="compareHint">{listingText||comparisonName}</small>}
 </>}
 </div>}
 <Combo key={kind} likesOnly={likesOnly} listingText={listingText} {...browse} {...plotScale} bars={bars} mode={kind} rows={rows} likes={likesById} selected={selected} select={selectPoint} now={clock}/>
 </>}</PlotMotion>
 {count>0&&<div className="monthTotal">{totalLabel}<span>{coverageLabel}</span></div>}
 <div className="graphcaption">
 {overview||!current?<span className="monthRange">{range||((search||!overview)&&month.replace('-','.'))}{range&&!search?' KST':''}</span>:<>
 {selectedBatch?<button className="detailLink batchLink" aria-expanded={visibleBatch?expanded.has(current.id):undefined} aria-controls={visibleBatch?'batch-'+current.id:undefined} aria-haspopup={visibleBatch?undefined:'dialog'} onClick={()=>visibleBatch?toggleBatch(current.id):show('batch')}><span className="bullet"/><span>{title(current)}</span>{visibleBatch?<ChevronDown size={15}/>:<ChevronRight size={15}/>}</button>:current?<button className="detailLink" onClick={()=>open(current)}>{search?<><ChartNoAxesCombined size={17}/><span className="searchTerms" translate="no">리센느 + RESCENE · {country}</span><span className="searchDetails">{t('指数详情','Details','지수 상세','指数詳細')}</span></>:<><span className="bullet"/><span translate="no">{title(current)}</span></>}<ChevronRight size={15}/></button>:<div/>}
 </>}
 <MonthPicker month={month} first={first} last={last} onChange={changeMonth}/>
 </div>
 </section>
 <section className="panel records">
 <div className="rowheading monthRecords"><h2>{search?t('搜索记录','Search','검색 기록','検索記録'):t('发布记录','Posts','게시물','投稿記録')}</h2>
 <button type="button" className="reviewLink" aria-haspopup="dialog" onClick={()=>show('review')}><ChartNoAxesCombined size={16}/>{reviewName}</button></div>
 {!ledgerRows.length&&<div className="noRows">{t('本月暂无记录','No records this month','이번 달 기록이 없습니다','今月の記録はありません')}</div>}
 {ledgerRows.length>0&&<>
 {search?<div id="record-list" className="searchLedger"><div className="headrow"><span>{t('搜索日期','Date','검색일','検索日')}</span><span>{t('日指数','Index','지수','指数')}</span><span>{t('较前一天','Daily change','전일 대비','前日比')}</span><span/></div>
 {list.map(p=><button className={'post'+(p===current?' highlight':'')} onClick={()=>open(p)} key={p.id}>
 <time dateTime={p.at}>{date(p.at)}</time>
 <span className={'amount'+(p.value==null?' unknown':'')}>{p.value!=null?fmt(p.value):state(p,clock)}</span><MetricDelta data={viewHistory} i={viewHistory.indexOf(p)}/><ChevronRight className="disclose" size={17}/></button>)}
 </div>:
 <div id="record-list" className="ledger">
 <div className="ledgerHead"><span>{kind==='live'?t('开播时间','Started','시작 시각','配信開始'):t('发布时间','Published','게시 시각','公開日時')} · KST</span>{!likesOnly&&<span>{kind==='instagram'?t('浏览','Views','조회수','閲覧数'):t('播放','Views','조회수','再生数')}</span>}<span>{t('点赞','Likes','좋아요','いいね')}</span><i/></div>
 {list.map(p=>{
 const group=members(p.id)
 function postRow(post:Point,parent?:string){
  const views=viewsById.get(post.id),likes=likesById.get(post.id)
  const missing=views?.value==null&&likes?.value==null
  const tag=post.removed||missing&&!status(post,clock).includes('缺')?state(post,clock):''
  return <button key={post.id} className={'ledgerRow'+(parent?' batchChild':'')} aria-current={post===current?'true':undefined} onClick={()=>open(post,parent)}>
   <div className="work"><Cover p={post} k={kind}/><div className="titles"><b>{post.repostOf&&<span className="repostTag">{t('重发','Repost','재게시','再投稿')} </span>}<span translate="no">{title(post)}</span></b><small>{dateText(post,t)}{tag&&' · '+tag}</small></div></div>
   {!likesOnly&&<LedgerValue point={views}/>}
   <LedgerValue point={likes} likes/>
   <ChevronRight className="disclose" size={16}/></button>
 }
 if(!group)return postRow(p)
 const isOpen=expanded.has(p.id)
 const last=group[0].at.slice(11,16)
 const when=stamp(p.at)+(last===p.at.slice(11,16)?'':'–'+last)
 const tag=p.pending?t('待采','Pending','대기 중','集計前'):''
 return <div className="batch" key={p.id}>
  <button className="ledgerRow batchHead" aria-expanded={isOpen} aria-controls={'batch-'+p.id} aria-current={p===current?'true':undefined} onClick={()=>toggleBatch(p.id)}>
   <div className="work">
    <span className="batchStack" aria-hidden="true">{group.slice(0,3).reverse().map(post=><Cover key={post.id} p={post} k={kind}/>)}</span>
    <div className="titles"><b>{title(p)}</b><small>{when}{tag&&' · '+tag}</small></div>
   </div>
   {!likesOnly&&<LedgerValue point={p}/>}
   <LedgerValue point={likesById.get(p.id)} likes/>
   <ChevronDown className="disclose" size={16}/>
  </button>
  <div className="batchChildren" id={'batch-'+p.id} hidden={!isOpen}>
   {isOpen&&group.map(post=>postRow(post,p.id))}
  </div>
 </div>
 })}
 </div>}
 {canExpand&&<button type="button" className="more" aria-expanded={listExpanded} aria-controls="record-list" onClick={toggleRecords}>
  {listExpanded?t('收起','Show less','접기','閉じる'):t('展开','Show more','펼치기','もっと見る')}<ChevronDown size={16} aria-hidden="true"/>
 </button>}
 </>}
 </section>
 </>}
 <footer className={achievements?'honorFooter':undefined}>
 {!achievements&&!a.selected&&<>
 {brand?<div className="footerSource brandFooter"><a href="https://kbri.co.kr/contents/analysis_1.php" target="_blank" rel="noreferrer">{t('韩国企业评判研究所','Korea Corporate Reputation Research Institute','한국기업평판연구소','韓国企業評判研究所')}</a></div>:<div className="footerSource"><span>{search?t('数据来源','Source','출처','出典'):t('官方账号','Official account','공식 계정','公式アカウント')}</span><a href={search?(samples.at(-1)?.source||preset.home):preset.home} target="_blank" rel="noreferrer">{search?preset.name:note}</a>
 {current?.item&&<><span>·</span><a href={current.item.url} target="_blank" rel="noreferrer">{t('原帖','Original','원문','元投稿')}</a></>}</div>}
 <button type="button" className="infoLink" aria-haspopup="dialog" onClick={()=>show('info')}><Mark k={view}/>{t('统计说明','Method','집계 기준','集計方法')}</button>
 </>}
 <SiteAbout key={a.selected ? `audience-${a.selected}` : view}/>
 <Lineup/>
 </footer>
 </div>
 </main>
 {sheet==='batch'&&current&&selectedBatch&&<Modal label={title(current)} close={close}>
  <div className="ledger">{selectedBatch.map(p=><button className="ledgerRow" key={p.id} onClick={()=>open(p,current.id)}>
   <div className="work"><Cover p={p} k={kind}/><div className="titles"><b translate="no">{title(p)}</b><small>{dateText(p,t)}</small></div></div>
   {!likesOnly&&<LedgerValue point={p}/>}<LedgerValue point={likesById.get(p.id)} likes/><ChevronRight className="disclose" size={16}/>
  </button>)}</div>
 </Modal>}
 {sheet==='record'&&detail&&<Modal label={search?t('指数详情','Index details','지수 상세','指数の詳細'):t('作品详情','Post details','게시물 상세','投稿の詳細')} close={close}><RecordDetails likesOnly={likesOnly} p={detail} kind={kind} views={viewsById.get(detail.id)} likes={likesById.get(detail.id)} now={clock}/></Modal>}
 {sheet==='review'&&<Modal label={reviewName} close={close}><Review data={monthly} month={month} kind={kind} onChoose={choose}/></Modal>}
 {sheet==='info'&&<Modal label={t('统计说明','Method','집계 기준','集計方法')} close={close}>{brand?<BrandInfo/>:<><About kind={kind}/><MethodNote kind={kind}/></>}</Modal>}
 </div>
}

// Keep the recording indicator independent of chart geometry and data refresh.
function Journal({kind,active}:{kind:Kind,active:boolean}){
 const {t}=useLocale()
 const [sprite,setSprite]=useState<HTMLImageElement|null>(null)
 const canvas=useRef<HTMLCanvasElement>(null)
 const waiting=useRef(active)
 useLayoutEffect(()=>{
  const el=canvas.current
  if(!el)return
  const heading=el.closest('.reportHeading')!
  const label=el.previousElementSibling!,title=heading.querySelector('h1')!
  const date=heading.querySelector('.activeTime')
  const place=()=>{
   const end=label.getBoundingClientRect().right
   const edge=Math.max(end,title.getBoundingClientRect().right)
   const limit=(date??heading).getBoundingClientRect()
   const last=(date?limit.left:limit.right)-40-3
   // If a full timestamp leaves no room on the second line, stay on the first.
   const above=last<edge+4
   const left=above?end+14:Math.min(edge+14,last)
   el.style.setProperty('--journal-x',left-end-5+'px')
   el.style.setProperty('--journal-y',above?'0px':'16px')
  }
  place()
  const observer=new ResizeObserver(place)
  for(const node of [heading,label,title,date])if(node)observer.observe(node)
  return ()=>observer.disconnect()
 },[sprite,active])
 useEffect(()=>{
  waiting.current=active
  if(!active&&sprite&&(document.hidden||window.matchMedia('(prefers-reduced-motion: reduce)').matches))setSprite(null)
  if(!active||sprite)return
  const image=new Image()
  image.onload=()=>{if(image.naturalWidth===1280&&image.naturalHeight===1064)setSprite(image)}
  image.src='journal/'+kind+'.png'
  return ()=>{image.onload=null}
 },[kind,active,sprite])
 useEffect(()=>{
  if(!sprite)return
  const ctx=canvas.current?.getContext('2d')
  if(!ctx)return
  ctx.imageSmoothingEnabled=false
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
  let f=0,timer=0
  const draw=()=>{
   window.clearTimeout(timer)
   if(!waiting.current&&(document.hidden||reduced.matches)){setSprite(null);return}
   if(document.hidden)return
   if(reduced.matches)f=106
   ctx.clearRect(0,0,80,76)
   ctx.drawImage(sprite,80*(f%16),76*Math.floor(f/16),80,76,0,0,80,76)
   if(reduced.matches)return
   // Only the book handling speeds up. Keep the climb and writing at 60 ms.
   const delay=f<21||(f>=73&&f<142)||f>=196?60:
    (f>=38&&f<50)||(f>=61&&f<68)||(f>=157&&f<162)||(f>=175&&f<184)?30:40
   timer=window.setTimeout(()=>{
    if(f===141&&waiting.current)f=73
    else if(f===223){
     if(!waiting.current){setSprite(null);return}
     f=0
    }else f++
    draw()
   },delay)
  }
  document.addEventListener('visibilitychange',draw)
  reduced.addEventListener('change',draw)
  draw()
  return ()=>{
   window.clearTimeout(timer)
   document.removeEventListener('visibilitychange',draw)
   reduced.removeEventListener('change',draw)
  }
 },[sprite])
 const normal=t('3 小时数据记录','3-hour snapshot','공개 3시간 후 기록','公開3時間後の記録')
 if(!sprite)return normal
 return <><span>{active?t('3 小时 · 记录中','3h · Logging','3시간 · 기록 중','3時間 · 記録中'):normal}</span>
  <canvas ref={canvas} aria-hidden="true" width={80} height={76}
   style={{imageRendering:'pixelated',width:40,height:38,flex:'none',pointerEvents:'none'}}/></>
}
