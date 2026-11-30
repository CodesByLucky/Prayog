import {useEffect,useRef} from 'react';

// Wispr Flow (desktop) pastes a whole phrase into the focused field and never tells the page it finished.
// A multi-character jump followed by a short pause is treated as a finished dictation and sent.
// Ordinary typing (one character at a time) never triggers auto-send.
export function useDictationAutoSend(enabled:boolean,send:(text:string)=>void,delay=1300){
  const previous=useRef('');
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const dictating=useRef(false);
  const sendRef=useRef(send);sendRef.current=send;
  function clear(){if(timer.current)clearTimeout(timer.current);timer.current=null;}
  useEffect(()=>clear,[]);
  function track(next:string){
    const jump=next.length-previous.current.length;
    const fromEmpty=!previous.current;
    previous.current=next;
    if(!enabled){clear();return;}
    // Short replies such as "haan" or "ok" arrive as one paste into an empty field.
    if(jump>=4||(fromEmpty&&jump>=2))dictating.current=true;
    else if(jump===1||jump<0)dictating.current=false;
    clear();
    if(dictating.current&&next.trim())timer.current=setTimeout(()=>{dictating.current=false;previous.current='';sendRef.current(next);},delay);
  }
  function reset(){clear();dictating.current=false;previous.current='';}
  return {track,reset};
}
