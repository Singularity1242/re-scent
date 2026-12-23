export const platforms=['youtube','spotify','instagram','tiktok'] as const
export type Platform=typeof platforms[number]
export type DayCount={date:string,count:number,observed?:string,basis?:'statsV2'|'daily-total'}
import {profiles} from './official'
export const links=profiles
export declare const seed:Record<Platform,DayCount[]>
export function combine(...groups:DayCount[][]){
 const m=new Map<string,DayCount>()
 for(const group of groups)for(const row of group)
  if(/^\d{4}-\d\d-\d\d$/.test(row.date)&&row.date>='2026-12-01'&&Number.isSafeInteger(row.count)&&row.count>0)m.set(row.date,row)
 return [...m.values()].sort((a,b)=>a.date.localeCompare(b.date))
}
export function tierSize(k:Platform){
 if(k==='youtube')return 10000
 return 1
}
export function displayRows(k:Platform,rows:DayCount[]){
 if(k==='tiktok')return rows.filter(r=>r.basis==='statsV2'||r.basis==='daily-total')
 if(k!=='youtube')return rows
 return rows.map(row=>{
  const unit=tierSize(k)
  return {...row,count:Math.floor(row.count/unit)*unit}
 })
}
export function combineAudience(k:Platform,...groups:DayCount[][]){
 // Discard old rounded snapshots before merging to preserve daily totals.
 return combine(...(k==='tiktok'?groups.map(rows=>displayRows(k,rows)):groups))
}
export function difference(rows:DayCount[],i:number){
 return i>0?rows[i].count-rows[i-1].count:null
}
