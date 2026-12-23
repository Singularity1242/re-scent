// Monotone cubic Hermite interpolation for adjacent, equally spaced days.
// A turn or plateau gets a horizontal tangent. The two control points
// on each interval stay between the actual endpoint values.
export type XY={x:number,y:number}

// The main chart's shape, slightly calmer: zero at the bottom, the series' own
// peak at the top. Longer runs blend each day a little with its neighbours.
export function fitSpark(runs:XY[][]){
 const calm=runs.map(run=>run.length<8?run:run.map((p,i)=>{
  const a=run[i-1]??p,b=run[i+1]??p
  return {x:p.x,y:(a.y+2*p.y+b.y)/4}
 }))
 const high=Math.max(1,...calm.flat().map(p=>p.y))
 return calm.map(run=>run.map(p=>({x:p.x,y:29-26*p.y/high})))
}

export function dayCurve(points:XY[]){
 const slope=points.slice(1).map((p,i)=>p.y-points[i].y)
 const tangent=points.map((_,i)=>{
  const a=slope[i-1],b=slope[i]
  if(i===0)return b??0
  if(i===points.length-1)return a
  return a*b<=0?0:2*a*b/(a+b)
 })
 let path=points.length?'M'+points[0].x+','+points[0].y:''
 for(let i=0;i<slope.length;i++){
  const a=points[i],b=points[i+1],h=(b.x-a.x)/3
  path+='C'+[a.x+h,a.y+tangent[i]/3,b.x-h,b.y-tangent[i+1]/3,b.x,b.y].join(',')
 }
 // Used only for cursor motion. Labels and comparisons always use source rows.
 function at(index:number){
  const i=Math.floor(index),t=index-i,u=1-t
  const a=points[i],b=points[i+1]
  if(!b||!t)return a
  return {x:a.x+t*(b.x-a.x),y:a.y+t*t*(3-2*t)*slope[i]+t*u*(u*tangent[i]-t*tangent[i+1])}
 }
 return {path,at}
}
