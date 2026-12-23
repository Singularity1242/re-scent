// Monotone cubic Hermite interpolation between neighbouring points.
// A turn or plateau gets a horizontal tangent. The two control points
// on each interval stay between the actual endpoint values.
export type XY={x:number,y:number}

// Drop points that sit within `slack` of the line between their neighbours.
// Every point kept stays exactly where the data puts it.
function outline(run:XY[],slack:number):XY[]{
 const a=run[0],b=run[run.length-1]
 let worst=slack,at=0
 for(let i=1;i<run.length-1;i++){
  const p=run[i],off=Math.abs(p.y-a.y-(b.y-a.y)*(p.x-a.x)/(b.x-a.x))
  if(off>worst){worst=off;at=i}
 }
 return at?[...outline(run.slice(0,at+1),slack).slice(0,-1),...outline(run.slice(at),slack)]:run.length>1?[a,b]:run
}

// The main chart's hills and dips, without the small wiggles. The floor sits a
// little under the lowest value so the hills stay readable at this size.
export function fitSpark(runs:XY[][]){
 const values=runs.flat().map(p=>p.y),floor=Math.min(...values)*.7
 const range=Math.max(1,Math.max(...values)-floor)
 return runs.map(run=>outline(run.map(p=>({x:p.x,y:29-26*(p.y-floor)/range})),4.5))
}

export function dayCurve(points:XY[]){
 const slope=points.slice(1).map((p,i)=>(p.y-points[i].y)/(p.x-points[i].x))
 const tangent=points.map((_,i)=>{
  const a=slope[i-1],b=slope[i]
  if(i===0)return b??0
  if(i===points.length-1)return a
  return a*b<=0?0:2*a*b/(a+b)
 })
 let path=points.length?'M'+points[0].x+','+points[0].y:''
 for(let i=0;i<slope.length;i++){
  const a=points[i],b=points[i+1],h=(b.x-a.x)/3
  path+='C'+[a.x+h,a.y+tangent[i]*h,b.x-h,b.y-tangent[i+1]*h,b.x,b.y].join(',')
 }
 // Used only for cursor motion. Labels and comparisons always use source rows.
 function at(index:number){
  const i=Math.floor(index),t=index-i,u=1-t
  const a=points[i],b=points[i+1]
  if(!b||!t)return a
  const w=b.x-a.x
  return {x:a.x+t*w,y:a.y+t*t*(3-2*t)*(b.y-a.y)+t*u*w*(u*tangent[i]-t*tangent[i+1])}
 }
 return {path,at}
}
