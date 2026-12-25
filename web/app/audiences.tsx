'use client'
import {useState,useEffect,useRef} from 'react'
import {ArrowUp,ArrowDown,Minus} from 'lucide-react'
import {platforms,type seed,combineAudience,difference,tierSize,displayRows,links,type Platform,type DayCount} from '@/lib/pulse/audience'
import {newestFirst} from '@/lib/pulse/record-order'
import {audienceScale} from '@/lib/pulse/chart-scale'
import {type Point} from '@/lib/pulse/model'
import {useLocale} from './locale'
import {readFeed} from '@/lib/source'
import {SpotifyIcon} from './spotify'
import {Mark,Curve,fmt,md} from './visual'
import MonthPicker from './month-picker'
import {usePlotPanel} from './plot-scroll'
import {useTouchAxis} from './touch-axis'
import './subscribers.css'
import './audiences.css'
const themes={youtube:'video',spotify:'naver',instagram:'instagram',tiktok:'tiktok'} as const
export function useAudience(initial:typeof seed){
 const [data,set]=useState(initial)
 const [selected,select]=useState<Platform|null>(null)
 useEffect(()=>{
  const params=new URLSearchParams(location.search)
  const p=params.get('audience') as Platform
  if(platforms.includes(p))select(p)
  let active=true,busy=false
  async function sync(){
   if(document.hidden||busy)return
   busy=true
   try{
    {const next=await readFeed<typeof seed>('audience.json',AbortSignal.timeout(18000))
     if(active)set(old=>{
      const merged={...old}
      for(const k of platforms)if(Array.isArray(next[k])&&next[k].length)merged[k]=combineAudience(k,old[k],next[k])
      return merged
     })}
   }catch{}finally{busy=false}
  }
  void sync()
  const timer=setInterval(sync,60000)
  document.addEventListener('visibilitychange',sync)
  return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',sync)}
 },[])
 function pick(p:Platform|null){
  select(p)
  const u=new URL(location.href)
  if(u.hash==="#about")u.hash=""
  if(p)u.searchParams.set('audience',p)
  else u.searchParams.delete('audience')
  history.replaceState(null,'',u)
 }
 return {data,selected,pick}
}
type Controller=ReturnType<typeof useAudience>
function useLabels(){
 const {t}=useLocale()
 return {tiktok:'TikTok '+t('粉丝','followers','팔로워','フォロワー'),youtube:'YouTube '+t('订阅','subscribers','구독자','登録者'),spotify:'Spotify '+t('月听众','monthly listeners','월간 리스너','月間リスナー'),instagram:'Instagram '+t('粉丝','followers','팔로워','フォロワー')}
}
const showsTier=(k:Platform)=>k==='youtube'
function useNumber(){
 const {t}=useLocale()
 return (k:Platform,n:number)=>{
  if(!showsTier(k))return fmt(n)
  const compact=n>=1e6?(n/1e6).toFixed(2)+'M':fmt(n/1000)+'K'
  return t(fmt(n/10000)+' 万',compact,fmt(n/10000)+'만',fmt(n/10000)+'万')
 }
}
function useChange(){
 const {t}=useLocale()
 return (k:Platform,d:number|null)=>{
  if(showsTier(k)&&d!==null)return d>0?t('升档','Higher','상승','上昇'):
   d<0?t('降档','Lower','하락','下降'):t('同档','Same range','같은 구간','同じ範囲')
  return d==null?'':d===0?'—':(d>0?'+':'−')+fmt(Math.abs(d))
 }
}
export function AudienceTop({a}:{a:Controller}){
 const labels=useLabels(),num=useNumber(),change=useChange(),{t}=useLocale()
 return <div className="audienceRow">{platforms.map(k=>{
  const rows=displayRows(k,a.data[k]),last=rows.at(-1)!,d=difference(rows,rows.length-1)
  const Icon=!d?Minus:d>0?ArrowUp:ArrowDown
  const hint=t('较上次记录','vs previous','직전 대비','前回比')
  return <button key={k} className="subscriptions" aria-pressed={a.selected===k} aria-label={[labels[k],num(k,last.count),last.date,d===null?'':hint+' '+change(k,d)].join(' ')} onClick={()=>{if(a.selected!==k)a.pick(k)}}>
   <span className="audienceLabel">{k==='spotify'?<SpotifyIcon/>:<Mark k={themes[k]}/>}{labels[k]}</span>
   <strong>{num(k,last.count)}{d!==null&&<Icon className={!d?'flat':d>0?'up':'down'} size={15} aria-hidden="true"/>}</strong>
  </button>
 })}</div>
}
export function AudienceGraph({k,data}:{k:Platform,data:Record<Platform,DayCount[]>}){
 const {t}=useLocale(),labels=useLabels(),num=useNumber(),change=useChange()
 const all=displayRows(k,data[k])
 const months=[...new Set(all.map(r=>r.date.slice(0,7)))]
 const [pinned,pin]=useState(''),[choice,pick]=useState(''),[expanded,expand]=useState(false)
 const month=pinned||months.at(-1)!,days=all.filter(r=>r.date.startsWith(month))
 const index=days.findIndex(r=>r.date===choice),selected=index<0?days.length-1:index
 // The month as a whole is measured from its first day, a chosen day from the one before.
 const whole=index<0&&days.length>1
 const now=days[selected],delta=whole?now.count-days[0].count:difference(all,all.indexOf(now))
 const unit=tierSize(k)
 const rows:Point[]=days.map(r=>({id:r.date,at:r.date,label:labels[k],source:links[k],reviewed:'',value:r.count}))
 const {events,bind}=usePlotPanel(),panel=useRef<HTMLElement>(null)
 useTouchAxis(panel)
 function show(m:string){pin(m);pick('');expand(false)}
 const pos=months.indexOf(month)
 const paging={canTurn:(d:number)=>!!months[pos+d],turn:(d:number)=>{if(!months[pos+d])return false;show(months[pos+d]);return true}}
 return <>
 <section ref={panel} className="panel mainpanel countGraph" {...bind}>
 <div className="heading"><h1>{labels[k]}</h1><MonthPicker available={months} first={months[0]} last={months.at(-1)!} month={month} onChange={show}/></div>
 <div className="countStats">
  <small>{now.date.replaceAll('-','/')}</small>
  {delta!=null&&<small>{whole?t('较月初','since '+md(days[0].date),'월초 대비','月初比'):t('较上次记录','vs previous','직전 대비','前回比')}</small>}
  <strong>{num(k,now.count)}</strong>
  {delta!=null&&<b className={delta>0?'up':delta<0?'down':'flat'}>{whole&&showsTier(k)&&delta?t('约 ','~','약 ','約')+(delta>0?'+':'−')+num(k,Math.abs(delta)):change(k,delta)}</b>}
 </div>
 <Curve key={month} events={events} focused={index>=0&&days.length>1} paging={paging} overview={index<0} showOverview={()=>pick('')} rows={rows} selected={selected} select={i=>pick(days[i].date)} mode={themes[k]} audience={labels[k]} scale={audienceScale(days)}/>
 {showsTier(k)&&<p className="countPrecision">{t(
  labels[k]+'数每 '+(unit===10000?'1 万人':fmt(unit)+' 人')+' 一档，升降档不代表实际增减人数。',
  labels[k]+' are shown in steps of '+fmt(unit)+'. A change of tier does not show the exact gain or loss.',
  labels[k]+' 수는 '+(unit===10000?'1만':fmt(unit))+' 명 단위로 표시됩니다. 구간 변화는 실제 증감 인원과 다를 수 있습니다.',
  labels[k]+'は'+(unit===10000?'1万':fmt(unit))+'人単位で表示され、段階の変化から正確な増減人数はわかりません。'
 )}</p>}
 <div className="graphcaption"><span>{t('本月收录 '+days.length+' 天',days.length+' days',days.length+'일',days.length+'日')}</span></div>
 </section>
 <section className="panel records"><div className="rowheading"><h2>{labels[k]} · {t('记录','History','기록','履歴')}</h2></div>
 {newestFirst(days,r=>r.date,expanded?undefined:5).map(r=>{const diff=difference(all,all.indexOf(r));return <button className="countRow" key={r.date} aria-pressed={choice===r.date} onClick={()=>pick(r.date)}><span>{md(r.date)}</span><b>{num(k,r.count)}</b><span className={!diff?'flat':diff>0?'up':'down'}>{change(k,diff)}</span></button>})}
 {days.length>5&&<button className="more" aria-expanded={expanded} onClick={()=>expand(!expanded)}>{expanded?t('收起','Less','접기','閉じる'):t('展开','More','더 보기','もっと見る')}</button>}
 </section></>
}
