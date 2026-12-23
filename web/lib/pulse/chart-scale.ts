import {THREE,WINDOW,pointsFor,type Data,type Kind,type Point} from './model'
import type {DayCount} from './audience'
import {groupByDay} from './groups'

// A day is complete once its last post has passed the three-hour mark.
export function dailyChart(data:Data,k:Kind,now:number){
 const {views,likes,groups}=groupByDay(pointsFor(data,k,'views'),pointsFor(data,k,'likes'))
 const ready=(p:Point)=>{
  const last=groups.get(p.id)?.at(-1)
  const end=last??p
  const due=Date.parse(end.at)+THREE
  return (last&&due>now)||(p.value==null&&now<due+WINDOW+1000)?{...p,value:null,pending:true}:p
 }
 return {views:views.map(ready),likes:likes.map(ready),groups}
}

// Use one interval for the entire month, even if a series crosses a million.
export const countInterval=(peak:number)=>peak<=1_000_000?50_000:500_000

// Only the active platform's displayed month determines its bounds.
export function audienceScale(days:readonly DayCount[]){
 const step=50_000
 if(!days.length)return {low:0,step,divisions:2,labelEvery:1}
 const values=days.map(row=>row.count)
 const min=Math.min(...values),max=Math.max(...values)
 // Leave a little space for flat periods and values on grid lines.
 let lower=Math.max(0,Math.floor((min-step*.1)/step))
 const upper=Math.ceil((max+step*.1)/step)
 if(upper-lower<2&&(min+max)/2<(lower+.5)*step)lower=Math.max(0,lower-1)
 const intervals=Math.max(2,upper-lower)
 const labelEvery=Math.ceil(intervals/12)
 const divisions=Math.ceil(intervals/labelEvery)*labelEvery
 return {low:lower*step,step,divisions,labelEvery}
}

export const validCount=(p:Point)=>p.value!=null&&!p.pending&&!p.conflict&&!p.conflictTime
function peak(...series:Point[][]){
 let max=0
 for(const rows of series)for(const p of rows){
  if(validCount(p))max=Math.max(max,p.value!)
 }
 return max
}

// Keep a common ceiling within each video range. Search indices already run 0–100.
export function sidebarScale(monthly:Data,igViews:Point[]):Record<Kind,number>{
 const {video,shorts,live,tiktok}=monthly.tracks
 const peaks={video:peak(video),shorts:peak(shorts),live:peak(live),tiktok:peak(tiktok??[]),instagram:peak(igViews)}
 const values=Object.values(peaks)
 const low=postScale(Math.max(0,...values.filter(n=>n<=1_000_000))).maximum
 const high=postScale(Math.max(0,...values.filter(n=>n>1_000_000))).maximum
 const range=(n:number)=>n<=1_000_000?low:high
 return {video:range(peaks.video),shorts:range(peaks.shorts),live:range(peaks.live),
  tiktok:range(peaks.tiktok),instagram:range(peaks.instagram),google:100,naver:100}
}

export function chartScale(kind:Kind,views:Point[],likes:Point[]){
 if(kind==='google'||kind==='naver')return {maximum:100,divisions:4,labelEvery:1}
 const max=peak(views,likes)
 const step=countInterval(max)
 if(step===50_000){
  // Round to the nearest 50k (halfway goes up), then reserve one more interval.
  const divisions=Math.round(max/step)+1
  return {maximum:divisions*step,divisions,labelEvery:labelSpacing(divisions)}
 }
 return postScale(max)
}

function postScale(max:number){
 const step=countInterval(max)
 const {divisions,labelEvery,stride}=grid(Math.ceil(max/step))
 return {maximum:divisions*step*stride,divisions,labelEvery}
}

const labelSpacing=(count:number)=>count<=6?1:count<=12?2:count<=16?4:5

function grid(needed:number){
 // Keep a readable number of labels on phones. Thin minor lines only for very large totals.
 const stride=Math.max(1,Math.ceil(needed/20))
 const count=Math.max(4,Math.ceil(needed/stride))
 const labelEvery=labelSpacing(count)
 const divisions=Math.ceil(count/labelEvery)*labelEvery
 return {divisions,labelEvery,stride}
}
