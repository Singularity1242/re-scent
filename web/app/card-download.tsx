'use client'
import {useEffect,useState} from 'react'
import {Download,Image as Picture} from 'lucide-react'
import type {Point,Kind} from '@/lib/pulse/model'
import {useLocale} from './locale'
import {meta,fmt,isSearch} from './visual'
import {contentTag} from './categories'
import {sampleMode,sampledAt} from './research-data'

type Props={kind:Kind,point:Point,views?:Point,likes?:Point,likesOnly?:boolean}

// Draw entirely from the selected record. Never fetch a current counter,
// thumbnail, or private endpoint when rendering a shareable image.
export default function CardDownload({kind,point:p,views,likes,likesOnly=false}:Props){
 const {t,title,name}=useLocale()
 const [failed,setFailed]=useState(false)
 const [image,show]=useState<string>()
 useEffect(()=>()=>{if(image)URL.revokeObjectURL(image)},[image])
 const file='RESCENE-'+kind+'-'+p.at.slice(0,10)+(isSearch(kind)?'':'-'+p.id.split(':').at(-1))+'.jpg'
 function createImage(){
  if(image){show(undefined);return}
  try{
   const canvas=document.createElement('canvas')
   canvas.width=1080;canvas.height=760
   const ctx=canvas.getContext('2d',{alpha:false,colorSpace:'srgb'})
   if(!ctx)throw Error()
   const search=isSearch(kind),color=meta[kind].tone,ink='#191a20',sub='#606573',mint='#0c776b'
   const v=views?.value,l=likes?.value
   const modes=[views,likes].filter(row=>row?.value!=null).map(row=>sampleMode(row))
   const approx=!!(views?.approximate||likes?.approximate)
   const showTimes=modes.some(mode=>mode!=='exact')
   const sampled=(row?:Point)=>{
    const stamp=sampledAt(row)
    return stamp?stamp.slice(0,10).replaceAll('-','/')+'  '+stamp.slice(11,19)+' KST':''
   }
   const day=p.at.slice(0,10).replaceAll('-','/')
   const tag=contentTag(p,t)
   function box(x:number,y:number,w:number,h:number,r:number,fill:string){
    ctx!.fillStyle=fill;ctx!.beginPath();ctx!.roundRect(x,y,w,h,r);ctx!.fill()
   }
   function label(s:string,x:number,y:number,size:number,weight:number,fill:string,width:number,alignment:CanvasTextAlign='left'){
    ctx!.font=weight+' '+size+'px -apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif'
    ctx!.textAlign=alignment
    ctx!.fillStyle=fill
    let str=s
    if(ctx!.measureText(s).width>width){
     const chars=Array.from(s)
     while(chars.length&&ctx!.measureText(chars.join('')+'…').width>width)chars.pop()
     str=chars.join('')+'…'
    }
    ctx!.fillText(str,x,y,width)
   }
   box(0,0,1080,760,0,'#f3f4f7')
   box(32,32,1016,696,48,'white')
   box(90,92,20,20,10,color)
   label('RESCENE Data',129,116,38,710,ink,420)
   label(name(kind),990,116,34,600,sub,470,'right')
   label(search?'리센느 + RESCENE':title(p),90,218,43,660,ink,900)
   const timing=search?t('韩国 · 日指数','Korea · Daily index','한국 · 일별 지수','韓国 · 日次指数'):
    p.at.slice(11,19)+' KST'+(tag?'   ·   '+tag:'')
   label(day+'   ·   '+timing,90,273,30,500,sub,900)
   box(90,319,900,2,1,'#e5e6eb')
   if(search){
    label(fmt(p.value!),90,475,122,680,ink,430)
    label(t('月内峰值 100','Monthly peak = 100','월 최고점 100','月間最高値 100'),990,466,32,550,sub,470,'right')
    box(90,536,900,20,10,'#eef0f4')
    const w=9*Math.min(100,Math.max(0,p.value!))
    if(w>0)box(90,536,w,20,Math.min(10,w/2),color)
   }else if(likesOnly&&kind==='instagram'&&v==null&&l!=null){
    label(t('点赞数','Likes','좋아요','いいね'),540,414,34,550,sub,900,'center')
    label(fmt(l),540,535,108,680,color,900,'center')
    if(showTimes)label(sampled(likes),540,586,25,500,sub,900,'center')
   }else{
    const stat=(x:number,word:string,value:number|null|undefined,tone:string,estimate?:string)=>{
     label(word,x,395,32,520,sub,420)
     label(value==null?(estimate??'—'):(approx?'≈':'')+fmt(value),x,488,73,670,value==null&&!estimate?sub:tone,425)
    }
    stat(90,kind==='instagram'?t('浏览量','Views','조회 수','閲覧数'):t('播放量','Views','조회 수','再生数'),v,ink)
    stat(563,t('点赞数','Likes','좋아요','いいね'),l,mint)
    if(showTimes){
     label(sampled(views),90,529,24,500,sub,425)
     label(sampled(likes),563,529,24,500,sub,425)
    }
    const ratio=v!=null&&v>0&&l!=null?(l/v*100).toFixed(2)+'%':'—'
    label(t('点赞占比','Like rate','좋아요 비율','いいね率')+'   '+ratio,90,showTimes?583:569,33,600,mint,890)
   }
   box(90,612,900,2,1,'#e5e6eb')
   const metric=search?t('韩国搜索','Korea search','한국 검색','韓国の検索'):modes.includes('missing')?
    t('采样时间待核','Time unverified','측정 시각 미확인','計測時刻未確認'):modes.includes('reference')?
    t('约 3 小时 · 历史参考','Approx. 3 h · Reference','약 3시간 · 과거 기록','約3時間 · 過去の参考値'):
    modes.includes('within_20m')?t('3 小时 ±20 分钟','3 h ±20 min','3시간 ±20분','3時間 ±20分'):
    modes.includes('within_5m')?t('3 小时 ±5 分钟','3 h ±5 min','3시간 ±5분','3時間 ±5分'):
    t('满 3 小时','3-hour snapshot','공개 3시간 후','公開3時間後')
   label(metric,90,674,27,500,sub,439)
   const src=search?meta[kind].name:kind==='instagram'||kind==='tiktok'?'@rescene_official':'@RESCENE_official'
   label(src,990,674,28,520,sub,455,'right')
   canvas.toBlob(blob=>{
    if(!blob){setFailed(true);return}
    show(URL.createObjectURL(blob))
    setFailed(false)
   },'image/jpeg',0.92)
  }catch{setFailed(true)}
 }
 return <>
  <button type="button" className="saveCard" aria-expanded={!!image} onClick={createImage}>
   <Picture size={16}/>{failed?t('重试','Retry','재시도','再試行'):image?t('收起图片','Hide image','이미지 닫기','画像を閉じる'):t('保存图片','Save image','이미지 저장','画像を保存')}
  </button>
  {image&&<div className="cardPreview">
   <img src={image} width="1080" height="760" alt={name(kind)+' · '+p.at.slice(0,10)} onLoad={e=>e.currentTarget.parentElement?.scrollIntoView({block:'nearest'})}/>
   <a href={image} download={file}><Download size={16}/>{t('下载 JPG','Download JPG','JPG 다운로드','JPG をダウンロード')}</a>
  </div>}
 </>
}
