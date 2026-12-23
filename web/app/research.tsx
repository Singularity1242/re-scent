'use client'
import {Database,ArrowUpDown,ChartNoAxesColumn} from 'lucide-react'
import {useLocale} from './locale'
import './research.css'

export default function BrandInfo(){
 const {t}=useLocale()
 return <div className="about brandInfo">
  <div><Database/><section>
   <h3>{t('数据来源','Source','자료 출처','データの出典')}</h3>
   <p>{t(
    '名次和品牌指数来自韩国企业评判研究所的月榜。上方柱状图展示 RESCENE 的团体指数，下方列出成员在个人榜中的表现。',
    'Ranks and scores come from the Korea Corporate Reputation Research Institute’s monthly reports. The chart tracks RESCENE’s group score. The table shows each member’s individual results.',
    '한국기업평판연구소가 매달 발표하는 순위와 브랜드평판지수를 사용합니다. 위 그래프는 리센느의 그룹 지수를, 아래 표는 멤버별 개인 순위와 지수를 보여 줍니다.',
    '韓国企業評判研究所が毎月発表する順位とブランド指数を掲載しています。上のグラフはRESCENEのグループ指数、下の表は各メンバーの個人ランキングでの成績です。'
   )}</p>
  </section></div>
  <div><ArrowUpDown/><section>
   <h3>{t('名次变化','Rank changes','순위 변동','順位の変化')}</h3>
   <p>{t(
    '只与同一榜单的上月名次比较。例如从第 5 名升到第 3 名，显示上升 2 位。名次不变时显示持平。',
    'Ranks are compared with the previous month on the same chart. Moving from 5th to 3rd is a rise of two places. An unchanged rank is marked “Same”.',
    '같은 부문의 전월 순위와 비교합니다. 예를 들어 5위에서 3위가 되면 2계단 상승으로, 순위가 같으면 유지로 표시합니다.',
    '同じランキングの前月の順位と比較します。たとえば5位から3位なら2つ上昇、順位が同じなら変動なしと表示します。'
   )}</p>
  </section></div>
  <div><ChartNoAxesColumn/><section>
   <h3>{t('指数环比','Monthly index change','지수 증감률','指数の前月比')}</h3>
   <p>{t(
    '（本月指数 ÷ 上月指数 − 1）× 100%。名次反映相对位置，所以即使排名不变，指数也可能上涨或下降。',
    '(Current index ÷ previous index − 1) × 100%. Rank reflects relative position, so the index can rise or fall even when the rank stays the same.',
    '(이번 달 지수 ÷ 전월 지수 − 1) × 100%. 순위는 상대적인 위치를 나타내므로 순위가 같아도 지수는 오르거나 내릴 수 있습니다.',
    '（今月の指数 ÷ 前月の指数 − 1）× 100%。順位は相対的な位置を示すため、順位が同じでも指数は増減します。'
   )}</p>
  </section></div>
  <p className="coverageNote">{t(
   '团体榜和个人榜的统计区间可能不同，具体日期以各榜原表为准。',
   'The group and individual rankings may cover different periods. Check the original tables for dates.',
   '그룹과 개인 순위의 집계 기간은 다를 수 있습니다. 정확한 날짜는 각 부문의 원표를 참고해 주세요.',
   'グループと個人で集計期間が異なる場合があります。詳しい日付は各ランキングの原表をご確認ください。'
  )}</p>
 </div>
}
