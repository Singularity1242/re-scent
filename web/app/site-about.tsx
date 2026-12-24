'use client'
import {ChevronDown} from 'lucide-react'
import {useLocale} from './locale'
import {FIRST_MONTH,TRACKING_START} from '@/lib/pulse/history'
import {useEffect,useRef} from 'react'

function Respect(){
 const {lang,t}=useLocale()
 if(lang==='zh')return <p className="respect"><span>请勿曲解或滥用本站数据，</span><span>也请勿借此攻击、贬低或骚扰他人。</span></p>
 return <p className="respect">{t(
 '',
 'Please don’t misrepresent or misuse the data, or use it to attack, belittle or harass anyone.',
 '데이터를 왜곡하거나 악용하지 말고, 이를 빌미로 누구도 공격하거나 비하하거나 괴롭히지 말아 주세요.',
 'データの歪曲や悪用はお控えください。誰かを攻撃したり、傷つけたり、嫌がらせをしたりするために使わないでください。'
 )}</p>
}
export default function SiteAbout(){
 const {t,date}=useLocale()
 const year=TRACKING_START.slice(0,4)
 const startYear=FIRST_MONTH.slice(0,4)
 const monthStart=FIRST_MONTH+'-01'
 const el=useRef<HTMLDetailsElement>(null)
 useEffect(()=>{
  const reveal=()=>{
   if(location.hash!=='#about'||!el.current)return
   el.current.open=true
   requestAnimationFrame(()=>el.current?.scrollIntoView({block:'start'}))
  }
  reveal()
  window.addEventListener('hashchange',reveal)
  return ()=>window.removeEventListener('hashchange',reveal)
 },[])
 return <details ref={el} className="siteAbout" id="about">
  <summary>{t('关于本站','About this site','사이트 소개','このサイトについて')}<ChevronDown size={17} aria-hidden="true"/></summary>
  <div>
  <p>{t(
   '我们参考 RESCENE 官方频道的公开数据，持续记录她们的点滴变化。希望每一位喜欢和关注 RESCENE 的人，都能在这里了解她们的近况，也能在日后回顾她们走过的路。',
   'We use public data from RESCENE’s official channels to follow the group’s journey, little by little. We hope everyone who cares about RESCENE can come here to see how they’re doing and, in years to come, look back on how far they’ve come.',
   '리센느 공식 채널에 공개된 데이터를 바탕으로 멤버들의 작은 변화까지 꾸준히 기록하고 있습니다. 리센느를 좋아하고 지켜봐 주시는 모든 분들이 이곳에서 멤버들의 근황을 살펴보고, 훗날 함께 걸어온 길을 돌아볼 수 있기를 바랍니다.',
   'RESCENEの公式チャンネルで公開されているデータをもとに、彼女たちの日々の小さな変化を記録しています。RESCENEを好きになり、見守ってくださる皆さんが、ここで彼女たちの近況を知り、いつかその歩みを振り返ることができれば嬉しいです。'
  )}</p>
  <p>{t('本站自 ','We’ve been keeping records since ','','')}
   <time dateTime={TRACKING_START}>{t(year+' 年 ','',year+'년 ',year+'年')}{date(TRACKING_START)}{t('',', '+year,'','')}</time>
   {t('起持续记录，按月归档。为尽可能完整地保留首月的记录，我们会尝试将数据追溯至 ',
    ' and organizing them by month. To make the first month’s archive as complete as possible, we’re trying to trace the data back to ',
    '부터 꾸준히 기록을 남기고 월별로 정리하고 있습니다. 첫 달의 기록을 최대한 온전히 남기기 위해 ',
    'から記録を続け、月ごとにまとめています。最初のひと月の記録をできる限り残せるよう、')}
   <time dateTime={monthStart}>{t(startYear+' 年 ','',startYear+'년 ',startYear+'年')}{date(monthStart)}{t('',', '+startYear,'','')}</time>
   {t('，部分早期记录或有所遗漏。',
    ', though some early records may be missing.',
    '까지 거슬러 올라가 자료를 모으고 있지만, 초기 기록은 일부 빠질 수 있습니다.',
    'までさかのぼってデータを集めていますが、初期の記録には一部抜けがあるかもしれません。')}
  </p>
  <Respect/>
  <p>{t('愿 RESCENE 的每一位成员都能长久、自在地走下去。','Wishing every member of RESCENE a long and fulfilling career.','리센느 모든 멤버가 오래도록 즐겁게 활동하길 응원합니다.','RESCENEの一人ひとりが、これからも長く自分らしく活動できることを願っています。')}</p>
  <p className="archiveInfo">{t(
   '本站由粉丝独立运营，不以营利为目的。数据均来自公开信息。',
   'Fans run this independent site on a noncommercial basis. All data comes from publicly available sources.',
   '팬들이 독립적으로 운영하는 비영리 사이트입니다. 모든 데이터는 공개된 자료를 바탕으로 정리했습니다.',
   '当サイトはファンが非営利で自主運営しています。すべてのデータは公開情報をもとにまとめています。'
  )}</p>
  </div>
 </details>
}
