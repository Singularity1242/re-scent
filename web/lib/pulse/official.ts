export const profiles={
 tiktok:'https://www.tiktok.com/@rescene_official',
 youtube:'https://www.youtube.com/@RESCENE_official',
 instagram:'https://www.instagram.com/rescene_official/',
 spotify:'https://open.spotify.com/artist/5deOsjuFTKrNMJW3rKuL8S'
} as const
export type Network=keyof typeof profiles
export type Reading={platform:Network,source:string,observed:string,count:number,basis?:'statsV2'}
export function official(input:unknown,now=Date.now()):Reading{
 const {platform,source,observed,count,basis}=input as Reading
 if(!Object.hasOwn(profiles,platform)||profiles[platform]!==source)throw Error('Verify official profile')
 const time=Date.parse(observed)
 if(typeof observed!=='string'||!Number.isFinite(time)||new Date(time+32400000).toISOString().slice(0,19)+'+09:00'!==observed||
 time>now+60000||now-time>86400000)throw Error('Verify observation time in KST')
 if(!Number.isSafeInteger(count)||count<=0||count>1_000_000_000)throw Error('Full positive count required')
 if(platform==='youtube'&&count%10**Math.max(0,String(count).length-3))throw Error('Use YouTube display precision')
 if(platform==='tiktok'){
  if(basis!=='statsV2')throw Error('Full TikTok follower count required')
  return {platform,source,observed,count,basis}
 }
 return {platform,source,observed,count}
}
