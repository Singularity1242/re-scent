import {average,groupByDay,isDaily} from './groups'
import {pointsFor,kst,precise,type Data,type Field,type Kind,type Point} from './model'

export function displayPoints(data:Data,k:Kind,field:Field=k==='instagram'?'likes':'views'):Point[]{
 return pointsFor(data,k,field)
}
export function searchCalendar(samples:Point[],now:number):Point[]{
 const today=kst(now).slice(0,10)
 return samples.filter(p=>!p.pending&&p.at<today&&p.value!=null)
}

// Publication times are normalized to KST before storage. Search dates are
// the original calendar dates on the KR result pages, not retrieval timestamps.
export const currentMonth=(now:number)=>kst(now).slice(0,7)
export const inMonth=(rows:Point[],month:string)=>rows.filter(p=>p.at.slice(0,7)===month)
// The first month includes earlier posts added from archives. This date
// describes ongoing coverage only and must not filter older records.
export const TRACKING_START='2026-12-20'
export const FIRST_MONTH='2026-12'
export function firstMonth(_data:Data,_now:number){return FIRST_MONTH}
export function publicRange(data:Data):Data{
 const since=(xs:Point[])=>xs.filter(p=>p.at.slice(0,7)>=FIRST_MONTH)
 const tracks={...data.tracks},ytLikes={...data.ytLikes}
 for(const k of Object.keys(tracks) as Kind[])tracks[k]=since(tracks[k])
 for(const k of ['video','shorts','live'] as const)ytLikes[k]=since(ytLikes[k])
 return {...data,tracks,ytLikes,igViews:since(data.igViews)}
}
export const validMonth=(m:string|null,first:string,last:string):m is string=>
 !!m&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m)&&m>=first&&m<=last
export function monthData(data:Data,month:string,now:number):Data{
 const tracks={...data.tracks},ytLikes={...data.ytLikes}
 const releases=(rows:Point[])=>inMonth(rows,month).filter(p=>(!p.item||precise(p.item))&&Date.parse(p.at)<=now)
 for(const k of ['video','shorts','live'] as const){
  tracks[k]=releases(tracks[k]);ytLikes[k]=releases(ytLikes[k])
 }
 tracks.instagram=releases(tracks.instagram)
 tracks.tiktok=releases(tracks.tiktok??[])
 for(const k of ['google','naver'] as const)tracks[k]=inMonth(searchCalendar(tracks[k],now),month)
 return {...data,tracks,ytLikes,ttLikes:releases(data.ttLikes??[]),igViews:releases(data.igViews)}
}
export const slotCenter=(i:number,n:number)=>(i+.5)/Math.max(1,n)

// Every post counts once, however many were published that day.
export const monthlyAverage=average

export function adjacentMonth(month:string,delta:number){
 const [y,n]=month.split('-').map(Number)
 return new Date(Date.UTC(y,n-1+delta,1)).toISOString().slice(0,7)
}

// Month boundaries limit the visible points, but do not change which record
// immediately preceded the first one. Never look back for a non-null value.
export function priorPoint(data:Data,k:Kind,month:string,field:Field,first:Point|undefined){
 if(!first)return
 const earlier=(xs:Point[])=>xs.filter(p=>p.at.slice(0,7)<month&&(!p.item||precise(p.item)))
 if(isDaily(k))return groupByDay(earlier(pointsFor(data,k,'views')),earlier(pointsFor(data,k,'likes')))[field].at(-1)
 if(k==='google'||k==='naver')return
 return earlier(pointsFor(data,k,field)).at(-1)

}
