import type {Point} from '@/lib/pulse/model'
import {isReel} from '@/lib/pulse/groups'
import type {dictionary} from './locale'

type Translate=ReturnType<typeof dictionary>['t']

// Use the original title and permalink. A performance labelled “Live” can
// be a regular upload. Tags do not affect the channel, grouping or comparison.
export function contentTag(p:Point,t:Translate) {
 const post=p.item
 if(!post)return ''
 const title=post.title
 if(post.kind==='instagram'){
  if(isReel(p))return 'Reels'
  return /官方图帖$/.test(title)?t('成员图帖','Member photos','멤버 사진','メンバー写真'):t('图帖','Photo post','사진 게시물','写真投稿')
 }
 if(post.kind==='live'){
  if(p.id==='yt:19-5vVUSgOQ')return t('千日纪念','1,000 days','데뷔 1,000일','デビュー1,000日')
  if(['yt:lnoilhv6kTE','yt:WS-DBtdcHHA'].includes(p.id))return t('成员直播','Member stream','멤버 라이브','メンバー配信')
  return ''
 }
 if(/showcase\s+behind/i.test(title))return t('发布会花絮','Showcase behind the scenes','쇼케이스 비하인드','ショーケースの舞台裏')
 if(/음악방송\s*(behind|비하인드)/i.test(title))return t('打歌花絮','Music show backstage','음악방송 비하인드','音楽番組の舞台裏')
 if(/\balbum live\b/i.test(title))return t('专辑演出','Album performance','앨범 라이브','アルバムライブ')
 if(/\bdance practice\b|안무 연습/i.test(title))return t('舞蹈练习','Dance practice','안무 연습','ダンス練習')
 if(/\bchallenge\b|챌린지|#[\w가-힣]+challenge\b/i.test(title))return t('挑战','Challenge','챌린지','チャレンジ')
 if(/\bbehind\b|비하인드/i.test(title))return t('幕后花絮','Behind the scenes','비하인드','舞台裏')
 if(/\b(vlog)\b|브이로그/i.test(title))return 'Vlog'
 if(/\b(MV|music video)\b/i.test(title)&&!/teaser|티저/i.test(title))return 'MV'
 return ''
}

// Content themes describe the material, not a member's motives. Only assign
// commercial or promotional labels when the published title explicitly says so.
export function topics(p:Point) {
 const title=p.item?.title??''
 const labels:('music'|'daily'|'promo'|'commercial'|'fans')[]=[]
 if(/\balbum live\b|\bdance practice\b|안무 연습|음악방송|\b(?:mv|music video|performance|stage|showcase)\b|쇼케이스|라이브 클립/i.test(title)) labels.push('music')
 if(/\b(?:vlog|behind|challenge)\b|브이로그|비하인드|챌린지|일상/i.test(title))labels.push('daily')
 if(/\b(?:showcase|teaser|highlight medley|trailer|coming soon)\b|티저|쇼케이스|발매 안내/i.test(title))labels.push('promo')
 if(/(?:^|\s)#(?:광고|협찬|ad|sponsored)(?:\s|$)|유료 광고|paid partnership/i.test(title))labels.push('commercial')
 if(['yt:19-5vVUSgOQ','yt:lnoilhv6kTE','yt:WS-DBtdcHHA'].includes(p.id)||/팬미팅|팬사인회|\bfan ?(?:meeting|sign)\b/i.test(title))labels.push('fans')
 return labels
}
export function topicLabels(p:Point,t:Translate) {
 const names={music:t('音乐与舞台','Music & stage','음악·무대','音楽・ステージ'),daily:t('日常与娱乐','Life & variety','일상·예능','日常・バラエティ'),promo:t('团体宣传','Group promotion','그룹 홍보','グループ広報'),commercial:t('商业合作','Brand collaboration','브랜드 협업','企業コラボ'),fans:t('粉丝互动','Fan interaction','팬 소통','ファン交流')}
 return topics(p).map(topic=>names[topic])
}
