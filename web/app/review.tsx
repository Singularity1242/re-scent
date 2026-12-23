'use client'
import {ChevronRight} from 'lucide-react'
import {shownKinds,type Data,type Kind} from '@/lib/pulse/model'
import {Mark,tones} from './visual'
import {useLocale} from './locale'

type Props={data:Data,month:string,kind:Kind,onChoose:(k:Kind)=>void}
export default function Review({data,month,kind,onChoose}:Props){
 const {t,short}=useLocale()
 function total(k:Kind){
  const n=data.tracks[k].length
  if(k==='live')return n+t(' 场',n===1?' stream':' streams','회','回')
  if(k==='instagram')return n+t(' 篇',n===1?' post':' posts','개','件')
  return n+t(' 条',n===1?' post':' posts','개','件')
 }
 return <div className="details monthReview">
  <div className="monthReviewDate"><strong>{month.replace('-','.')}</strong><span>KST</span></div>
  {[shownKinds.slice(0,5),shownKinds.slice(5)].map((list,i)=><section key={i} className={i?'reviewSearch':undefined}>
   <h4>{i?t('搜索趋势','Search trends','검색 추이','検索トレンド'):t('本站收录的官方发布','Official posts on file','기록된 공식 게시물','収録した公式投稿')}</h4>
   {list.map(k=><button key={k} type="button" onClick={()=>onChoose(k)} style={tones(k)} aria-current={k===kind?'true':undefined}>
    <Mark k={k}/><span>{k==='instagram'?'Instagram':short(k)}</span>{i===0&&<b>{total(k)}</b>}<ChevronRight size={16} aria-hidden="true"/>
   </button>)}
  </section>)}
  <p>{t('按发布或实际开播日期统计。','Counts use the publication or actual start date.','게시일 또는 실제 시작일을 기준으로 집계합니다.','公開日または実際の開始日で集計します。')}</p>
 </div>
}
