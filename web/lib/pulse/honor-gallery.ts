// A view is indexed by its signed position, not the last gesture.
// Moving away and returning through the same point gives the same pose.
export const tileSize=320, columns=6, centerFrame=17
export const galleryPitch=.375
// Optical offsets in % of the model's square, measured from the visible
// silhouette. The perspective shifts some subjects well left of the canvas
// centre. Slim profiles also need a little less room on the outer shelves.
const centerOffset:Record<string,number>={
 diploma:4.5,scroll:5,show:1,core:.5,inki:5,ska:8,tma:2.5,
 kgma:1,champ:5.5,mma:3.5,mama:1.5,aaa:-2,kexpo:1,ama:5
}
const sideInset:Record<string,number>={core:1.75,tma:2,kgma:1.5,aaa:2,kexpo:1.5}
// Size (of the stage height) and vertical shift (% of the square), measured from
// each visible outline as it leans forward. All trophies share one base line and
// carry a similar weight; wide or solid ones are a little shorter.
export const honorFit:Record<string,[number,number]>={
 diploma:[0.782,8.8],scroll:[0.779,10],show:[0.789,10.8],core:[0.994,0.5],inki:[0.975,-1.8],ska:[0.799,8.9],tma:[0.971,-1.7],kgma:[0.99,-2.7],champ:[0.93,0],mma:[0.948,-0.4],mama:[0.962,-1.5],aaa:[0.964,-1.4],kexpo:[0.935,0.2],ama:[0.98,1]
}
function smooth(t:number){
 const u=Math.min(1,Math.max(0,t))
 return u*u*(3-2*u)
}
// The caption belongs to the nearest trophy. It fades as that one leaves.
export function captionPose(position:number,length:number){
 const near=Math.max(0,Math.min(length-1,Math.round(position)))
 const off=position-near
 return {near,off:Math.abs(off),gone:Math.min(1,Math.abs(off)*2.1)}
}
// The quoted line leaves just ahead of its trophy, but waits for the trophy to
// be nearly full size before it comes forward. `was` is its last state.
export type Quote={near:number,off:number,gone:number}
export function quotePose(was:Quote,near:number,off:number):Quote{
 const from=was.near===near?was.gone:1
 const leave=Math.min(1,off*2.6),arrive=smooth(off/.2)
 return {near,off,gone:Math.min(Math.max(from,leave),Math.max(leave,arrive))}
}
export function stillView(frame:number){
 if(frame<centerFrame*.5)return 'left'
 if(frame>centerFrame*1.5)return 'right'
 return 'center'
}
export function galleryPose(distance:number,model=''){
 const gap=Math.abs(distance)
 const depth=smooth(gap)
 const blur=smooth((gap-.12)/.88)
 const scale=1-.60*depth
 const shift=(centerOffset[model]??0)*(1-depth)-Math.sign(distance)*(sideInset[model]??0)*depth
 return {
  x:50+distance*100*galleryPitch,y:50,
  // Translate the artwork inside the scaled target, keeping hit areas fixed.
  scale,shift:shift/scale,layer:100-Math.round(45*Math.min(gap,2)),
  opacity:1-smooth((gap-1)/.42),

  brightness:1-.23*depth,
  blur,
  frame:centerFrame+centerFrame*Math.min(1,gap)*Math.sign(distance)
 }
}
