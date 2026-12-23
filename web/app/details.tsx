'use client'
import {useEffect,useRef,type ReactNode} from 'react'
import {Clock3,Link2,Database,Layers3,X,Heart,Hourglass} from 'lucide-react'
import {deadline,difference,type Kind,type Point} from '@/lib/pulse/model'
import {isReel,isDaily} from '@/lib/pulse/groups'
import {fmt,Mark,Cover,meta,tones} from './visual'
import {useLocale} from './locale'
import {contentTag} from './categories'
import CardDownload from './card-download'
import {sampleMode,sampledAt} from './research-data'
export function Modal({label,children,close}:{label:string,children:ReactNode,close:()=>void}){
 const {t}=useLocale()
 const modal=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  const node=modal.current!
  node.showModal()
  const old=document.body.style.overflow;document.body.style.overflow='hidden'
  return ()=>{node.close();document.body.style.overflow=old}
 },[])
 return <dialog aria-label={label} ref={modal} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===modal.current)close()}}>
 <div className="sheet"><div className="grip"/><div className="sheethead"><h2>{label}</h2><button className="round" aria-label={t('关闭','Close','닫기','閉じる')} onClick={close}><X size={19}/></button></div>{children}</div></dialog>
}
const longTime=(s:string)=>s.slice(0,10).replaceAll('-','/')+'  '+s.slice(11,19)
export function MetricDelta({data,i,detail=false}:{data:Point[],i:number,detail?:boolean}){
 const {t}=useLocale()
 const d=difference(data,i)
 if(!d)return <span className="subtle">{detail?(
  i<=0?t('本月首条','First this month','이달 첫 기록','今月の初回記録'):
  data[i]?.value==null?t('暂不可比','No comparison','비교 불가','比較不可'):
  t('上一条缺数据','Previous value unavailable','이전 기록 없음','前回のデータなし')
 ):'—'}</span>
 const sign=d.delta>0?'+':d.delta<0?'−':''
 const tag=d.rate===null?'—':sign+Math.abs(d.rate).toFixed(1)+'%'
 const day=!!data[i].run
 const amount=fmt(Math.abs(d.delta))
 const change=d.delta?t(
  (d.delta>0?'增加 ':'减少 ')+amount+(day?' 点':''),
  sign+amount+(day?' pts':''),
  sign+amount+(day?'점':''),
  sign+amount+(day?'ポイント':'')
 ):t('持平','Unchanged','변동 없음','変化なし')
 return <span className={'deltawrap'+(detail?' wide':'')}><b className={d.delta>0?'up':d.delta<0?'down':'flat'}>{tag}</b>{detail&&<span>{day?
  t('较前一天'+change,change+' vs. yesterday','전일 대비 '+change,'前日比 '+change):
  t('较上一条'+change,change+' vs. previous','이전 게시물 대비 '+change,'前回比 '+change)
 }</span>}</span>
}
function missedText(reason:string,t:ReturnType<typeof useLocale>['t']){
 return ({
  found_late:t('发现时已经过了 3 小时窗口','the post was found after its 3-hour window','3시간 창이 지난 뒤 발견됨','3時間の計測枠を過ぎてから見つかりました'),
  source_failed:t('到点读取时平台没有返回数据','the platform returned no figures at that time','해당 시각에 플랫폼이 수치를 반환하지 않음','該当時刻にプラットフォームから数値を取得できませんでした'),
  not_running:t('到点时采集程序没有运行','the collector was not running at that time','해당 시각에 수집기가 실행되지 않음','該当時刻に収集プログラムが動いていませんでした'),
  archive:t('早期记录，当时没有读数','early record with no reading','초기 기록으로 측정값 없음','初期の記録のため計測値なし'),
  unsupported:t('这个平台暂时没有自动采集','automatic collection is not available for this platform yet','이 플랫폼은 아직 자동 수집을 지원하지 않음','このプラットフォームはまだ自動収集に対応していません')
 } as Record<string,string>)[reason]??reason
}
function targetOf(p:Point){
 return p.item&&!p.conflictTime?deadline(p.item):undefined
}
function endpointText(p?:Point){
 return p?.value==null?'—':fmt(p.value)
}
export function RecordDetails({kind,p,views:originalViews,likes,now,likesOnly=false}:{kind:Kind,p:Point,views?:Point,likes?:Point,now:number,likesOnly?:boolean}){
 const {t,date,name,title,state}=useLocale()
 const hideViews=likesOnly&&kind==='instagram'&&originalViews?.value==null
 const views=hideViews?undefined:originalViews
 const item=p.item
 const topic=contentTag(p,t)
 const target=targetOf(p)
 const viewTime=sampledAt(views),likeTime=sampledAt(likes)
 const actualTimes=target&&((viewTime&&viewTime!==target)||(likeTime&&likeTime!==target))
 const modes=[sampleMode(views),sampleMode(likes)]
 const sources=!item&&p.source?[p.source]:[]
 const counters=[...new Set([views,likes].flatMap(row=>{
  if(!item||row?.value==null||!row.source||row.source===item.url)return []
  try{
   const link=new URL(row.source)
   if(link.protocol!=='https:'||link.username||link.password)return []
   return [link.href]
  }catch{return []}
 }))]
 const missing=views?.value==null&&likes?.value==null
 const photo=kind==='instagram'&&!isReel(p)
 const korea=t('韩国','Korea','한국','韓国')
 const heading=item?title(p):date(p.at)+' · '+korea
 const start=item?.timeBasis==='scheduled'?t('预告时间','Scheduled','시작 예정','開始予定'):
  item?.timeBasis==='replay'?t('回放时间','Replay posted','다시보기 공개','アーカイブ公開'):
  kind==='live'?t('实际开播','Live start','방송 시작','配信開始'):t('发布时间','Published','게시 시각','公開時刻')
 const urlName=(s:string)=>{
  const site=new URL(s).hostname.replace(/^www\./,'')
  return ({'vidiq.com':'vidIQ','velocity.rescene-feed.workers.dev':'RESCENE Velocity','trends.google.com':'Google Trends','datalab.naver.com':'Naver DataLab',
   'selca.kastden.org':t('Selca · 官方发布存档','Selca · Post archive','Selca · 공식 게시물 아카이브','Selca · 公式投稿アーカイブ'),
   'instagram.com':'Instagram','youtube.com':'YouTube','x.com':t('官方开播预告','Live announcement','공식 방송 예고','公式配信予告')} as Record<string,string>)[site]||site
 }
 return <div className="details" style={tones(kind)}>
 {item&&kind==='instagram'&&<a className="posthero" href={item.url} target="_blank" rel="noreferrer" aria-label={t('打开 Instagram 官方原帖','Open original Instagram post','Instagram 원본 게시물 열기','Instagram の元の投稿を開く')}><Cover p={p} k={kind}/></a>}
 <div className="detailtitle">{item&&kind!=='instagram'?<Cover p={p} k={kind}/>:<Mark k={kind}/>}<div><small>{name(kind)}{topic&&<span className="kindChip">{topic}</span>}</small><h3 translate={item?"no":undefined}>{heading}</h3></div></div>
 {p.pending?<p>{t('待更新','Pending','업데이트 대기','更新待ち')}</p>:<>
 <div className="infobox">
 {item?<><div><span>{start}</span><b>{longTime(item.at)}</b></div>
  {p.removed&&<div><span>{t('原帖状态','Post status','게시물 상태','投稿状況')}</span><b>{t('已删除','Removed','삭제됨','削除済み')}</b></div>}
  {p.removedReviewed&&p.removed&&<div><span>{t('确认时间','Confirmed','확인 시각','確認時刻')}</span><b>{longTime(p.removedReviewed)}</b></div>}
  {p.repostOf&&<div><span>{t('发布类型','Post type','게시 유형','投稿の種類')}</span><b>{t('重新发布','Reposted','재게시','再投稿')}</b></div>}
  {target&&<div><span>{t('满 3 小时','3h mark','3시간 시점','3時間後')}</span><b>{longTime(target)}</b></div>}
 {modes.includes('within_20m')?<div><span>{t('采样范围','Window','측정 범위','計測範囲')}</span><b>{t('3 小时 ±20 分钟','3 h ±20 min','3시간 ±20분','3時間 ±20分')}</b></div>:modes.includes('within_5m')&&<div><span>{t('采样范围','Window','측정 범위','計測範囲')}</span><b>{t('3 小时 ±5 分钟','3 h ±5 min','3시간 ±5분','3時間 ±5分')}</b></div>}
 {modes.includes('reference')&&<div><span>{t('采样类型','Sample type','측정 유형','計測区分')}</span><b>{t('近似 · 不计入准时平均','Approximate · excluded from averages','근사치 · 평균 제외','近似値 · 平均に含めない')}</b></div>}
 {actualTimes&&viewTime&&<div><span>{viewTime===likeTime?
  t('实际采样','Sampled','실측 시각','実測時刻'):photo?
  t('浏览采样','Views sampled','조회 수 측정','閲覧数の計測'):t('播放采样','Plays sampled','재생 수 측정','再生数の計測')
 }</span><b>{longTime(viewTime)}</b></div>}
 {actualTimes&&likeTime&&likeTime!==viewTime&&<div><span>{t('点赞采样','Likes sampled','좋아요 측정','いいねの計測')}</span><b>{longTime(likeTime)}</b></div>}
 {!hideViews&&<div><span>{photo?t('浏览量','Views','조회 수','閲覧数'):t('播放量','Plays','재생 수','再生数')}</span><b className="color">{endpointText(views)}</b></div>}
 <div><span>{t('点赞数','Likes','좋아요','いいね数')}</span><b className={hideViews?'color':'color reaction'}>{endpointText(likes)}</b></div></>:<div><span>{t('每日搜索指数','Daily search index','일별 검색 지수','日別検索指数')}</span><b className="color">{endpointText(p)}</b></div>}
 {p.run&&<><div><span>{t('检索词','Search terms','검색어','検索語')}</span><b>리센느 + RESCENE</b></div><div><span>{t('地区与频率','Region & interval','지역 및 주기','地域と間隔')}</span><b>{t('韩国 · 日指数','Korea · Daily','한국 · 일별','韓国 · 日別')}</b></div></>}
 {p.run&&<div><span>{t('查阅时间','Checked','조회 시각','参照時刻')}</span><b>{longTime(p.reviewed)}</b></div>}
 </div>
 {item&&(views?.conflict||likes?.conflict)?<p>{t('存在冲突的指标暂不参与比较。','Conflicting figures are excluded from comparisons.','수치가 일치하지 않는 항목은 비교에서 제외합니다.','数値が一致しない項目は比較から除外します。')}</p>:item&&!p.removed&&missing&&(!target||Date.parse(target)>now)?<p>{state(p,now)}</p>:null}
 {item&&missing&&p.missed&&<p>{t('没有读到：','No reading: ','미측정: ','未計測：')+missedText(p.missed,t)}</p>}
 {p.run&&<p>{t('100 是该平台本次查询的最高日指数。出现新高后，之前的指数可能随之调整。','100 marks the peak in this query. A new peak may rescale earlier values.','이번 조회의 일별 최고 지수가 100입니다. 최고치가 바뀌면 이전 값도 조정될 수 있습니다.','今回の検索期間の最高値を100とします。最高値が変わると過去の指数も変動することがあります。')}</p>}

 {counters.length>0&&<div className="readingSources">
  <span>{t('采样来源','Count source','측정 출처','計測元')}</span>
  {counters.map(s=><a key={s} href={s} target="_blank" rel="noreferrer">{urlName(s)}</a>)}
 </div>}
 <div className="actionlinks">
 {item&&<a href={item.url} target="_blank" rel="noreferrer"><Link2 size={17}/>{t('官方原帖','Original post','공식 원문','公式投稿')}</a>}
 {sources.map(s=><a key={s} href={s} target="_blank" rel="noreferrer"><Database size={16}/>{urlName(s)}</a>)}
 {!missing&&<CardDownload kind={kind} point={p} views={views} likes={likes} likesOnly={hideViews}/>}
 </div></>}
 <small className="bottominfo">{p.run?
  t('日期按平台公布，查阅时间为韩国时间 KST','Dates follow the platform. Check times are in KST.','날짜는 플랫폼 기준, 조회 시각은 한국 시간(KST)입니다.','日付は各サービスの表記、参照時刻は韓国時間（KST）です。'):
  t('时间均按韩国时间 KST 显示','All times are in Korea Standard Time (KST).','모든 시각은 한국 시간(KST)입니다.','時刻はすべて韓国時間（KST）です。')
 }</small>
 </div>
}
export function About({kind}:{kind:Kind}){
 const {t,name,short}=useLocale()
 const ig=kind==='instagram'
 if(kind==='google'||kind==='naver')return <div className="about">
  <div><Database/><section><h3>{name(kind)} · {t('韩国','Korea','한국','韓国')}</h3><p>{kind==='google'?
   t('合并查询 리센느 和 RESCENE，统计韩国地区所有类别的网页搜索热度。','Web search interest in Korea for 리센느 and RESCENE combined, across all categories.','한국 내 리센느와 RESCENE의 웹 검색 관심도를 모든 카테고리에서 합산합니다.','韓国の全カテゴリーで、리센느 と RESCENE を合わせたウェブ検索の関心度です。'):
   t('将 리센느 和 RESCENE 合为一个主题，统计韩国搜索量的相对变化。不限设备、性别或年龄。','Relative search volume for 리센느 and RESCENE as one topic in Korea, across devices, genders and ages.','리센느와 RESCENE을 한 주제로 묶은 한국의 상대 검색량입니다. 기기, 성별, 연령 제한이 없습니다.','韓国のリセンヌの検索語 리센느 と RESCENE をまとめた相対検索量です。端末、性別、年齢は問いません。')
  }</p></section></div>
  <div><Layers3/><section><h3>{t('100 代表什么？','What does 100 mean?','100의 의미','100 の意味')}</h3><p>{t(
   '100 代表当月 '+short(kind)+' 搜索热度的最高值。月内出现新高时，之前的指数可能随之调整。',
   short(kind)+' assigns a score of 100 to the day with the highest search interest each month. A new peak can change earlier scores that month.',
   short(kind)+'에서는 매달 검색 관심도가 가장 높은 날을 100으로 정합니다. 이달 최고치가 바뀌면 앞선 지수도 조정될 수 있습니다.',
   short(kind)+'では、月ごとに検索の関心度が最も高かった日を100とします。月内の最高値が更新されると、それまでの値も変わることがあります。'
  )}</p></section></div>
  <div><Clock3/><section><h3>{t('日期与涨跌','Dates and changes','날짜와 등락','日付と変化')}</h3><p>{t(
   '按韩国时间统计平台已公布的完整日数据。涨跌仅与同月前一天比较。查阅时间为韩国时间（KST）。',
   'We use published data for complete days in Korea. Changes compare consecutive days within the same month. Check times use KST.',
   '한국 시간 기준으로 확정된 일별 자료만 기록합니다. 같은 달의 전날과 비교하며 조회 시각은 한국 시간(KST) 기준입니다.',
   '韓国時間で確定した日別データを使い、同じ月の前日と比較します。参照時刻は韓国時間（KST）です。'
  )}</p></section></div>
 </div>
 return <div className="about">
 <div><Clock3/><section><h3>{t('如何采样','How we measure','측정 방법','計測方法')}</h3><p>{ig?
  t('每篇帖子从发布时单独计时，记录累计浏览量和点赞数。',
   'We track views and likes separately for each post from the time it goes live.',
   '게시물마다 게시 시각을 기준으로 누적 조회 수와 좋아요 수를 기록합니다.',
   '投稿ごとに公開時刻を起点として累計閲覧数といいね数を記録します。'):
  kind==='tiktok'?t('只记录官方视频的累计播放量和点赞数，不含图集。',
   'We track views and likes for official videos only. Photo posts are excluded.',
   '공식 영상의 누적 조회 수와 좋아요 수만 기록하며 사진 게시물은 제외합니다.',
   '公式動画の累計再生数といいね数を記録します。写真投稿は除きます。'):
  t('记录累计播放量和点赞数。首映和直播从实际开始时算起。',
   'We track total views and likes. For premieres and live streams, the clock starts when they actually begin.',
   '누적 조회 수와 좋아요 수를 기록합니다. 최초 공개와 라이브는 실제 시작 시각부터 계산합니다.',
   '累計再生数と高評価数を記録します。プレミア公開とライブ配信は実際の開始時刻が起点です。')
 }{t('以发布满 3 小时为准，在前后 5 分钟内读数，选最接近的一次。错过就留空，不估算。偏差超过 5 分钟的早期数据会在作品详情里注明，不与准时数据一起平均。',
   ' We read within ±5 minutes of the 3-hour mark and keep the closest reading. Missed readings stay blank. Early figures outside that window are noted in the post details and are never averaged with on-time readings.',
   ' 공개 3시간 시점의 전후 5분 안에 측정해 가장 가까운 값을 사용합니다. 놓친 값은 비워 두며, 범위를 벗어난 초기 값은 게시물 상세에 표시하고 평균에 섞지 않습니다.',
   '公開3時間後の前後5分以内に計測し、最も近い値を使います。逃した値は空欄のままとし、範囲外の初期データは投稿の詳細に明記し、平均に含めません。')}</p></section></div>
 <div><Hourglass/><section><h3>{t('为什么选 3 小时？','Why 3 hours?','왜 3시간인가요?','なぜ3時間？')}</h3><p>{t(
  '3 小时给观众留出了观看和互动的时间，也方便比较不同作品的早期热度。这些数字不代表作品的最终表现。',
  'Three hours gives people time to watch and interact. It lets us compare early interest across releases. Long-term performance may differ.',
  '3시간이면 사람들이 콘텐츠를 보고 반응할 시간이 있어 초기 관심도를 비교하기 좋습니다. 이 수치가 최종 성과를 나타내지는 않습니다.',
  '3時間あれば視聴したり反応したりする時間があり、公開初期の反響を比較できます。最終的な成果を示す数字ではありません。'
 )}</p></section></div>
 <div><Layers3/><section><h3>{t('比较方式','Comparisons','비교 방식','比較方法')}</h3><p>{isDaily(kind)?
  t('按韩国时间，同一天发布的作品合为一组，柱子是当天平均，涨跌与上一个发布日比较。月平均按每条作品算一次。','Posts from the same day in Korea form one group. Each bar is that day’s average, compared with the previous posting day. In monthly averages every post counts once.','한국 시간으로 같은 날 게시물을 한 그룹으로 묶습니다. 막대는 그날 평균이며 직전 게시일과 비교합니다. 월평균은 게시물마다 한 번씩 계산합니다.','韓国時間で同じ日の投稿を1組にまとめます。棒はその日の平均で、直前の投稿日と比較します。月平均では各投稿を1回ずつ数えます。'):
  t('长视频和直播只与同类的上一条比较。播放和点赞分开计算。','Videos and streams are compared separately with their immediate predecessor. Views and likes are independent.','동영상, Shorts, 라이브는 각각 직전 콘텐츠와 비교합니다. 조회 수와 좋아요는 따로 계산합니다.','動画、ショート、ライブは同じ種類の直前の作品と比較します。再生数といいね数は個別に扱い、')
 }</p></section></div>
 <div><Heart/><section><h3>{t('点赞占比','Like rate','좋아요 비율','いいね率')}</h3><p>{ig?
 t('平均点赞数 ÷ 平均浏览量 × 100%。','Average likes ÷ average views × 100%.','총 좋아요 수 ÷ 총 조회 수 × 100%.','合計いいね数 ÷ 合計閲覧数 × 100%。'):
 t('点赞数 ÷ 播放量 × 100%。左柱为播放量，右柱为点赞数，两者使用同一刻度。','Likes ÷ views × 100%. Views on the left and likes on the right share the same scale.','좋아요 수 ÷ 조회 수 × 100%. 왼쪽은 조회 수, 오른쪽은 좋아요 수이며 같은 눈금을 사용합니다.','いいね数 ÷ 再生数 × 100%。左の再生数と右のいいね数は同じ目盛りで表示します。')}</p></section></div>
 </div>
}
type RecordMap=Map<string,Point>
function csvTiming(p?:Point){
 if(p?.value==null)return ''
 return {exact:'满 3h',within_5m:'3h ±5 分钟',within_20m:'3h ±20 分钟',reference:'近似',missing:'采样时间待核'}[sampleMode(p)]
}
export function csvRows(rows:Point[],k:Kind,views:RecordMap,likes:RecordMap){
 const search=k==='naver'||k==='google'
 const header=search?['分类','平台日期','日指数','较前一天','查阅时间 KST','来源']:
  ['分类','作品','发布或开播 KST','时间依据','满 3 小时 KST',k==='instagram'?'3h 浏览或播放':'3h 播放','3h 点赞','原帖','发布来源','发布查阅 KST','播放或浏览来源','查阅时间 KST','点赞来源','查阅时间 KST','播放或浏览采样 KST','点赞采样 KST','播放或浏览口径','点赞口径','原帖状态','确认下架 KST','重发前链接']
 const data=rows.map((p,i)=>{
  if(search)return [meta[k].name,p.at,p.value,difference(rows,i)?.delta,p.reviewed,p.source]
  const v=views.get(p.id),l=likes.get(p.id)
  const publication=p.records?.find(r=>r.method==='listing'&&r.at===p.at)??p.item??p
  return [meta[k].name,p.label,p.at,p.item?.timeBasis,targetOf(p),v?.displayCount??v?.value,l?.displayCount??l?.value,p.item?.url,publication.source,publication.reviewed,v?.value!=null?v.source:'',v?.value!=null?v.reviewed:'',l?.value!=null?l.source:'',l?.value!=null?l.reviewed:'',sampledAt(v),sampledAt(l),csvTiming(v),csvTiming(l),p.removed?'已删除':'',p.removedReviewed,p.repostOf]
 })
 return [header,...data]
}
export function exportCSV(rows:Point[],k:Kind,views:RecordMap,likes:RecordMap){
 const esc=(v:unknown)=>{let s=String(v??'');if(typeof v==='string'&&/^[=+@-]/.test(s))s="'"+s
 return '"'+s.replaceAll('"','""')+'"'}
 const lines=csvRows(rows,k,views,likes).map(line=>line.map(esc).join(','))
 const url=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8;'}))
 const a=document.createElement('a');a.href=url;a.download='RESCENE-'+k+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),15000)
}
