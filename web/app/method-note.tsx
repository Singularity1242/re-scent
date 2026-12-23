'use client'
import type {Kind} from '@/lib/pulse/model'
import {useLocale} from './locale'

export default function MethodNote({kind}:{kind:Kind}){
 const {t}=useLocale()
 const search=kind==='google'||kind==='naver'
 const event=kind==='live'||kind==='video'
 const note=search?t(
  '每个平台都以当月峰值为基准，指数适合看同一平台的月内走势，不能直接跨月或跨平台比较。',
  'Each platform uses its own monthly peak. Compare trends within one platform and month. Scores cannot be compared directly across months or platforms.',
  '플랫폼마다 해당 월의 최고치를 기준으로 합니다. 같은 플랫폼의 월내 추이를 비교하되, 다른 달이나 플랫폼의 지수와 직접 비교할 수는 없습니다.',
  '各サービスの月ごとのピークを基準とします。同じサービスの月内の推移を見るための指数で、異なる月やサービスの間では直接比較できません。'
 ):event?t(
  '按发布或实际开播的月份统计。例如月末最后一天 23:00 开播，次月 1 日 02:00 采样，仍计入开播当月。',
  'We count releases by publication or actual start date. A stream or premiere starting at 23:00 on the last day of a month still counts toward that month when sampled at 02:00 the next day.',
  '게시일 또는 실제 시작일을 기준으로 집계합니다. 월말 23시에 시작해 다음 달 1일 02시에 측정해도 시작한 달에 포함됩니다.',
  '公開日または実際の開始日で集計します。月末の23時に始まり、翌月1日の2時に計測した場合も、開始した月に含めます。'
 ):t(
  '按发布月份统计。例如月末最后一天 23:00 发布，次月 1 日 02:00 采样，仍计入发布当月。',
  'Posts count toward the month of publication. A post published at 23:00 on the last day of a month stays in that month even when sampled at 02:00 the next day.',
  '게시한 달을 기준으로 집계합니다. 월말 23시에 게시해 다음 달 1일 02시에 측정해도 게시한 달에 포함됩니다.',
  '投稿した月に集計します。月末の23時に投稿し、翌月1日の2時に計測した場合も、投稿した月に含めます。'
 )
 return <p className="coverageNote">{note}</p>
}
