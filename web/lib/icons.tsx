import {createElement,type SVGProps} from 'react'
import {LuArrowDown,LuArrowUp,LuArrowUpDown,LuCalendarDays,LuChartNoAxesColumn,LuChartNoAxesCombined,LuChevronDown,LuChevronRight,LuClock3,LuDatabase,LuDownload,LuEarth,LuHeart,LuHourglass,LuImage,LuLandmark,LuLayers3,LuLink2,LuMinus,LuMoon,LuMusic2,LuRadio,LuSun,LuTrophy,LuX} from 'react-icons/lu'
// The design uses Lucide icons at 24px by default.
type Props=Omit<SVGProps<SVGSVGElement>,'ref'>&{size?:number|string}
const icon=(glyph:unknown)=>function Icon({size=24,...rest}:Props){
 return createElement(glyph as never,{size,...rest} as never)
}
export const ChevronDown=icon(LuChevronDown),ChevronRight=icon(LuChevronRight),CalendarDays=icon(LuCalendarDays),
 Trophy=icon(LuTrophy),Music2=icon(LuMusic2),Landmark=icon(LuLandmark),Moon=icon(LuMoon),Sun=icon(LuSun),
 Radio=icon(LuRadio),Clock3=icon(LuClock3),ArrowDown=icon(LuArrowDown),ArrowUp=icon(LuArrowUp),Minus=icon(LuMinus),
 Download=icon(LuDownload),Image=icon(LuImage),Link2=icon(LuLink2),Database=icon(LuDatabase),X=icon(LuX),Heart=icon(LuHeart),
 Hourglass=icon(LuHourglass),ArrowUpDown=icon(LuArrowUpDown)
export const Globe2=icon(LuEarth),Layers3=icon(LuLayers3),ChartNoAxesCombined=icon(LuChartNoAxesCombined),ChartNoAxesColumn=icon(LuChartNoAxesColumn)
