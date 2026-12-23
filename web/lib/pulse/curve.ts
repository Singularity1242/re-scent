// Monotone cubic Hermite interpolation for adjacent, equally spaced days.
// A turn or plateau gets a horizontal tangent. The two control points
// on each interval stay between the actual endpoint values.
export type XY={x:number,y:number}

// A sidebar line spans just 70 SVG units. Average nearby points within
// one uninterrupted run, then draw at most ten smooth intervals.
export function sparkTrend(points:XY[]){
 if(points.length<3)return points
 const start=points[0].x,span=points.at(-1)!.x-start
 const intervals=Math.max(1,Math.round(span/7))
 if(points.length<=intervals+1)return points
 const spacing=span/intervals
 return Array.from({length:intervals+1},(_,i)=>{
  const x=start+i*spacing
  let sum=0,weight=0
  for(const p of points){
   const w=Math.max(0,1-Math.abs(p.x-x)/spacing)
   sum+=p.y*w
   weight+=w
  }
  return {x,y:sum/weight}
 })
}

// Each sidebar line fills its own height so its ups and downs show. A series
// that moves less than 30% of its peak stays proportionally flatter.
export function fitSpark(runs:XY[][]){
 const values=runs.flat().map(p=>p.y),high=Math.max(...values),low=Math.min(...values)
 const range=Math.max(high-low,high*.3,1),middle=(high+low)/2
 return runs.map(run=>run.map(p=>({x:p.x,y:16-24*(p.y-middle)/range})))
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
