import {useEffect,useRef,useState} from 'react';

const reducedMotion=()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Adds `is-in` to every `[data-reveal]` descendant the first time it scrolls into view. */
export function useReveal<T extends HTMLElement>(){
 const ref=useRef<T>(null);
 useEffect(()=>{
  const root=ref.current;
  if(!root)return;
  const items=[...root.querySelectorAll<HTMLElement>('[data-reveal]')];
  if(!('IntersectionObserver' in window)||reducedMotion()){items.forEach(item=>item.classList.add('is-in'));return;}
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add('is-in');observer.unobserve(entry.target);}
  },{threshold:.14,rootMargin:'0px 0px -5% 0px'});
  items.forEach(item=>observer.observe(item));
  return ()=>observer.disconnect();
 },[]);
 return ref;
}

export function CountUp({to,duration=1300}:{to:number;duration?:number}){
 const [value,setValue]=useState(()=>reducedMotion()?to:0);
 useEffect(()=>{
  if(reducedMotion()){setValue(to);return;}
  let frame=0;
  const started=performance.now();
  const tick=(now:number)=>{
   const progress=Math.min(1,(now-started)/duration);
   setValue(Math.round(to*(1-Math.pow(1-progress,4))));
   if(progress<1)frame=requestAnimationFrame(tick);
  };
  frame=requestAnimationFrame(tick);
  return ()=>cancelAnimationFrame(frame);
 },[to,duration]);
 return <>{value}</>;
}

/** True once the page has scrolled past `offset` pixels. */
export function useScrolled(offset=12){
 const [scrolled,setScrolled]=useState(false);
 useEffect(()=>{
  const update=()=>setScrolled(window.scrollY>offset);
  update();
  window.addEventListener('scroll',update,{passive:true});
  return ()=>window.removeEventListener('scroll',update);
 },[offset]);
 return scrolled;
}
