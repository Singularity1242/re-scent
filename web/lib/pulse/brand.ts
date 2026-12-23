import {EVENT} from './model'

export const roster = ['WONI','LIV','MINAMI','MAY','ZENA'] as const
export type Artist = 'RESCENE' | typeof roster[number]
export type Result = {rank:number|null,score:number|null}
type Period = {first:string,last:string,reportedBy?:string}
// The key identifies the institute's table in the internal evidence register.
type Citation={source:string,period?:Period}
export type Report = {
 month:string
 group?:Citation & {result:Result}
 members?:Citation & {entries:Partial<Record<typeof roster[number],Result>>,population?:number}
}
const r=(rank:number|null,score:number|null=null):Result=>({rank,score})
// Each quarter's two original tables carry three side-by-side monthly columns.
// Values are transcribed, never inferred from ranks, changes or components.
export const reports:Report[]=[
 {month:'2026-07',
  group:{source:'groupSep26',period:{first:'2026-06-12',last:'2026-07-12'},result:r(2,4239616)},
  members:{source:'membersSep26',period:{first:'2026-06-19',last:'2026-07-19'},population:735,
   entries:{WONI:r(1,7962989),MINAMI:r(5,4899662),ZENA:r(9,3121372),MAY:r(11,2735299),LIV:r(13,2246544)}}},
 {month:'2026-08',
  group:{source:'groupSep26',period:{first:'2026-07-09',last:'2026-08-09'},result:r(1,8094531)},
  members:{source:'membersSep26',period:{first:'2026-07-16',last:'2026-08-16'},population:735,
   entries:{WONI:r(1,8123817),ZENA:r(5,5456036),MINAMI:r(6,5363513),LIV:r(8,4012850),MAY:r(10,3146434)}}},
 {month:'2026-09',
  group:{source:'groupSep26',period:{first:'2026-08-13',last:'2026-09-13'},result:r(1,8491288)},
  members:{source:'membersSep26',period:{first:'2026-08-20',last:'2026-09-20'},population:735,
   entries:{WONI:r(1,8100422),ZENA:r(4,5063601),MINAMI:r(7,4339616),MAY:r(8,3559672),LIV:r(11,3359949)}}},
 {month:'2026-10',
  group:{source:'groupDec26',period:{first:'2026-09-11',last:'2026-10-11'},result:r(1,9637135)},
  members:{source:'membersDec26',period:{first:'2026-09-18',last:'2026-10-18'},population:740,
   entries:{WONI:r(1,8039165),ZENA:r(2,7194578),MINAMI:r(5,4114382),LIV:r(6,3781858),MAY:r(11,3032263)}}},
 {month:'2026-11',
  group:{source:'groupDec26',period:{first:'2026-10-08',last:'2026-11-08'},result:r(1,10353209)},
  members:{source:'membersDec26',period:{first:'2026-10-15',last:'2026-11-15'},population:740,
   entries:{WONI:r(1,7264717),ZENA:r(3,5690053),LIV:r(7,4006995),MINAMI:r(8,3975761),MAY:r(9,3651276)}}},
 {month:'2026-12',
  group:{source:'groupDec26',period:{first:'2026-11-13',last:'2026-12-13',reportedBy:'2026-12-13T08:37+09:00'},result:r(1,8854510)},
  members:{source:'membersDec26',period:{first:'2026-11-20',last:'2026-12-20',reportedBy:'2026-12-20T08:43+09:00'},population:740,
   entries:{WONI:r(1,4984360),MINAMI:r(3,3693963),LIV:r(5,3107355),ZENA:r(8,2636344),MAY:r(16,2095692)}}}
]
export function reportYear(requested:string,archive=reports){
 const report=archive.find(r=>r.month===requested)??archive.at(-1)!
 const year=report.month.slice(0,4)
 const issues=archive.filter(r=>r.month.slice(0,4)===year)
 return {year,issues,report,index:issues.indexOf(report),archiveIndex:archive.indexOf(report)}
}
export function phase(period:Period){
 const day=EVENT.slice(0,10)
 if(period.last<day || (period.last===day && period.reportedBy && Date.parse(period.reportedBy)<Date.parse(EVENT)))return 'before'
 if(period.first>day)return 'after'
 return 'overlap'
}
export function readRank(report:Report,artist:Artist){
 return (artist==='RESCENE'?report.group?.result:report.members?.entries[artist])??r(null)
}
export function rankedMembers(report:Report){
 const rank=(a:Artist)=>readRank(report,a).rank??Number.MAX_SAFE_INTEGER
 const score=(a:Artist)=>readRank(report,a).score??-1
 return roster.filter(a=>report.members?.entries[a]).sort((a,b)=>rank(a)-rank(b)||score(b)-score(a))
}
export function compare(index:number,artist:Artist,series=reports){
 const cur=series[index],prev=series[index-1]
 const monthID=(s:string)=>Number(s.slice(0,4))*12+Number(s.slice(5))
 if(!cur||!prev||monthID(cur.month)-monthID(prev.month)!==1)return {movement:null,percent:null}
 const a=readRank(prev,artist),b=readRank(cur,artist)
 return {
   movement:a.rank!=null&&b.rank!=null?a.rank-b.rank:null,
   percent:a.score&&b.score!=null?100*(b.score-a.score)/a.score:null
 }
}
