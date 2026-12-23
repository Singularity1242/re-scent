import type {XY} from './curve'

// Each row of the atlas is ten 20 × 20 cells. The two directions have
// independent drawings (including the asymmetrical ear and antler).
export const tile=20
type Direction=1|-1
export type Gait='walk'|'up'|'down'|'climb'|'steep'|'slide'|'drop'
const cycles={
 walk:[12,6,0], up:[24,6,0], down:[36,6,0],
 climb:[48,6,-2], steep:[60,6,-4], slide:[72,4,2], drop:[80,4,4]
} as const
export type Pose={frame:number,offset:number}
export const resting:Pose={frame:0,offset:0}
export const blink:Pose={frame:9,offset:0}
// In the turn and blink drawings the last row is transparent. Pin the
// bottom of the actual outline to the curve, even during a landing.
export function spriteOrigin({frame,offset}:Pose,point:XY):XY{
 const inset=frame>0&&frame<12&&frame!==8?1:0
 return {x:Math.round(point.x)-tile/2+offset,y:Math.round(point.y)-tile+inset}
}
const join=(dir:Direction,i:number)=>(dir===1?88:94)+i
const climbing=(g:Gait)=>g==='climb'||g==='steep'
const sliding=(g:Gait)=>g==='slide'||g==='drop'
export type Step={
 at:number
 direction:Direction
 gait:Gait
 phase:number
 distance:number
 lastFrame:number
 transition?:number
}

// Different entry/exit grades avoid toggling poses on the same slope.
function terrain(grade:number,prior?:Gait):Gait{
 const uphill=grade>0, steepness=Math.abs(grade)
 const high=uphill?'steep':'drop', middle=uphill?'climb':'slide'
 if(steepness>=(prior===high ? .91:1.08))return high
 if(steepness>=(prior===middle||prior===high ? .34:.44))return middle
 if(steepness>=(prior&&prior!=='walk' ? .075:.12))return uphill?'up':'down'
 return 'walk'
}

function transition(prev:Step|undefined,dir:Direction,g:Gait){
 if(prev&&prev.direction!==dir)return dir===1?7:1
 if(prev&&sliding(prev.gait)&&!sliding(g))return join(dir,5)
 if(prev&&climbing(prev.gait)&&!climbing(g))return join(dir,2)
 if(climbing(g)&&(!prev||!climbing(prev.gait)))return join(dir,1)
 if(sliding(g)&&(!prev||!sliding(prev.gait)))return join(dir,3)
 return undefined
}

// The fractional day is the distance along the chart, even when the
// cursor stays at screen centre as the plot pans underneath it.
export function advance(previous:Step|undefined,from:number,to:number,pitch:number,
 heightAt:(day:number)=>XY,time:number):Step|undefined{
 const days=Math.abs(to-from),dx=(to-from)*pitch
 if(!dx)return previous
 const direction=dx>0?1:-1
 const sameWay=previous?.direction===direction
 const y=heightAt(to).y
 const travel=Math.hypot(dx,heightAt(from).y-y)
 if(travel<(previous&&!sameWay?1.2:.55))return previous
 // Sample only the arriving interval, including on a jump over a summit.
 const sinceKnot=direction===1?to-Math.floor(to):Math.ceil(to)-to
 const span=Math.min(days,.18,sinceKnot||1)
 const grade=(heightAt(to-direction*span).y-y)/(span*pitch)
 const gait=terrain(grade,sameWay?previous.gait:undefined)
 const continuing=sameWay&&gait===previous.gait
 const stride=sliding(gait)?8:climbing(gait)?4:3
 const distance=(continuing?previous.distance:0)+travel
 const elapsed=previous?time-previous.lastFrame:0
 const next=continuing&&distance>=stride&&elapsed>=65
 const phase=continuing?(previous.phase+Number(next))%cycles[gait][1]:0
 const intro=continuing?previous.transition:transition(previous,direction,gait)
 return {at:to,direction,gait,phase,transition:next?undefined:intro,
  distance:next?distance%stride:Math.min(distance,stride*2),
  lastFrame:continuing&&!next?previous.lastFrame:time}
}

