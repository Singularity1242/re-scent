// The centre is measured in records, even in a month with more posts than days.
export const nearest=(p:number,n:number)=>Math.max(0,Math.min(n-1,Math.round(p)))
export function damp(position:number,n:number,pitch:number,canTurn=false){
 const edge=Math.max(0,Math.min(n-1,position))
 const extra=(position-edge)*pitch
 // The first pull compresses into a soft stop. Only a fresh pull in
 // the same direction releases it, and only if another month exists.
 const pull=Math.abs(extra)
 const offset=canTurn?52*(1-Math.exp(-pull/80)):18*(1-Math.exp(-pull/38))
 return edge+Math.sign(extra)*offset/pitch
}
export function snap(position:number,n:number,pitch:number,speed:number){
 // Only a short flick can advance beyond the nearest visible neighbour.
 const momentum=Math.abs(speed)<.28?0:Math.max(-.85,Math.min(.85,speed*78/pitch))
 return nearest(position-momentum,n)
}
export function plotGeometry(span:number,n:number){
 const pitch=span/Math.max(1,n)
 return {pitch,mid:(n-1)/2}
}

// Keep ticks on actual release dates and centre each under its group.
export function monthAxis(rows:readonly {at:string}[],span:number){
 const groups:{day:number,count:number}[]=[]
 for(const row of rows){
  const day=Number(row.at.slice(8,10))
  const prev=groups.at(-1)
  if(prev?.day===day)prev.count++
  else groups.push({day,count:1})
 }
 const n=groups.length
 const daily=n>=5&&groups.every(({day},i)=>day===groups[0].day+i)
 const edge=span-40<24*(n-1)?11:20
 const pad=Math.min(span/2,Math.max(edge,span/(2*Math.max(1,n))))
 const dayPitch=n<2?span:(span-2*pad)/(n-1)
 // In a busy month, dividing one date into several slots can shrink a
 // whole bar to a single pixel. Give every release the same space instead.
 const byRelease=groups.some(g=>dayPitch/g.count<10)&&rows.length>n
 const pitch=byRelease?Math.max(0,span-16)/rows.length:dayPitch
 const slots:{x:number,width:number}[]=[]
 const marks:{day:number,x:number}[]=[]
 groups.forEach(({day,count},i)=>{
  const x=byRelease?8+(slots.length+count/2)*pitch:pad+i*pitch
  const width=byRelease?pitch:pitch/count
  for(let j=0;j<count;j++)slots.push({x:x+(j-(count-1)/2)*width,width})
  if(!daily||i===0||day%5===0)marks.push({day,x})
 })
 const crowded=marks.some(({x},i)=>i>0&&x-marks[i-1].x<24)
 const short=crowded||marks.some(({x},i)=>x<20||span-x<20||i>0&&x-marks[i-1].x<43)
 // Reserve both ends before choosing intermediate dates. Missing days
 // never get a tick, and the bottom axis never wraps to another line.
 let visible=marks
 if(crowded){
  const last=marks.at(-1)!
  visible=[marks[0]]
  const gap=span<180?24:30
  for(const mark of marks.slice(1,-1)){
   if(mark.day%5===0&&mark.x-visible.at(-1)!.x>=gap&&last.x-mark.x>=gap)visible.push(mark)
  }
  if(last.x-marks[0].x>=24)visible.push(last)
  // Fill broad gaps when the usual 5-day landmarks are absent.
  for(let i=1;i<visible.length;i++){
   const left=visible[i-1].x,right=visible[i].x
   if(right-left<3*gap)continue
   const mid=(left+right)/2
   const choices=marks.filter(m=>m.x-left>=gap&&right-m.x>=gap)
   if(choices.length){
    visible.splice(i,0,choices.reduce((a,b)=>Math.abs(a.x-mid)<=Math.abs(b.x-mid)?a:b))
    i--
   }
  }
 }
 const ticks=visible.map(({day,x})=>{
  const dd=String(day).padStart(2,'0')
  return {day,x,label:short?dd:rows[0].at.slice(5,7)+'/'+dd}
 })
 return {ticks,slots,pitch}
}

// Decide once per drag. Keep an ambiguous diagonal available for page scrolling.
export const plotThreshold=(pointer:string)=>pointer==='touch'?10:7
export function isPlotTap(dx:number,dy:number,threshold=5){return Math.max(Math.abs(dx),Math.abs(dy))<threshold}
export function axisLock(dx:number,dy:number,threshold=5){
 if(isPlotTap(dx,dy,threshold))return null
 return Math.abs(dx)>Math.abs(dy)*1.12?'x':'y'
}
// A month view has no selected day. Its mascot rests on the last recorded
// point and can start moving from there even if the final dates lack data.
export function searchAnchor(rows:readonly {value:number|null}[]){
 for(let i=rows.length-1;i>=0;i--)if(rows[i].value!=null)return i
 return 0
}
export function prominence(distance:number){
 const d=Math.min(1,Math.abs(distance)/1.32)
 return .5+.5*Math.cos(Math.PI*d)
}

// Positive direction advances in time. A swipe can only leave a month
// if an earlier gesture has already landed on that particular end.
export type Direction=-1|1
export function endDirection(index:number,n:number,dx:number):Direction|0{
 if(n<=1)return dx<0?1:-1
 return index===0?-1:index===n-1?1:0
}
export function edgeTurn(armed:Direction|0,start:number,n:number,dx:number,dy:number){
 if(!armed||Math.abs(dx)<44||Math.abs(dx)<1.5*Math.abs(dy))return false
 return -dx*armed>0&&endDirection(start,n,dx)===armed
}

// A brief push through the stop and a smaller return, in CSS pixels.
// Both ends have zero displacement and velocity.
export function edgeSpring(t:number){
 if(t<=0||t>=1)return 0
 return 4.5*Math.sin(Math.PI*t)*Math.sin(2*Math.PI*t)
}

// On the end of the month a leftward pan would try to visit a future day.
// Pull the character along the graph instead, locking direction for this gesture.
export function pullsMascot(grabbed:boolean,focused:boolean,from:number,n:number,dx:number){
 if(n<2)return false
 if(from>=n-1)return dx<0&&(!focused||grabbed)
 if(from<=0)return dx>0&&(!focused||grabbed)
 return grabbed
}
export function scrubPosition(from:number,dx:number,pitch:number,origin:number,n:number){
 const day=Math.min(n-1,Math.max(0,from+dx/pitch))
 // Keep the chart still until the dragged marker reaches the rim.
 const half=(n-1)/2
 return {day,center:Math.min(day+half,Math.max(day-half,origin))}
}
