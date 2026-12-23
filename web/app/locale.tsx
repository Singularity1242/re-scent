'use client'
import {createContext,useContext,useEffect,useMemo,useState,type ReactNode} from 'react'
import {Globe2,ChevronDown} from 'lucide-react'
import {status,type Point,type Kind} from '@/lib/pulse/model'
import {isDayGroup} from '@/lib/pulse/groups'

const languages={zh:'中文',en:'English',ko:'한국어',ja:'日本語'} as const
export type Language=keyof typeof languages
const codes=Object.keys(languages) as Language[]
const valid=(code:unknown):code is Language=>codes.includes(code as Language)
const htmlCode=(lang:Language)=>lang==='zh'?'zh-CN':lang
const enMonths='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
export function dictionary(lang:Language){
 const t=(zh:string,en:string,ko:string,ja:string)=>({zh,en,ko,ja}[lang])
 const month=(iso:string)=>{
  const n=Number(iso.slice(5,7))
  return t(n+'月',enMonths[n-1],n+'월',n+'月')
 }
 const date=(iso:string)=>{
  const n=Number(iso.slice(5,7)),d=Number(iso.slice(8,10))
  return t(n+' 月 '+d+' 日',month(iso)+' '+d,n+'월 '+d+'일',n+'月'+d+'日')
 }
 const short=(kind:Kind)=>({
  video:t('长视频','Videos','동영상','動画'),shorts:t('Shorts','Shorts','쇼츠','ショート'),
  live:t('直播','Live','라이브','ライブ'),instagram:'IG',tiktok:'TikTok',google:'Google',naver:'Naver'
 }[kind])
 const name=(k:Kind)=>k==='tiktok'?'TikTok':k==='instagram'?'Instagram':k==='google'?'Google Trends':k==='naver'?'Naver DataLab':'YouTube '+short(k)
 function title(p:Point){
  if(isDayGroup(p)){
   const n=p.members??0,m=p.sampled??0
   if(m>0&&m<n&&!p.pending)return t(n+' 条 · '+m+' 条有读数',n+' posts · '+m+' measured','게시물 '+n+'개 · 측정 '+m+'개',n+'件 · 計測済み '+m+'件')
   return t(n+' 条均值','Average of '+n+' posts','게시물 '+n+'개 평균',n+'件の平均')
  }
  // Keep source titles intact. Captionless IG posts are identified by member name.
  const original=p.item?.title||p.label
  return p.item?.kind==='instagram'&&/^(WONI|LIV|MINAMI|ZENA|MAY) · 官方图帖$/.test(original)?original.split(' · ')[0]:original
 }
 const terms:Record<string,string>={
  '已删除':t('已删除','Removed','삭제됨','削除済み'),
  '读数待核':t('读数待核','Under review','수치 확인 중','数値を確認中'),
  '待更新':t('待更新','Pending','업데이트 대기','更新待ち'),
  '缺指数':t('缺指数','No index','지수 없음','指数なし'),
  '开播待核':t('开播待核','Start unconfirmed','시작 시간 확인 중','開始時刻を確認中'),
  '尚未发布':t('尚未发布','Upcoming','공개 예정','公開予定'),
  '未满 3 小时':t('未满 3 小时','Under 3 h','3시간 미만','3時間未満'),
  '已结束 · 缺测':t('已结束 · 缺测','Ended · No data','종료 · 기록 없음','終了 · 記録なし'),
  '缺 3 小时记录':t('缺 3 小时记录','No 3-hour data','3시간 기록 없음','3時間後の記録なし')
 }
 const state=(p:Point,now:number)=>terms[status(p,now)]??'—'
 return {lang,t,month,date,name,short,title,state}
}
const LocaleContext=createContext(dictionary('zh'))
const Setter=createContext<(l:Language)=>void>(()=>{})
export const useLocale=()=>useContext(LocaleContext)
export function LocaleProvider({children,initial='zh'}:{children:ReactNode,initial?:Language}){
 const [lang,setLang]=useState<Language>(initial)
 const value=useMemo(()=>dictionary(lang),[lang])
 useEffect(()=>{
  let saved=new URLSearchParams(location.search).get('lang')
  try{if(!valid(saved))saved=localStorage.getItem('rescene:lang')}catch{}
  if(valid(saved))setLang(saved)
 },[])
 useEffect(()=>{
  document.documentElement.lang=htmlCode(lang)
  document.title='RESCENE Data'
 },[lang,value])
 function choose(next:Language){
  if(!valid(next))return
  setLang(next)
  try{localStorage.setItem('rescene:lang',next)}catch{}
  try{const u=new URL(location.href);u.searchParams.set('lang',next);history.replaceState(null,'',u)}catch{}
 }
 return <LocaleContext.Provider value={value}><Setter.Provider value={choose}>{children}</Setter.Provider></LocaleContext.Provider>
}
export function LanguagePicker(){
 const {lang,t}=useLocale(),choose=useContext(Setter)
 return <label className="languagePicker">
  <Globe2 size={17} aria-hidden="true" strokeWidth={1.8}/>
  <span aria-hidden="true">{languages[lang]}</span>
  <ChevronDown size={13} aria-hidden="true" strokeWidth={2.25}/>
  <select aria-label={t('语言','Language','언어','言語')} value={lang} onChange={e=>choose(e.target.value as Language)}>
   {codes.map(c=><option key={c} value={c} lang={htmlCode(c)}>{languages[c]}</option>)}
  </select>
 </label>
}
