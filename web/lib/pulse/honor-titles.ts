import archive from './honors.json'

// Only the dated display entries go to the client. Evidence stays here.
export type HonorEntry={
 date:string
 category:'award'|'song'|'appointment'
 name:string[]
 title:string[]
 model:string
 fact?:{quote:string,note:string[]}
}
export type HonorTitles={year:string,entries:HonorEntry[]}[]

const awardModels:Record<string,string>={
 AAA:'aaa',MMA:'mma',MAMA:'mama',KGMA:'kgma',TMA:'tma',SPOTV:'ska',
 'NEWSIS K-Expo':'kexpo','Asia Model Awards':'ama'
}
const shows:Record<string,Pick<HonorEntry,'name'|'model'>>={
 'Inkigayo':{model:'inki',name:['人气歌谣','Inkigayo','인기가요','人気歌謡']},
 'Show! Music Core':{model:'core',name:['Show! 音乐中心','Show! Music Core','쇼! 음악중심','ショー！音楽中心']},
 'The Show':{model:'show',name:['The Show','The Show','더쇼','The Show']},
 'Show Champion':{model:'champ',name:['Show Champion','Show Champion','쇼챔피언','Show Champion']}
}

const appointments=[
 {sortDate:'2026-08-29',model:'scroll',name:['水原市','Suwon City','수원시','水原市'],
  title:['宣传御史（华城文化节）','Hwaseong Festival · Honorary Royal Inspector','홍보어사 (수원화성문화제)','広報御史（水原華城文化祭）'],
  url:'https://www.suwon.go.kr/web/board/BD_board.view.do?bbsCd=1057&seq=20260907112808289'},
 {sortDate:'2026-07-02',name:['高阳特例市','Goyang City','고양특례시','高陽特例市'],
  url:'https://www.goyang.go.kr/news/user/bbs/BD_selectBbs.do?q_bbsCode=1090&q_bbscttSn=20260703150417624&q_estnColumn1=All'},
 {sortDate:'2026-06-26',model:'scroll',name:['庆州市','Gyeongju City','경주시','慶州市'],
  title:['旅游宣传大使','Tourism Ambassador','관광 홍보대사','観光広報大使'],
  url:'https://www.gyeongju.go.kr/mayor/page.do?mnu_uid=1413&pageNo=1&pageOrder=0&pagePrvNxt=1&pageRef=0&parm_bod_uid=323335&parm_mnu_uid=1334&srchBgpUid=-1&srchColumn=&srchEDate=&srchEnable=1&srchKeyword=&srchSDate=&srchVoteType=-1&step=258'},
 {sortDate:'2026-06-24',name:['水原市','Suwon City','수원시','水原市'],
  url:'https://www.suwon.go.kr/web/board/BD_board.view.do?bbsCd=1043&seq=20260624100424916'},
 {sortDate:'2026-05-22',name:['巨济市','Geoje City','거제시','巨済市'],
  // https://sports.khan.co.kr/article/202607030837003
  fact:{quote:'거제 야호!',note:['巨济，呀吼！从队长元伊的家乡喊出圈的一句','“Geoje, yahoo!” The shout from leader Wonyi’s hometown that went viral','리더 원이의 고향에서 터진 그 한마디','コジェ、ヤッホー！リーダーの故郷から広まったひと言']},
  url:'https://www.geoje.go.kr/board/view.geoje?boardId=BBS_0000028&contentsSid=13478&dataSid=306413707&menuCd=DOM_000008902003004000&paging=ok'},
 {sortDate:'2025-02-11',name:['韩国青少年联盟','Korea Youth Association','한국청소년연맹','韓国青少年連盟'],
  url:'https://koya.or.kr/community/notice/10060'}
]
const ambassador=['宣传大使','Promotional Ambassador','홍보대사','広報大使']
const records:HonorEntry[]=[
 ...archive.awards.map((a):HonorEntry=>({
  date:a.sortDate,category:'award',name:[a.name],title:a.title,model:awardModels[a.name]
 })),
 ...archive.music.map((a):HonorEntry=>({
  date:a.sortDate,category:'song',title:[a.name],...shows[a.show]
 })),
 ...appointments.map((a):HonorEntry=>({
  date:a.sortDate,category:'appointment',name:a.name,title:a.title??ambassador,model:a.model??'diploma',...(a.fact?{fact:a.fact}:{})
 }))
]
// Stable sorting retains source order for multiple awards on the same day.
records.sort((a,b)=>b.date.localeCompare(a.date))
export const honorTitles:HonorTitles=[]
for(const entry of records){
 const year=entry.date.slice(0,4)
 if(honorTitles.at(-1)?.year!==year)honorTitles.push({year,entries:[]})
 honorTitles.at(-1)!.entries.push(entry)
}
