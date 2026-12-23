// Monotone cubic Hermite interpolation between neighbouring points.
// A turn or plateau gets a horizontal tangent. The two control points
// on each interval stay between the actual endpoint values.
export type XY={x:number,y:number}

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
