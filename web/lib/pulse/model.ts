export const START = '2026-11-19'
export const EVENT = '2026-12-20T17:30:00+09:00'
export const END = '2027-01-19T17:30:00+09:00'
export const THREE = 10800000
// One window for every post, whatever the channel or date.
export const WINDOW = 300_000
export const tolerance=(_at?:string,_id?:string)=>WINDOW
export const DAY = 86400000
export const kinds = ['video','shorts','live','instagram','tiktok','google','naver'] as const
export type Kind = typeof kinds[number]
// Naver has no automatic source yet. Its records are kept; remove it from this list to show it again.
const hiddenKinds:readonly Kind[]=['naver']
export const shownKinds=kinds.filter(k=>!hiddenKinds.includes(k))
export type Channel = Exclude<Kind,'google'|'naver'>
export type Field = 'views'|'likes'
export type Entry = {kind:Channel,visibility?:'removed'|'visible',repostOf?:string,url:string,title:string,label?:string,at:string,endedAt?:string,replayAt?:string,timeBasis:'published'|'actual'|'scheduled'|'replay',method:'listing'|'snapshot'|'hourly',observed?:string,views?:number,likes?:number,hourly?:number[],source:string,reviewed:string,note?:string}
export type Series = {kind:'google'|'naver',region:'KR',terms:string[],first:string,last:string,series:(number|null)[],source:string,reviewed:string}
export type Observation = Entry|Series
export type Point = {id:string,sampled?:number,members?:number,missed?:string,displayCount?:string,removed?:boolean,removedReviewed?:string,repostOf?:string,pending?:boolean,approximate?:boolean,observed?:string,at:string,label:string,value:number|null,source:string,reviewed:string,item?:Entry,records?:Entry[],conflict?:boolean,conflictTime?:boolean,run?:Omit<Series,'series'>}
export type Data = {updated:string,tracks:Record<Kind,Point[]>,igViews:Point[],ttLikes?:Point[],ytLikes:Record<'video'|'shorts'|'live',Point[]>,offline?:boolean}
export function kst(t:number){return new Date(t+32400000).toISOString().slice(0,19)+'+09:00'}
export const dayAt=(s:string)=>Date.parse(s.slice(0,10)+'T00:00:00+09:00')
export const isRun=(r:Observation):r is Series=>'series' in r
export const precise=(r:Entry)=>r.timeBasis==='actual'||r.timeBasis==='published'
export const elapsed=(r:Entry)=> r.observed ? Date.parse(r.observed)-Date.parse(r.at): -1
export function youtubeID(s:string){
 const u = new URL(s)
 return u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.split('/')[2]||''
}
export function itemKey(r:Entry){return r.kind==='tiktok'?'tt:'+new URL(r.url).pathname.split('/').pop():r.kind==='instagram'?'ig:'+new URL(r.url).pathname.split('/')[2]:'yt:'+youtubeID(r.url)}
export function keyOf(r:Observation){
 if(isRun(r))return r.kind+'@'+r.last+':'+r.reviewed
 const original=[itemKey(r),r.kind,r.at,r.timeBasis,r.observed||'listing',r.source,r.method,r.views??'',r.likes??'',r.hourly?.join(',')||''].join('|')+(r.endedAt||r.replayAt?'|'+(r.endedAt||'')+'|'+(r.replayAt||''):'')
 // Preserve keys for every previously archived event. Restoring and removing
 // the same URL twice must retain both transitions, including their timestamps.
 return original+(r.repostOf?'|repost:'+r.repostOf:'')+(r.visibility?'|'+r.visibility+':'+r.reviewed:'')
}
export const deadline=(r:Entry)=>precise(r)?kst(Date.parse(r.at)+THREE):undefined
export const validEndpoint=(r:Entry)=>r.method==='snapshot'&&precise(r)&&Math.abs(elapsed(r)-THREE)<=tolerance(r.at,itemKey(r))&&r.observed!<=r.reviewed&&!r.hourly
export function pointsFor(d:Data,k:Kind,f?:Field):Point[]{
 if(k==='tiktok')return f==='likes'?d.ttLikes??[]:d.tracks.tiktok??[]
 if(k==='instagram'&&f==='views')return d.igViews
 if((k==='live'||k==='video'||k==='shorts')&&f==='likes')return d.ytLikes[k]
 return d.tracks[k]
}
export function materialize(all:Observation[]):Data{
 const by=new Map<string,Entry[]>()
 const runs:Series[]=[]
 let updated=''
 for(const r of all){
   if(r.reviewed>updated)updated=r.reviewed
   if(isRun(r)){runs.push(r);continue}
   if(r.method!=='listing'&&!validEndpoint(r))continue
   const key = itemKey(r)
   if(!by.has(key))by.set(key,[])
   by.get(key)!.push(r)
 }
 function posts(kind:Channel,field:Field='views'):Point[]{
   const out:Point[]=[]
   for(const [id,group] of by){
     if(!group.some(x=>x.kind===kind))continue
     const xs=group.filter(x=>x.kind===kind).sort((a,b)=>Number(precise(b))-Number(precise(a))||elapsed(b)-elapsed(a)||b.reviewed.localeCompare(a.reviewed))
     // A visibility check never changes a title, start time or counter.
     const first=xs.find(x=>!x.visibility)
     if(!first)continue
     const history=xs.filter(x=>x.at===first.at&&x.timeBasis===first.timeBasis)
     const state=history.find(x=>x.visibility)
     const repostOf=history.find(x=>x.repostOf)?.repostOf
     const conflictTime=new Set(xs.filter(precise).map(x=>x.at)).size>1||group.some(x=>x.kind!==kind)
     const samples=xs.filter(x=>validEndpoint(x)&&x[field]!=null)
     const conflict=conflictTime||new Set(samples.map(x=>x[field])).size>1
     const sample=samples[0] || first
     const linked=xs.filter(x=>x.at===sample.at&&precise(x))
     const pick={...sample,endedAt:linked.find(x=>x.endedAt)?.endedAt,replayAt:linked.find(x=>x.replayAt)?.replayAt}
     const label = xs.find(x=>!x.visibility&&x.label)?.label || first.title
     out.push({id,at:first.at,label,value:conflict?null:(samples[0]?.[field]??null),source:pick.source,reviewed:pick.reviewed,item:pick,records:xs,conflict,conflictTime,
       ...(state?.visibility==='removed'?{removed:true,removedReviewed:state.reviewed}:state?{removed:false}:{}),
       ...(repostOf?{repostOf}:{})})
   }
   return out.sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id))
 }
 function track(kind:Series['kind']):Point[]{
   const run=runs.filter(x=>x.kind===kind).sort((a,b)=>b.last.localeCompare(a.last)||b.reviewed.localeCompare(a.reviewed))[0]
   if(!run)return []
   const {series,...meta}=run
   return series.map((value,i)=>{
     const at=kst(dayAt(run.first)+i*DAY).slice(0,10)
     return {id:kind+':'+at,at,label:at,value,source:run.source,reviewed:run.reviewed,run:meta}
   })
 }
 const tracks={tiktok:posts('tiktok'),video:posts('video'),shorts:posts('shorts'),live:posts('live'),instagram:posts('instagram','likes'),google:track('google'),naver:track('naver')}
 return {updated,tracks,ttLikes:posts('tiktok','likes'),igViews:posts('instagram','views'),ytLikes:{video:posts('video','likes'),shorts:posts('shorts','likes'),live:posts('live','likes')}}
}
export function difference(data:Point[],i:number){
 const prev=data[i-1],cur=data[i]
 if(!prev||prev.value==null||cur?.value==null||prev.at===cur.at)return null
 if(cur.run&&(cur.at.slice(0,7)!==prev.at.slice(0,7)||dayAt(cur.at)-dayAt(prev.at)!==DAY))return null
 return {delta:cur.value-prev.value,rate:prev.value?(cur.value-prev.value)/prev.value*100:null,prev}
}
export function status(p:Point,now:number) {
 if(p.removed)return '已删除'
 if(p.conflict)return '读数待核'
 if(!p.item)return p.pending?'待更新':'缺指数'
 if(!precise(p.item))return '开播待核'
 if(Date.parse(p.at)>now)return '尚未发布'
 if(Date.parse(p.at)+THREE>now)return '未满 3 小时'
 if(p.value==null&&tolerance(p.at)&&now<Date.parse(p.at)+THREE+tolerance(p.at)+1000)return '待更新'
 if(p.item.endedAt)return '已结束 · 缺测'
 return '缺 3 小时记录'
}
