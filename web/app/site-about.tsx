'use client'
import {ChevronDown} from 'lucide-react'
import {useLocale} from './locale'
import {FIRST_MONTH,TRACKING_START} from '@/lib/pulse/history'
import {useEffect,useRef} from 'react'

export default function SiteAbout(){
 const {t}=useLocale()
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
   '因为喜欢 RESCENE，所以想把她们一路上的点滴变化都记下来。希望你能在这里看到她们的近况，日后回头看，也能想起她们是怎样一步步走过来的。',
   'We love RESCENE, so we wanted to keep track of the little changes along their way. We hope you can see how they’re doing here and, one day, look back and remember how they got there, step by step.',
   '리센느를 좋아하는 마음으로, 멤버들이 걸어가는 길의 작은 변화까지 남겨 두고 싶었습니다. 이곳에서 멤버들의 근황을 살펴보고, 훗날 돌아보며 한 걸음 한 걸음 걸어온 길을 떠올릴 수 있기를 바랍니다.',
   'RESCENEが好きだから、歩んでいく道のりの小さな変化まで残しておきたいと思いました。ここで彼女たちの近況を知り、いつか振り返ったときに、一歩ずつ歩んできた日々を思い出してもらえたら嬉しいです。'
  )}</p>
  <p>{t('记录从 ','Our records begin on ','기록은 ','記録は')}
   <time dateTime={TRACKING_START}>{t('2027 年 1 月 1 日','January 1, 2027','2027년 1월 1일','2027年1月1日')}</time>
   {t('开始，按月整理。更早的日子，我们也在尽力往回找，最早到 ',
    ' and are organized by month. We’re also doing our best to recover earlier days, as far back as ',
    '에 시작해 월별로 정리합니다. 그 이전의 날들도 ',
    'に始まり、月ごとにまとめています。それより前の日々も、')}
   <time dateTime={FIRST_MONTH+'-01'}>{t('2026 年 12 月 1 日','December 1, 2026','2026년 12월 1일','2026年12月1日')}</time>
   {t('，难免会有遗漏，还请见谅。',
    '. Some gaps are inevitable, and we hope you’ll understand.',
    '까지 최대한 되찾아 보고 있지만, 빠진 부분이 있더라도 너그럽게 봐 주세요.',
    'までできる限りさかのぼって集めています。抜けている部分があるかもしれませんが、ご容赦ください。')}
  </p>
  <p>{t(
   '数字只是她们的一小部分。请不要曲解或滥用这里的数据，也不要借此攻击、贬低或骚扰任何人。愿 RESCENE 的每一位成员，都能长久、自在地走下去。',
   'Numbers are only a small part of who they are. Please don’t misrepresent or misuse the data, or use it to attack, belittle or harass anyone. We wish every member of RESCENE a long and fulfilling career.',
   '숫자는 멤버들의 아주 작은 일부일 뿐입니다. 데이터를 왜곡하거나 악용하지 말고, 이를 빌미로 누구도 공격하거나 비하하거나 괴롭히지 말아 주세요. 리센느 모든 멤버가 오래도록 즐겁게 활동하길 응원합니다.',
   '数字は彼女たちのほんの一部にすぎません。データの歪曲や悪用はお控えください。誰かを攻撃したり、傷つけたり、嫌がらせをしたりするために使わないでください。RESCENEの一人ひとりが、これからも長く自分らしく活動できることを願っています。'
  )}</p>
  <p className="archiveInfo">{t(
   '本站由粉丝独立运营，不以营利为目的。数据均来自公开信息。',
   'Fans run this independent site on a noncommercial basis. All data comes from publicly available sources.',
   '팬들이 독립적으로 운영하는 비영리 사이트입니다. 모든 데이터는 공개된 자료를 바탕으로 정리했습니다.',
   '当サイトはファンが非営利で自主運営しています。すべてのデータは公開情報をもとにまとめています。'
  )}</p>
  </div>
 </details>
}
