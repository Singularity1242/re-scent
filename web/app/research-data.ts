import {EVENT,THREE,kst,pointsFor,precise,tolerance,type Data,type Channel,type Point} from '@/lib/pulse/model'
import {groupByDay,isDaily} from '@/lib/pulse/groups'

export const channels=['video','shorts','live','instagram'] as const
// An item may carry the other metric's timestamp. Only report a time for
// a metric we actually have, and prefer its per-metric observation.
export function sampledAt(p?:Point){
 return p?.value==null?undefined:p.observed??p.item?.observed
}
export function sampleMode(p?:Point,now=Infinity){
 if(!p?.item||p.value==null||p.pending||p.conflict||p.conflictTime||!precise(p.item)||p.at!==p.item.at||
   !Number.isSafeInteger(p.value)||p.value<0)return 'missing'
 const observed=Date.parse(sampledAt(p)??'')
 const gap=Math.abs(observed-Date.parse(p.at)-THREE)
 if(!(observed<=now&&observed<=Date.parse(p.reviewed)))return 'missing'
 if(gap===0&&!p.approximate)return 'exact'
 if(gap>0&&gap<=tolerance(p.at,p.id))return gap<=300000?'within_5m':'within_20m'
 return p.approximate?'reference':'missing'
}
export function exactMetric(p:Point|undefined,now:number){
 return sampleMode(p,now)==='exact'&&!p?.displayCount
}
export function studyUnits(data:Data,kind:Channel,now:number){
 const plays=pointsFor(data,kind,'views'),likes=pointsFor(data,kind,'likes')
 const hearts=new Map(likes.map(p=>[p.id,p]))
 const batch=isDaily(kind)?groupByDay(plays,likes):null
 return (batch?.views??plays).map(unit=>{
   const parents=batch?.groups.get(unit.id)??[unit]
   const entries=parents.map(p=>({p,heart:hearts.get(p.id)}))
   const known=parents.every(p=>p.item&&precise(p.item)&&!p.conflictTime&&p.at===p.item.at)
   const due=known&&parents.every(p=>Date.parse(p.at)+THREE<=now)
   const exactViews=due&&entries.every(({p})=>exactMetric(p,now))
   const exactLikes=due&&entries.every(({p,heart})=>p.at===heart?.at&&exactMetric(heart,now))
   const modes=entries.flatMap(({p,heart})=>[sampleMode(p,now),sampleMode(heart,now)])
   const historical=modes.includes('reference'),within5m=modes.includes('within_5m'),within20m=modes.includes('within_20m')
   return {kind,id:unit.id,at:unit.at,entries,known,due,exactViews,exactLikes,historical,within5m,within20m}
 })
}
export function coverage(data:Data,now:number,segment:'all'|'before'|'after'='all'){
 return channels.map(kind=>{
  const all=studyUnits(data,kind,now).filter(u=>segment==='all'||(u.known&&u.entries.every(({p})=>segment==='before'?p.at<EVENT:p.at>=EVENT)))
  const due=all.filter(x=>x.due)
  return {kind,n:due.length,views:due.filter(x=>x.exactViews).length,likes:due.filter(x=>x.exactLikes).length,
   reference:due.filter(x=>x.historical).length,within_5m:due.filter(x=>x.within5m).length,within_20m:due.filter(x=>x.within20m).length,
   waiting:all.filter(x=>x.known&&!x.due).length,uncertain:all.filter(x=>!x.known).length}
 })
}
export function publicationRows(data:Data,now:number){
 return ([...channels,'tiktok'] as const).flatMap(k=>studyUnits(data,k,now).flatMap(u=>u.entries.map(({p,heart})=>{
  const known=p.item&&precise(p.item)&&!p.conflictTime&&p.item.at===p.at
  const status=(row?:Point)=>{
   if(!known)return 'time_unverified'
   if(row&&(row.conflict||row.conflictTime||row.at!==p.at))return 'conflict'
   const mode=sampleMode(row,now)
   if(mode==='exact'&&row?.displayCount)return 'exact_time_rounded'
   if(mode==='missing'&&now<Date.parse(p.at)+THREE+tolerance(p.at))return 'pending'
   return mode
  }
  const viewStatus=status(p),likeStatus=status(heart)
  return {channel:k,unit_id:u.id,post_id:p.id,phase:!known?'unknown':p.at<EVENT?'before':'after',at_kst:p.at,
   time_basis:p.item?.timeBasis,target_kst:known?kst(Date.parse(p.at)+THREE):null,post_url:p.item?.url,
   views:viewStatus==='exact'?p.value:null,views_status:viewStatus,views_observed:sampledAt(p),views_source:p.source,views_reviewed:p.reviewed,
   likes:likeStatus==='exact'?heart?.value:null,likes_status:likeStatus,likes_observed:sampledAt(heart),
   views_within_20m:viewStatus==='within_20m'&&!p.displayCount?p.value:null,
   likes_within_20m:likeStatus==='within_20m'&&!heart?.displayCount?heart?.value:null,
   views_within_5m:viewStatus==='within_5m'&&!p.displayCount?p.value:null,views_display:p.displayCount,
   likes_within_5m:likeStatus==='within_5m'&&!heart?.displayCount?heart?.value:null,likes_display:heart?.displayCount,
   likes_source:heart?.source,likes_reviewed:heart?.reviewed,unit_views_complete:u.exactViews,unit_likes_complete:u.exactLikes,
   removed:!!p.removed,repost_of:p.repostOf}
 })))
}
export function searchRows(data:Data){
 return (['google','naver'] as const).flatMap(k=>data.tracks[k].filter(p=>!p.pending&&p.value!=null).map(p=>({
  platform:k,region:'KR',terms:'리센느 | RESCENE',date_kst:p.at,phase:p.at===EVENT.slice(0,10)?'announcement_day':p.at<EVENT.slice(0,10)?'before':'after',
  daily_index:p.value,query_first:p.run?.first,query_last:p.run?.last,source:p.source,reviewed_kst:p.reviewed
 })))
}
export function encodeRows(rows:Record<string,unknown>[]){
 if(!rows.length)return ''
 const keys=Object.keys(rows[0])
 function field(value:unknown){
  let raw=String(value??'')
  if(typeof value==='string'&&/^\s*[=+@-]/.test(raw))raw="'"+raw
  return '"'+raw.replaceAll('"','""')+'"'
 }
 return '\uFEFF'+[keys,...rows.map(r=>keys.map(k=>r[k]))].map(row=>row.map(field).join(',')).join('\r\n')+'\r\n'
}
export function downloadRows(rows:Record<string,unknown>[],name:string){
 if(!rows.length)return
 const link=document.createElement('a')
 const url=URL.createObjectURL(new Blob([encodeRows(rows)],{type:'text/csv;charset=utf-8'}))
 link.href=url
 link.download='RESCENE-'+name+'.csv'
 document.body.appendChild(link)
 link.click()
 link.remove()
 window.setTimeout(()=>URL.revokeObjectURL(url),30000)
}
