// The collector commits fresh numbers to the repository. Reading them from
// there means the page itself does not have to be republished for each one.
// The copy published with the page is the fallback. Covers go the other way
// round: the published copy first, then the repository for the newest ones.
function live(){
 const owner=/^([\w-]+)\.github\.io$/.exec(location.hostname)?.[1]
 const repo=location.pathname.split('/')[1]
 return owner&&repo?`https://raw.githubusercontent.com/${owner}/${repo}/main/site/`:null
}
export const covers=(path:string)=>[path,...[live()].flatMap(root=>root?[root+path]:[])]
export async function readFeed<T extends object>(name:string,signal?:AbortSignal):Promise<T>{
 const base=live()
 for(const root of base?[base+'data/','data/']:['data/']){
  try{
   const r=await fetch(root+name,{cache:'no-cache',signal})
   if(r.ok)return await r.json() as T
  }catch(e){if(signal?.aborted)throw e}
 }
 throw Error('No data: '+name)
}
