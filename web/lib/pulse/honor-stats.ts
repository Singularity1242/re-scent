import {newestFirst} from './record-order'
import type {HonorTitles} from './honor-titles'

// The URL can identify a past entry without an explicit year. Once the
// initial filter is resolved, every gesture stays in that one year.
export function honorYears(years:HonorTitles){
 return years.filter(group=>group.entries.length>0).map(group=>group.year).sort()
}
export function resolveHonorYear(years:HonorTitles,requested:string|null,selection:string|null){
 const available=honorYears(years)
 const linked=selection?.slice(0,4)
 if(requested&&available.includes(requested))return requested
 if(linked&&available.includes(linked))return linked
 return available.at(-1)??''
}

export function honorStats(years:HonorTitles,year:string){
 const shown=years.filter(y=>y.year===year)
 let awards=0,appointments=0
 // An episode contributes one win, even if several clips cover it.
 const wins=new Set<string>()
 for(const {entries} of shown)for(const row of entries){
  if(row.category==='song')wins.add(row.date+'|'+row.name[1])
  else if(row.category==='award')awards++
  else appointments++
 }
 return {shown,awards,wins:wins.size,appointments,total:awards+wins.size+appointments}
}

// A dated award is a separate stop, even on a day with several titles.
// Only months with a published entry appear on the timeline.
export function honorTimeline(years:HonorTitles,year:string,selected:string|null){
 const stats=honorStats(years,year)
 const seen=new Map<string,number>()
 const entries=stats.shown.flatMap(y=>y.entries).sort((a,b)=>a.date.localeCompare(b.date)).map(row=>{
  const prefix=row.date+'-'+row.model
  const n=(seen.get(prefix)??0)+1
  seen.set(prefix,n)
  return {...row,key:prefix+'-'+n,month:row.date.slice(0,7)}
 })
 const months=Array.from(new Set(entries.map(r=>r.month)))
 const linked=entries.find(r=>r.key===selected)
 const month=linked?.month??months.find(m=>m===selected)??months.at(-1)
 const monthEntries=newestFirst(entries.filter(r=>r.month===month),r=>r.date)
 const current=linked??monthEntries[0]
 return {...stats,entries,months,current,index:entries.findIndex(r=>r===current),monthIndex:months.indexOf(current?.month??''),
  monthEntries}
}

export function honorStep(delta:number,velocity:number,limit:number){
 const glide=Math.abs(velocity)>.32?Math.sign(velocity)*.28:0
 const d=delta+glide
 return Math.abs(d)<.29?0:Math.sign(d)*Math.min(limit,Math.max(1,Math.round(Math.abs(d))))
}
