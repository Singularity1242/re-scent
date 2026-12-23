// Each pair has two solid bars with a gap measured in CSS pixels.
export function barLayout(step:number,small:boolean){
 const width=Math.min(small?26:42,step*.33,Math.max(7,step*.245))
 const gap=Math.min(7,step*.12,Math.max(1,width*.2))
 const narrow=width<9
 return {width,gap,narrow}
}

// Anchor both series on exactly the same baseline. Round only the tops
// so even a very short bar keeps its measured height.
export function slimBar(x:number,base:number,width:number,height:number){
 if(height<=0)return ''
 const r=Math.min(width*.38,height*.45,width<9?2:4)
 const y=base-height
 return `M${x} ${base}V${y+r}Q${x} ${y} ${x+r} ${y}H${x+width-r}Q${x+width} ${y} ${x+width} ${y+r}V${base}Z`
}
