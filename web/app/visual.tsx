'use client'
import {useLocale} from './locale'
import {asset} from '@/lib/base'
import {isReel} from '@/lib/pulse/groups'
import {sidebarScale,validCount,type audienceScale} from '@/lib/pulse/chart-scale'
import {monthAxis} from '@/lib/pulse/scroll'
import {dayCurve,sparkTrend} from '@/lib/pulse/curve'
import Remine from './remine'
import {usePlotScroll,type BrowseProps} from './plot-scroll'
import {useImperativeHandle,useState,useId, type CSSProperties} from 'react'
import {useChartFrame} from './chart-frame'
import {Radio,ChartNoAxesCombined,Clock3,Trophy} from 'lucide-react'
import {shownKinds, type Point,type Kind,type Data,DAY,dayAt,precise,youtubeID} from '@/lib/pulse/model'

export const meta={
 video:{name:'YouTube 长视频',short:'长视频',tone:'#ef4046',dark:'#ff696c',home:'https://www.youtube.com/@RESCENE_official/videos'},
 shorts:{name:'YouTube Shorts',short:'Shorts',tone:'#f18a18',dark:'#ffab46',home:'https://www.youtube.com/@RESCENE_official/shorts'},
 live:{name:'YouTube 直播',short:'直播',tone:'#8653e9',dark:'#b594ff',home:'https://www.youtube.com/@RESCENE_official/streams'},
 tiktok:{name:'TikTok',short:'TikTok',tone:'#008489',dark:'#50ded9',home:'https://www.tiktok.com/@rescene_official'},
 instagram:{name:'Instagram',short:'IG',tone:'#df3e91',dark:'#ff75b3',home:'https://www.instagram.com/rescene_official/'},
 google:{name:'Google Trends',short:'Google',tone:'#1875ee',dark:'#61a7ff',home:'https://trends.google.com/trends/explore?geo=KR&q=%EB%A6%AC%EC%84%BC%EB%8A%90%20%2B%20RESCENE'},
 naver:{name:'Naver DataLab',short:'Naver',tone:'#0ca75d',dark:'#40d78b',home:'https://datalab.naver.com/keyword/trendSearch.naver'}
} as const
const sections={
 brand:{tone:'#526bc2',dark:'#afc1ff'},
 honors:{tone:'#916213',dark:'#ebc67d'}
}
export type View=Kind|keyof typeof sections
export function tones(kind:View){
 const {tone,dark}=kind==='brand'||kind==='honors'?sections[kind]:meta[kind]
 return {'--day':tone,'--night':dark} as CSSProperties
}
const formatter=new Intl.NumberFormat('en-US',{maximumFractionDigits:2})
export const fmt=(n:number)=>formatter.format(n)
export const counter=(n:number|null|undefined,p:number)=>n==null?'—':fmt(p===1?n:Math.floor(n*p))
export const md=(s:string)=>s.slice(5,7)+'/'+s.slice(8,10)
export const time=(s:string)=>s.slice(11,16)
export const stamp=(s:string)=>md(s)+' '+time(s)
export const cnDate=(s:string)=>Number(s.slice(5,7))+' 月 '+Number(s.slice(8,10))+' 日'
export const isSearch=(k:Kind)=>k==='naver'||k==='google'
export const kindList=shownKinds
// Align the painted shapes within the same square at every display size.
// Filled symbols need slightly more breathing room than open strokes.
function PlatformIcon({k}:{k:View}){
 switch(k){
  case 'video':return <svg viewBox="0 0 28 28">
   <rect fill="currentColor" x="1.5" y="5" width="25" height="18" rx="5.5"/>
   <path fill="white" d="M11.5 9.8v8.4L18.7 14Z"/>
  </svg>
  case 'shorts':return <svg viewBox="-.15 -.35 29 29">
   <path fill="currentColor" d="M18.9 1.5 7 7.3A5.3 5.3 0 0 0 7 17l1.4.6-2.1 1a4.5 4.5 0 0 0 4 8l11.5-5.9a5.3 5.3 0 0 0 .1-9.5l-1.5-.7 2-1a4.4 4.4 0 0 0-3.5-8Z"/>
   <path fill="white" d="M11.5 9.8v8.4L18.7 14Z"/>
  </svg>
  case 'live':return <Radio strokeWidth={2.35}/>
  case 'instagram':return <svg viewBox="-1 -1 26 26" fill="none">
   <rect x="2" y="2" width="20" height="20" rx="5.8" stroke="currentColor" strokeWidth="2.25"/>
   <circle cx="12" cy="12" r="4.65" stroke="currentColor" strokeWidth="2.15"/>
   <circle cx="17.95" cy="6.05" r="1.35" fill="currentColor"/>
  </svg>
  case 'tiktok':return <svg viewBox="0 0 24 24">
   <path fill="currentColor" d="M12.1 1.5h3.7a5.8 5.8 0 0 0 5.8 5.7V11a9.6 9.6 0 0 1-5.8-2v6.8a6.7 6.7 0 1 1-5.3-6.55v3.92a2.95 2.95 0 1 0 1.6 2.63Z"/>
  </svg>
  case 'google':return <svg viewBox=".15 .5 27 27">
   <path fill="currentColor" d="M25 12.5h-11v4.1h6.5a6.5 6.5 0 0 1-6.5 4.8 7.4 7.4 0 1 1 5.1-12.7l3.2-3.2A11.9 11.9 0 1 0 14 25.9c6.7 0 11.2-4.8 11.2-11.4 0-.7-.1-1.4-.2-2Z"/>
  </svg>
  case 'naver':return <svg viewBox=".75 .75 26.5 26.5">
   <path fill="currentColor" d="M3.6 3.7h6.5l7.7 11.4V3.7h6.6v20.6h-6.6l-7.6-11.4v11.4H3.6Z"/>
  </svg>
  case 'brand':return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinejoin="round">
   <path d="M7.6 15.2 6.4 22l5.6-3 5.6 3-1.2-6.8"/>
   <circle cx="12" cy="9.4" r="7.25"/>
  </svg>
  case 'honors':return <Trophy strokeWidth={2.2} viewBox="-1 -1 26 26"/>
 }
}
export function Mark({k}:{k:View}){
 return <span className={'mark '+k} style={tones(k)} aria-hidden="true"><PlatformIcon k={k}/></span>
}
type XY={x:number,y:number}
const segments=(pts:(XY|null)[])=>{const groups:XY[][]=[];let part:XY[]=[];for(const p of pts){if(p){if(!part.length)groups.push(part);part.push(p)}else part=[]}return groups}
function Spark({rows,maximum,kind}:{rows:Point[],maximum:number,kind:Kind}){
 const {t}=useLocale()
 const first=rows.findIndex(validCount)
 if(first<0)return null
 let last=rows.length-1
 while(!validCount(rows[last]))last--
 const samples=rows.slice(first,last+1)
 const points=samples.map((p,i)=>!validCount(p)?null:{
  x:samples.length===1?38:3+70*i/(samples.length-1),
  y:29-26*p.value!/maximum
 })
 const label=isSearch(kind)?t('每日搜索指数','Daily search index','일별 검색 지수','日別検索指数'):
  kind==='instagram'?t('3 小时日均','3-hour daily average','3시간 일평균','3時間後の日平均'):
  t('3 小时播放量','3-hour views','3시간 조회수','3時間後の再生数')
 const range=md(rows[first].at)+(first===last?'':'–'+md(rows[last].at))
 const pathPoints=isSearch(kind)?points.flatMap((p,i)=>i&&dayAt(samples[i].at)-dayAt(samples[i-1].at)!==DAY?[null,p]:[p]):points
 return <svg className="spark" viewBox="0 0 76 32" aria-hidden="true">
  <title>{label+' · 0–'+axis(maximum,t)+' · '+range+' KST'}</title>
  <rect width="76" height="32" fill="transparent"/>
  {segments(pathPoints).map((part,i)=>part.length===1?
   <circle key={i} cx={part[0].x} cy={part[0].y} r="1.65" fill="currentColor"/>:
   <path key={i} d={dayCurve(sparkTrend(part)).path} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" fill="none"/>
  )}
 </svg>
}
export function List({selected,data,choose,days}:{selected:View|null,data:Data,choose:(k:View)=>void,days:Partial<Record<Kind,Point[]>>}){
 const {t,short}=useLocale()
 const scale=sidebarScale(data,days.instagram??[])
 function caption(k:Kind,n:number){
  if(isSearch(k))return t('每日搜索指数','Daily search index','일별 검색 지수','日別検索指数')
  if(k==='instagram')return t('官方发布','Posts','공식 게시물','公式投稿')+' · '+n+t(' 篇',n===1?' post':' posts','개','件')
  const name=k==='tiktok'?t('视频','Videos','동영상','動画'):'YouTube'
  const unit=k==='live'?t(' 场',n===1?' live':' lives','회','回'):t(' 条',n===1?' post':' posts','개','件')
  return name+' · '+n+unit
 }
 return <div className="watchlist">
 {[shownKinds.slice(0,5),shownKinds.slice(5)].map((group,g)=><div className="group" key={g}>
 <h3>{g?t('搜索、榜单与成就','Search, charts & honors','검색·순위·수상','検索・ランキング・受賞'):t('官方内容','Official posts','공식 콘텐츠','公式コンテンツ')}</h3>
 {group.map(k=>{
 const rows=days[k]??data.tracks[k]??[]
 return <button type="button" key={k} style={tones(k)} className={'watch'+(selected===k?' active':'')} onClick={()=>choose(k)} aria-pressed={selected===k}>
 <Mark k={k}/><span className="watchtitle">{k==='instagram'?'Instagram':short(k)}<small>{caption(k,(data.tracks[k]??[]).length)}</small></span>
 <Spark rows={rows} maximum={scale[k]} kind={k}/>
 </button>})}
 {g===1&&<button type="button" className={'watch'+(selected==='brand'?' active':'')} style={tones('brand')} aria-pressed={selected==='brand'} onClick={()=>choose('brand')}>
  <Mark k="brand"/><span className="watchtitle">{t('品牌月报','Brand report','브랜드평판','ブランド月報')}<small>{t('韩国品牌评价','Korean brand reputation','한국 브랜드평판','韓国ブランド評判')}</small></span>
 </button>}
 {g===1&&<button type="button" className={'watch'+(selected==='honors'?' active':'')} style={tones('honors')} aria-pressed={selected==='honors'} onClick={()=>choose('honors')}>
  <Mark k="honors"/><span className="watchtitle">{t('奖项与成就','Awards & honors','수상 및 위촉','受賞・就任歴')}<small>{t('按年份查看','Browse by year','연도별 보기','年別に表示')}</small></span>
 </button>}
 </div>)}
 </div>
}

