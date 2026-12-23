// Record lists use ISO dates, months or timestamps normalized to KST.
// Leave the time series and the objects used for selection and deltas intact.
export function newestFirst<T>(rows:readonly T[],stamp:(row:T)=>string,limit?:number){
 const ordered=rows.slice().sort((a,b)=>stamp(b).localeCompare(stamp(a)))
 return limit==null?ordered:ordered.slice(0,limit)
}

export function postList<T extends {at:string}>(rows:readonly T[],limit?:number){
 return newestFirst(rows,row=>row.at,limit)
}
