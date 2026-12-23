'use client'
import {useImperativeHandle,useLayoutEffect,useRef} from 'react'
import {useChartFrame} from './chart-frame'
import {ChartNoAxesCombined} from 'lucide-react'
import {status,type Kind,type Point} from '@/lib/pulse/model'
import {monthAxis} from '@/lib/pulse/scroll'
import {barLayout,slimBar} from '@/lib/pulse/bars'
import {usePlotScroll,type BrowseProps} from './plot-scroll'
import {fmt,md,time,axis} from './visual'
import type {Bar} from './motion'
import {useLocale} from './locale'
import {isDayGroup} from '@/lib/pulse/groups'
import './combo.css'

type Props=BrowseProps & {likesOnly?:boolean,listingText:string,maximum:number,divisions:number,labelEvery:number,bars:Bar[],mode:Kind,rows:Point[],likes:Map<string,Point>,selected:number,select:(i:number)=>void,now:number}
export const likeShare=(v:number|null,l:number|null)=>v==null||v<=0||l==null?null:l/v*100
const shareText=(n:number|null)=>n==null?'—':n>0&&n<.01?'<0.01%':n.toFixed(2)+'%'
export default function Combo({events,focused,paging,overview,showOverview,likesOnly=false,listingText,maximum,divisions,labelEvery,bars,mode,rows,likes,selected,select,now}:Props){
 const {t,name,title,lang,state}=useLocale()
 const {ref:host,width:totalWidth,height:availableHeight,small,left:plotLeft,right:axisWidth,top,footer}=useChartFrame()
 const n=rows.length,current=overview?undefined:rows[selected]
 const ig=mode==='instagram'
 const word=t(ig?'浏览量':'播放量','Views','조회수',ig?'閲覧数':'再生数')
 const likesWord=t('点赞数','Likes','좋아요',ig?'いいね':'高評価')
 const shareWord=t('点赞占比','Like rate','좋아요 비율',ig?'いいね率':'高評価率')
 function missingLabel(row:Point){
   if(row.removed)return t('已删除','Deleted','삭제됨','削除済み')
   if(row.pending&&isDayGroup(row))return t('待采','Pending','대기 중','集計待ち')
   const reason=status(row,now)
   if(reason==='未满 3 小时')return t('未满3h','Under 3 h','3시간 미만','3時間未満')
   if(row.pending)return t('待采','Pending','대기 중','集計待ち')
   if(reason==='尚未发布'||reason==='开播待核'||reason==='读数待核')return state(row,now)
   return t('缺测','N/A','기록 없음','欠測')
 }
 const views=rows.map(p=>p.value),hearts=rows.map(p=>likes.get(p.id)?.value??null)
 const empty=views.every(v=>v==null)&&hearts.every(v=>v==null)
 const sameDay=rows.some((row,i)=>i>0&&row.at.slice(0,10)===rows[i-1].at.slice(0,10))
 const seconds=sameDay&&rows.some((p,i)=>i>0&&p.at.slice(0,16)===rows[i-1].at.slice(0,16))
 // The axis stays fixed when switching between charts with the same range.
 const sections=Math.floor(divisions/labelEvery)
 const ticks=empty?[]:[...Array.from({length:sections},(_,i)=>axis(maximum*(divisions-i*labelEvery)/divisions,t)),'0']
 const labels=useRef<SVGGElement>(null)
 const previousMax=useRef(maximum)
 useLayoutEffect(()=>{
   const before=previousMax.current
   previousMax.current=maximum
   if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||!labels.current||before===maximum||!labels.current.animate)return
   const offset=maximum>before?-7:7
   const transition=labels.current.animate([
    {opacity:.1,transform:'translateY('+offset+'px)'},
    {opacity:1,transform:'translateY(0)'}
   ],{duration:380,easing:'cubic-bezier(.32,0,.16,1)'})
   return ()=>transition.cancel()
 },[maximum])
 const inset=empty?0:plotLeft
 const gutter=empty?0:Math.max(axisWidth,6+Math.max(...ticks.map(v=>v.length))*(small?7:8))
 const span=Math.max(1,totalWidth-gutter-inset)
 const {cx,emphasis,pitch:step,handling,zoomed}=usePlotScroll(n,selected,select,span,focused,paging,overview,showOverview)
 useImperativeHandle(events,()=>handling)
 const calendar=overview&&n>1&&rows[0].at.slice(0,10)!==rows[n-1].at.slice(0,10)?monthAxis(rows,span):null
 const compact=span/Math.max(1,n)<(small?76:90)||!!calendar&&calendar.slots.some(({width})=>width<52)
 const dense=step<37
 const {narrow}=barLayout(calendar?.pitch??step,small)
 const tail=empty||likesOnly||compact?0:36
 const showTime=!calendar&&(sameDay||(!compact&&!empty))
 const below=footer+tail+(showTime?16:0)
 const minHeight=top+136+below
 const height=empty?83+below:Math.max(minHeight,availableHeight)
 const base=height-below
 const clampX=(x:number,pad:number)=>Math.max(pad,Math.min(span-pad,x))
 // A half pair at the edge looks like a single-metric record. Fade the
 // complete slot before a bar, count or percentage would be cut in two.
 function edgeOpacity(x:number,halfWidth:number){
  if(!zoomed)return 1
  const clearance=Math.min(x,span-x)-halfWidth
  const fade=Math.min(12,Math.max(1,step/2-halfWidth))
  return Math.min(1,Math.max(0,clearance/fade))
 }
 const summary=overview?t('全月','Full month','월 전체','月全体'):current?[current.at.slice(0,19).replace('T',' ')+' KST',title(current),
   ...likesOnly?[]:[word+' '+(current.value==null?missingLabel(current):fmt(current.value))],
   likesWord+' '+(hearts[selected]==null?missingLabel(current):fmt(hearts[selected])),
   ...likesOnly?[]:[shareWord+' '+shareText(likeShare(current.value,hearts[selected]))]].join(lang==='zh'?'，':', '):''
 // The monthly figures live in the header. Only label a selected, centred pair.
 const focus=compact&&focused&&!overview?bars[selected]:undefined
 const focusText=focus&&current&&!listingText?(focus.views!=null||focus.likes!=null?fmt(focus.views??focus.likes!):missingLabel(current)):''
 const focusPad=Math.max(28,focusText.length*4.4+3)
 const focusVisibility=edgeOpacity(cx(selected),focusPad)
 // Both figures of the chosen day, views on the left and likes on the right like the bars.
 const both=focus?.views!=null&&focus.likes!=null
 const high=dense||both     // narrow slots: figures go to the top, clear of the neighbours
 const pair=barLayout(step,small)
 const focusX=cx(selected)-(both?(pair.gap+pair.width)/2:0)
 const share=compact&&current?likeShare(current.value,hearts[selected]):null
 return <div className="pulse-combo">
 {!empty&&!likesOnly&&<div className="pc-legend"><span><i/>{word}</span><span><i/>{likesWord}</span>{(!overview||!compact)&&<span className="pc-rate">{shareWord}{compact?' '+shareText(share):''}</span>}</div>}
 {empty&&<div className="pc-empty"><ChartNoAxesCombined size={22}/><span>{listingText?listingText:current?.removed?t('原帖已删除','Post deleted','삭제된 게시물','削除済みの投稿'):current&&(current.pending||/未满|尚未发布|待核/.test(status(current,now)))?missingLabel(current):t('暂无 3 小时数据','No 3-hour readings','3시간 기록 없음','3時間後の記録はありません')}</span></div>}
 <div ref={host} className="pc-plot" style={{paddingLeft:inset,minHeight:empty?undefined:minHeight}}>
 {n>0&&<div data-narrow={narrow||undefined} data-centered={focused||undefined} className={compact?'pc-input pc-compact':'pc-input'} role="slider" tabIndex={0}
   aria-label={name(mode)+t('，左右滑动选择记录，轻点查看全月',', swipe to browse, tap or press Enter for the full month',', 좌우로 밀어 기록 선택, 탭하여 월 전체 보기','、左右にスワイプして選択、タップして月全体を表示')}
   aria-valuemin={overview?0:1} aria-valuemax={n} aria-valuenow={overview?0:selected+1} aria-valuetext={summary}
   onKeyDown={e=>{
     if(e.key==='Enter'||e.key===' '){e.preventDefault();showOverview();return}
     const next=({ArrowLeft:selected-1,ArrowDown:selected-1,ArrowRight:selected+1,ArrowUp:selected+1,Home:0,End:n-1} as Record<string,number>)[e.key]
     if(next!=null){e.preventDefault();select(Math.max(0,Math.min(n-1,next)))}
   }}
>
 <svg className={!availableHeight&&!empty?'pc-initial':undefined} width={span} height={height} viewBox={'0 0 '+span+' '+height} aria-hidden="true">
 {!empty&&<>
 {Array.from({length:divisions+1},(_,i)=><line key={i} x1="0" x2={span}
  y1={base-(base-top)*i/divisions} y2={base-(base-top)*i/divisions} opacity={i&&(divisions-i)%labelEvery ? .38 : 1} stroke="var(--grid)" strokeDasharray={i?'3 4':undefined}/>)}
 </>}
 <g className="plotContent">
 {rows.map((row,i)=>{
   const slot=calendar?.slots[i]
   const x=slot?.x??cx(i),v=views[i],l=hearts[i],pct=likeShare(views[i],l)
   const bar=bars[i]
   const h=bar.height*(base-top),b=bar.fill*(base-top)
   const power=emphasis(i)
   const single=v==null||l==null
   const available=slot?.width??step
   const {width:col,gap,narrow:thin}=barLayout(available,small)
   const w=likesOnly?Math.min(small?30:50,available*.54):thin&&single?Math.min(available*.5,col*1.5):col
   const missing=v==null&&l==null,active=!overview&&selected===i
   const left=single?x-w/2:x-gap/2-w,right=single?x-w/2:x+gap/2
   const cap=Math.min(available-4,available>96?75:64)
   const halfBar=single?w/2:w+gap/2
   const level=!single&&Math.abs(h-b)<18     // tops too close for two labels in a column each
   const halfSlot=compact?halfBar:Math.max(halfBar,Math.min(step*.48,45))
   const visibility=slot?1:edgeOpacity(x,halfSlot)
   if(!visibility)return null
   const markDate=step>=37||active||(i%Math.ceil(42/step)===0&&Math.abs(i-selected)*step>=37)
   const timestamp=seconds&&(dense||step>=52)?row.at.slice(11,19):time(row.at)
   const dateVisibility=compact?edgeOpacity(x,17):1
   const timeVisibility=timestamp.length>5?edgeOpacity(x,25):dateVisibility
   const waiting=missing&&(row.pending||/未满|尚未发布|待核/.test(status(row,now)))
   return <g key={row.id} opacity={visibility*(focused ? .68+.32*power:1)} className={active?'pc-current':'pc-nearby'}>
    {!empty&&<>
     {missing&&active&&listingText&&<line x1={x} x2={x} y1={top} y2={base} stroke="var(--color)" opacity=".33" strokeDasharray="2 5"/>}
     {missing?((dense||available<15)&&!waiting||active&&listingText?null:<text x={x} y={(base+top)/2} textAnchor="middle">{compact?(active||available<12||x<9||x>span-9?'':waiting?'…':'—'):missingLabel(row)}</text>):<>
     {v!=null&&<path className="pc-bar" d={slimBar(left,base,w,h)}/>}
     {l!=null&&<path className="pc-likes" fill="var(--like)" d={slimBar(right,base,w,b)}/>}
     {!overview&&!compact&&(single?
      <text className={v==null?'pc-count pc-like-count':'pc-count'} x={x} y={base-Math.max(h,b)-9} textAnchor="middle">{fmt(bar.views??bar.likes??0)}</text>:<>
      <text className="pc-count" x={level?x-3:left+w/2} y={base-h-9} textAnchor={level?'end':'middle'}>{fmt(bar.views??0)}</text>
      {active&&<text className="pc-count pc-like-count" x={level?x+3:right+w/2} y={base-(level?h:b)-9} textAnchor={level?'start':'middle'}>{fmt(bar.likes??0)}</text>}
     </>)}
     </>}
     {!likesOnly&&!compact&&pct!=null&&<rect className="pc-pill" x={x-cap/2} y={base+10} width={cap} height="24" rx="8"/>}
     {!likesOnly&&!compact&&<text className="pc-pct" x={x} y={base+27} textAnchor="middle">{shareText(pct)}</text>}
    </>}
    {!calendar&&(compact?<>
     {markDate&&dateVisibility>0&&<text opacity={dateVisibility} className={active?'pc-date pc-selected-date':'pc-date'} x={x} y={base+21} textAnchor="middle">{md(row.at)}</text>}
     {sameDay&&(!dense||active)&&timeVisibility>0&&<text opacity={timeVisibility} className="pc-time" x={dense&&!zoomed?clampX(x,seconds?27:17):x} y={base+37}
       textAnchor="middle">{timestamp}</text>}
    </>:
    <text className="pc-date" x={x} y={base+tail+21} textAnchor="middle">{md(row.at)}
     {showTime&&<tspan className="pc-time" x={x} dy="16">{seconds?row.at.slice(11,19):time(row.at)}</tspan>}
    </text>)}
   </g>
 })}
 {calendar?.ticks.map(({day,x,label})=><text key={day} className="pc-date" x={x} y={base+tail+21} textAnchor="middle">{label}</text>)}
 {!empty&&focus&&focusText&&focusVisibility>0&&<g className="pc-current" opacity={focusVisibility}>
  {high&&(focus.views!=null||focus.likes!=null)&&<line x1={focusX} x2={focusX} y1={top-5}
   y2={base-(focus.views==null?focus.fill:focus.height)*(base-top)-2} stroke={focus.views==null?'var(--like)':'currentColor'} strokeDasharray="2 3" opacity=".65"/>}
  {(()=>{
   const y=focus.views==null&&focus.likes==null?(base+top)/2:high?top-11:base-Math.max(focus.height,focus.fill)*(base-top)-9
   const middle=cx(selected)
   return both?<><text className="pc-count" textAnchor="end" x={middle-5} y={y}>{focusText}</text>
    <text className="pc-count pc-like-count" textAnchor="start" x={middle+5} y={y}>{fmt(focus.likes!)}</text></>:
    <text className={focus.views==null&&focus.likes!=null?'pc-count pc-like-count':'pc-count'} textAnchor="middle" x={middle} y={y}>{focusText}</text>
  })()}
 </g>}
 </g>
 </svg>
 </div>}
 {!empty&&<svg className="pc-axis" width={gutter} height={base+12} role="img"
  aria-label={t('纵轴','Vertical axis','세로축','縦軸')+' '+ticks.slice().reverse().join(' · ')}>
  <g ref={labels}>
   {ticks.slice(0,-1).map((tick,i)=><text key={i} x={gutter-1} y={top+(base-top)*i*labelEvery/divisions} dy=".34em" textAnchor="end">{tick}</text>)}
  </g>
  <text x={gutter-1} y={base} dy=".34em" textAnchor="end">0</text>
 </svg>}
 </div>
 </div>
}