export function movingPose(step:Step,showTransition=true):Pose{
 const [start,n,lean]=cycles[step.gait]
 const frame=start+(step.direction===1?0:n)+step.phase
 return {frame:showTransition?step.transition??frame:frame,offset:lean*step.direction}
}

// A short landing sequence, with the last frame always facing the viewer.
export function landing(step:Step):Pose[]{
 const {direction:d,gait:g}=step
 const stop=sliding(g)?[join(d,4),join(d,5)]:climbing(g)?
  [join(d,2),join(d,3)]:[join(d,0)]
 return [...stop,d===1?7:1,0].map(frame=>({frame,offset:0}))
}

// The camera settles while the mascot ducks. The marker changes days only
// when completely hidden so a new swipe always starts at the visible character.
export const homeDuration=630
export const handoff=321
const ramp=(ms:number,start:number,end:number)=>Math.min(1,Math.max(0,(ms-start)/(end-start)))
function ease(ms:number,start:number,end:number){
 const t=ramp(ms,start,end)
 return t*t*(3-2*t)
}
export const homeProgress=(ms:number)=>ease(ms,0,365)
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
export type Origin={at:(index:number)=>XY,index:number,size:number,pitch:number}
type Paw=XY & {side:number,opening:number}
type ReturnFrame={point:XY,pose:Pose,clip?:string,paws?:Paw[],hidden?:boolean}
export function returnFrame(ms:number,end:XY,origin?:Origin):ReturnFrame{
 if(ms>=homeDuration)return {point:end,pose:resting}
 if(ms<312&&origin){
  // Sample only the original continuous segment. The invisible mask continues
  // level past either edge, including a one-day island between missing dates.
  const {index,size,pitch,at}=origin
  const {x,y}=at(index)
  const dip=ease(ms,0,108),sink=ease(ms,92,311)
  const height=(dx:number)=>at(Math.max(0,Math.min(size-1,index+dx/pitch))).y
  // Limit the seam around a steep slope so a paw cannot drift out of reach.
  const edge=(dx:number)=>Math.max(y-5,Math.min(y+5,height(dx)))
  const seam=Array.from({length:23},(_,i)=>edge(i-11))
  const depth=Math.max(...seam)-y
  const clip=seam.map((h,i)=>(i?'L':'M')+(x+i-11)+' '+h).join('')+'V-48H'+(x-11)+'Z'
  const opening=ease(ms,25,89)*(1-ease(ms,150,204))
  const paws=[-1,1].map(side=>({
   side,opening,x:x+side*lerp(4.5,3.95,dip),y:lerp(y-1.5,edge(side*3.95)+1.55,dip)+1.1*sink
  }))
  return {point:{x,y:y+4.25*dip+(16+depth)*sink},pose:ms>=43?blink:resting,clip,paws}
 }
 if(ms<330)return {point:end,pose:resting,hidden:true}
 const reveal=1-(1-ramp(ms,330,492))**1.82
 const up=ease(ms,462,homeDuration)
 const x=end.x-2.7*(1-up)+5.6*(1-ease(ms,331,425))
 const y=end.y+21-15.3*reveal-5.7*up
 const bottom=end.y+1.55*ease(ms,336,401)+1.4*up
 const width=5.5+6.5*ease(ms,345,428)
 const clip=up>.76?undefined:'M'+(x-width)+' '+(bottom-34)+'v31Q'+x+' '+(bottom+3)+' '+(x+width)+' '+(bottom-3)+'v-31Z'
 const pull=ease(ms,458,598)
 const opening=ease(ms,361,413)*(1-pull)
 const paws=[-1,1].map(side=>({
  side,opening,x:lerp(end.x+(side===1?.4:-5.85),x+side*4.5,pull),
  y:lerp(end.y+(side===1?1.55:2.15),y-1.4,pull)
 }))
 return {point:{x,y},pose:resting,clip,paws}
}