type Translate=(zh:string,en:string,ko:string,ja:string)=>string
export function axis(v:number,t:Translate){
 if(v<10000)return fmt(v)
 const tenThousands=fmt(v/10000)
 return t(tenThousands+'万',v>=1e6?fmt(v/1e6)+'M':fmt(v/1e3)+'K',tenThousands+'만',tenThousands+'万')
}
type GraphProps=BrowseProps & {audience?:string,scale?:ReturnType<typeof audienceScale>,progress?:number,rows:Point[],selected:number,select:(i:number)=>void,mode:Kind}
export function Curve({audience,scale,events,focused,paging,overview,showOverview,progress=1,rows,selected,select,mode}:GraphProps){
 const {t,name,date}=useLocale()
 const {ref:host,width,height,small,left:inset,right:axisWidth,top:pad,footer}=useChartFrame()
 const uid='grad'+useId().replace(/[^a-zA-Z0-9]/g,'')
 // Leave room above REMINE at a peak without changing the vertical scale.
 const vals=rows.flatMap(p=>p.value===null?[]:[p.value])
 const {low,step,divisions,labelEvery}=scale??{low:0,step:25,divisions:4,labelEvery:1}
 const top=low+step*divisions
 const minHeight=pad+Math.max(150,18*divisions/labelEvery)+footer
 const H=Math.max(minHeight,height),zero=H-footer
 // Keep the curve's ten-pixel endpoint allowance inside the shared grid.
 const left=inset+10,right=width-axisWidth-9
 const n=rows.length
 const span=right-left
 const {center,handling,cursor,home,dragging}=usePlotScroll(n,selected,select,span,focused,paging,overview,showOverview,selected)
 useImperativeHandle(events,()=>handling)
 const {ticks,slots,pitch}=monthAxis(rows,span)
 // Interpolate the camera between real samples, including across missing days.
 const mid=(n-1)/2
 const idx=Math.max(0,Math.min(n-2,Math.floor(center)))
 const a=slots[idx]?.x??span/2,b=slots[idx+1]?.x??a+pitch
 const offset=overview?(mid-center)*pitch:span/2-a-(b-a)*(center-idx)
 const x=(i:number)=>left+offset+slots[i].x
 const y=(v:number)=>zero-(v-low)/(top-low)*(zero-pad)
 const coords=rows.map((p,i)=>p.value==null?null:{x:x(i),y:y(p.value*progress)})
 const gapBefore=(i:number)=>i>0&&i<n&&dayAt(rows[i].at)-dayAt(rows[i-1].at)!==DAY
 const pathCoords=coords.flatMap((pt,i)=>gapBefore(i)?[null,pt]:[pt])
 const parts=segments(pathCoords).map(points=>({points,first:coords.indexOf(points[0]),...dayCurve(points)}))
 const day=overview?selected:cursor
 const segmentAt=(index:number)=>parts.find(part=>index>=part.first&&index<=part.first+part.points.length-1)
 const tracked=segmentAt(day)
 const source=home!=null?segmentAt(cursor):undefined
 const active=tracked?tracked.at(day-tracked.first):coords[selected]
 const p=rows[selected]
 const selectedText=overview?t('全月','Full month','월 전체','月全体'):p?[date(p.at),p.value==null?'—':fmt(p.value)].join(' · '):''
 return <div ref={host} className="curve" style={{minHeight:vals.length?minHeight:138}}>{!vals.length?
 <div className="empty"><div className="emptyIcon">{n?<Clock3/>:<ChartNoAxesCombined/>}</div>
 <b>{!n?t('这段时间没有记录','No records for these dates','이 기간에 기록이 없습니다','この期間の記録はありません'):t('暂无搜索指数','No search data yet','검색 지수 없음','検索指数は未取得です')}</b>
 <p>{!n?t('可用下方日历切换月份','Use the calendar to change months','아래 달력에서 다른 달을 선택하세요','下のカレンダーで月を変更できます'):t('等待更新','Awaiting update','업데이트 대기 중','更新待ち')}</p></div>:
 <div className="chartinput" data-centered={focused||undefined} tabIndex={0} role="slider" aria-label={t('左右滑动选择记录，轻点查看全月','Swipe to browse, tap or press Enter for the full month','좌우로 밀어 기록 선택, 탭하여 월 전체 보기','左右にスワイプして選択、タップして月全体を表示')} aria-valuenow={overview?0:selected+1} aria-valuemin={overview?0:1} aria-valuemax={n} aria-valuetext={selectedText}
 onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showOverview();return}const i=({ArrowLeft:selected-1,ArrowRight:selected+1,Home:0,End:n-1} as Record<string,number>)[e.key];if(i!=null){e.preventDefault();select(Math.min(n-1,Math.max(0,i)))}}}
 >
 {(!audience||height>0)&&<svg role="img" width={width} height={H} aria-label={(audience||name(mode))+t('趋势，'+vals.length+' 个有效点',' chart, '+vals.length+(vals.length===1?' reading':' readings'),' 추이, 측정값 '+vals.length+'개','の推移、測定値'+vals.length+'件')} viewBox={'0 0 '+width+' '+H}>
 <defs><linearGradient id={uid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".21"/><stop offset=".78" stopColor="currentColor" stopOpacity=".05"/><stop offset="1" stopColor="currentColor" stopOpacity=".012"/></linearGradient></defs>
 {Array.from({length:divisions+1},(_,i)=>{
  const value=low+i*step,pos=y(value),major=i%labelEvery===0
  return <g key={i}>
   <line className="gridline" x1={left-10} y1={pos} x2={right+9} y2={pos} opacity={major?1:.38} strokeDasharray={i?'3 4':undefined}/>
   {major&&<text x={width-1} y={pos+4.5} textAnchor="end">{axis(value,t)}</text>}
  </g>
 })}
 <defs><clipPath id={uid+'clip'}><rect x={left-14} y="0" width={right-left+28} height={H}/></clipPath></defs>
 <g clipPath={'url(#'+uid+'clip)'}>
 {parts.map(({points:a,path},i)=>a.length>1?<g key={i}>
 <path d={path+'V'+zero+'H'+a[0].x+'Z'} fill={'url(#'+uid+')'}/>
 <path d={path} fill="none" stroke="currentColor" strokeWidth={small?2.25:2.65} strokeLinejoin="round" strokeLinecap="round"/>
 </g>:(audience||overview&&a[0]!==active)?<circle key={i} cx={a[0].x} cy={a[0].y} r={2.5} fill="currentColor"/>:null)}
 {active&&!overview&&<g pointerEvents="none">
  <line stroke="currentColor" strokeDasharray="3 4" opacity=".46" x1={active.x} y1={active.y} x2={active.x} y2={zero}/>
 </g>}
 {ticks.map(tick=>{
  const pos=left+offset+tick.x
  if(pos<left+6||pos>right-6)return null
  return <text key={tick.day} x={pos} y={zero+21} textAnchor="middle" className={!overview&&Number(p?.at.slice(8,10))===tick.day?'hot':''}>{tick.label}</text>
 })}
 {active&&<>
  {tracked?.points.length===1&&<path d={`M${active.x-3},${active.y}h6`} stroke="currentColor" strokeWidth="2.25" strokeLinecap="round"/>}
  <Remine dragging={dragging} point={active} pitch={pitch} segment={tracked?rows[tracked.first].id+':'+tracked.points.length:undefined} at={tracked?.at}
   index={day-(tracked?.first??0)} overview={overview} home={home}
   origin={source?{at:source.at,index:cursor-source.first,size:source.points.length,pitch}:undefined}/>
 </>}
 </g>
 </svg>}</div>}
 </div>
}
export function dateText(p:Point,t:Translate=zh=>zh){
 if(!p.item)return t(cnDate(p.at),md(p.at),Number(p.at.slice(5,7))+'월 '+Number(p.at.slice(8,10))+'일',Number(p.at.slice(5,7))+'月'+Number(p.at.slice(8,10))+'日')
 if(precise(p.item))return md(p.at)+' '+p.at.slice(11,19)
 return stamp(p.at)+' '+(p.item.timeBasis==='scheduled'?t('预告','Scheduled','예정','配信予定'):t('回放','Replay','다시보기','アーカイブ'))
}

export function Cover({p,k}:{p:Point,k:Kind}){
 const {t,month,title}=useLocale()
 const [failed,fail]=useState('')
 if(!p.item)return <div className="daytile"><span>{month(p.at)}</span>{p.at.slice(8,10)}</div>
 const code=p.id.slice(3)
 const src=k==='tiktok'?asset('/tiktok/'+code+'.webp'):
  k==='instagram'?asset('/instagram/'+code+'.jpg'):'https://i.ytimg.com/vi/'+youtubeID(p.item.url)+'/mqdefault.jpg'
 return <span className={'cover '+k+(isReel(p)?' reel':'')}><Mark k={k}/>{failed!==src&&<img key={src} loading={k==='tiktok'?'lazy':undefined} decoding="async" referrerPolicy="no-referrer" src={src} onError={()=>fail(src)} alt={title(p)+' · '+t('封面','Cover','표지','カバー')}/>}</span>
}
