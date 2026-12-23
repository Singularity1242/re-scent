'use client'
import {Moon,Sun} from 'lucide-react'
import {useEffect,useState} from 'react'
import {useLocale} from './locale'
const key='rescene:theme'
function apply(dark:boolean){
 document.documentElement.dataset.theme=dark?'dark':'light'
 document.querySelectorAll('meta[name="theme-color"]').forEach(n=>n.setAttribute('content',dark?'#111114':'#f4f5f8'))
}
let fadeTimer:number|undefined
function switchTheme(dark:boolean,set:(value:boolean)=>void){
 const root=document.documentElement
 const update=()=>{apply(dark);set(dark)}
 if(!root.dataset.theme||root.dataset.theme===(dark?'dark':'light')||document.hidden){
  update()
  return
 }
 if(document.startViewTransition){
  // Keep the old page opaque while the new one fades in, including the chart.
  const fade=document.startViewTransition(update)
  void fade.ready.catch(()=>{}) // A second switch can supersede the first.
  return
 }
 root.classList.add('theme-fade')
 window.clearTimeout(fadeTimer)
 update()
 fadeTimer=window.setTimeout(()=>root.classList.remove('theme-fade'),540)
}
export function ThemeButton(){
 const {t}=useLocale()
 const [dark,set]=useState(false)
 useEffect(()=>{
  const media=matchMedia('(prefers-color-scheme: dark)')
  const sync=()=>{
   let choice:string|null=null
   try{choice=localStorage.getItem(key)}catch{}
   const next=choice==='dark'||(choice!=='light'&&media.matches)
   switchTheme(next,set)
  }
  sync()
  media.addEventListener('change',sync)
  window.addEventListener('storage',sync)
  return ()=>{media.removeEventListener('change',sync);window.removeEventListener('storage',sync)}
 },[])
 const label=dark?t('切换到白天模式','Switch to light mode','라이트 모드로 전환','ライトモードに切り替え'):t('切换到黑夜模式','Switch to dark mode','다크 모드로 전환','ダークモードに切り替え')
 const Icon=dark?Sun:Moon
 return <button type="button" className="themeSwitch" title={label} aria-label={label} onClick={()=>{
  try{localStorage.setItem(key,dark?'light':'dark')}catch{}
  switchTheme(!dark,set)
 }}><Icon size={18} aria-hidden="true"/></button>
}
