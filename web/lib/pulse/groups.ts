import {type Kind,type Point} from './model'

// Short-form channels are shown one publication day (KST) at a time.
export const dailyKinds=['shorts','instagram','tiktok'] as const
export const isDaily=(k:Kind)=>(dailyKinds as readonly Kind[]).includes(k)
export const isDayGroup=(p:Point)=>p.id.startsWith('day:')

export function isReel(p:Point):boolean {
 return p.item?.kind==='instagram' && /^https:\/\/(?:www\.)?instagram\.com\/reel\/[A-Za-z0-9_-]+\/?(?:[?#].*)?$/.test(p.item.url)
}
const chronological=(a:Point,b:Point)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id)
const usable=(p:Point)=>p.value!=null&&!p.pending&&!p.conflict&&!p.conflictTime&&!p.removed

// Every reading on file counts the same.
export function average(rows:Point[]){
 const read=rows.filter(usable)
 return {count:read.length,mean:read.length?read.reduce((sum,p)=>sum+p.value!,0)/read.length:null}
}

// Display only. Each post keeps its own release time, target and reading.
export function groupByDay(views:Point[],likes:Point[]):{views:Point[],likes:Point[],groups:Map<string,Point[]>}{
 const hearts=new Map(likes.map(p=>[p.id,p]))
 const days=new Map<string,Point[]>()
 for(const p of views.slice().sort(chronological)){
  const day=p.at.slice(0,10)
  days.set(day,[...days.get(day)??[],p])
 }
 const groups=new Map<string,Point[]>()
 const outViews:Point[]=[],outLikes:Point[]=[]
 const blank=(p:Point):Point=>({id:p.id,at:p.at,label:p.label,value:null,source:'',reviewed:'',item:p.item})
 for(const [day,members] of days){
  const reactions=members.map(p=>hearts.get(p.id)??blank(p))
  if(members.length===1){outViews.push(members[0]);outLikes.push(reactions[0]);continue}
  const id='day:'+day
  const combine=(rows:Point[]):Point=>{
   const {mean}=average(rows)
   return {id,at:members[0].at,label:String(members.length),source:'',reviewed:'',value:mean,members:members.length}
  }
  groups.set(id,members)
  const sampled=members.filter((p,i)=>usable(p)||usable(reactions[i])).length
  outViews.push({...combine(members),sampled})
  outLikes.push({...combine(reactions),sampled})
 }
 return {views:outViews,likes:outLikes,groups}
}
