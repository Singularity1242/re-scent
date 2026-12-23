import {createRoot} from 'react-dom/client'
import './app/globals.css'
import Dashboard from './app/dashboard'
import {readFeed} from './lib/source'
import {honorTitles} from './lib/pulse/honor-titles'
import {shownKinds,type Data} from './lib/pulse/model'
import type {DayCount,Platform} from './lib/pulse/audience'

async function start(){
 const [data,audience]=await Promise.all([readFeed<Data>('feed.json'),readFeed<Record<Platform,DayCount[]>>('audience.json')])
 const q=new URLSearchParams(location.search),view=q.get('view')
 createRoot(document.getElementById('root')!).render(<Dashboard honors={{years:honorTitles}} audience={audience} initial={data} now={Date.now()}
  startFirst={q.get('start')==='first'&&!q.get('month')} initialKind={shownKinds.find(k=>k===view)}
  initialSection={view==='honors'||view==='brand'?view:null}
  initialYear={view==='honors'?honorTitles.find(y=>y.year===q.get('year'))?.year:null}
  initialHonor={view==='honors'?q.get('honor')||q.get('month'):null}/>)
}
start().catch(()=>{document.getElementById('root')!.innerHTML='<p style="padding:48px;text-align:center">暂时读不到数据，请稍后刷新。</p>'})
