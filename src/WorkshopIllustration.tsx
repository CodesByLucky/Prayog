import {useEffect,useId,useState} from 'react';
import {ArrowUpRight,Power} from 'lucide-react';

type Point=[number,number,number];
const project=([x,z,h]:Point):[number,number]=>[322+(x-z)*.88,222+(x+z)*.46-h];
function path(points:Point[],closed=true){
 return points.map((point,i)=>`${i?'L':'M'}${project(point).join(',')}`).join(' ')+(closed?' Z':'');
}

function Block({x,z,width,depth,height,colours}:{x:number;z:number;width:number;depth:number;height:number;colours:[string,string,string]}){
 const a=x-width/2,b=x+width/2,c=z-depth/2,d=z+depth/2;
 return <g strokeLinejoin="round" strokeWidth=".7" stroke="#13272266">
  <path d={path([[a,d,0],[b,d,0],[b,d,height],[a,d,height]])} fill={colours[1]}/>
  <path d={path([[b,c,0],[b,d,0],[b,d,height],[b,c,height]])} fill={colours[2]}/>
  <path d={path([[a,c,height],[b,c,height],[b,d,height],[a,d,height]])} fill={colours[0]}/>
 </g>;
}
function Post({at,colour='#fff4cd'}:{at:Point;colour?:string}){
 const [x,y]=project(at);
 return <g><path d={`M${x-5} ${y}v4a5 2.5 0 0 0 10 0v-4`} fill="#715e4d"/><ellipse cx={x} cy={y} rx="5" ry="2.6" fill={colour}/><path d={`M${x-2} ${y}h4`} stroke="#826b49" strokeWidth="1"/></g>;
}
function Cable({start,end,bend,colour,live}:{start:Point;end:Point;bend:number;colour:string;live:boolean}){
 const [x,y]=project(start),[a,b]=project(end);
 const d=`M${x} ${y} C${x+bend} ${y-47},${a-bend} ${b-47},${a} ${b}`;
 return <g fill="none" strokeLinecap="round">
  <path d={d} stroke="#061f19" strokeOpacity=".55" strokeWidth="10" transform="translate(1 5)"/>
  <path d={d} stroke={colour} strokeWidth="7"/>
  <path d={d} stroke="#fff" strokeOpacity=".25" strokeWidth="1.5" transform="translate(0 -1.8)"/>
  {live&&<path className="showpiece-signal" d={d} stroke="#fff8dd" strokeWidth="2" strokeDasharray="1 25"/>}
 </g>;
}

export default function WorkshopIllustration({onOpenLab,onToggle}:{onOpenLab:()=>void;onToggle?:(on:boolean)=>void}){
 const [on,setOn]=useState(true);
 useEffect(()=>{onToggle?.(on);},[on,onToggle]);
 const id=useId();
 const batteryPositive:Point=[-115,37,43],batteryNegative:Point=[-83,19,43];
 const switchIn:Point=[-22,-81,23],switchOut:Point=[49,-81,23];
 const lampIn:Point=[77,57,22],lampOut:Point=[151,57,22];
 const [lx,ly]=project([112,58,55]);
 const [lsx,lsy]=project([112,58,22]);
 const [sx,sy]=project(switchIn);
 const [ex,ey]=project(switchOut);
 return <figure className="landing-illustration showpiece">
  <svg viewBox="0 0 640 427" role="img" aria-label={'Isometric scene showing a battery, switch and lamp. The lamp is '+(on?'on.':'off.')}>
   <defs>
    <linearGradient id={id+'board'} x2=".75" y2="1"><stop stopColor="#477467"/><stop offset="1" stopColor="#244a42"/></linearGradient>
    <radialGradient id={id+'wash'}><stop stopColor="#31594e"/><stop offset="1" stopColor="#142c2a"/></radialGradient>
    <radialGradient id={id+'glass'} cx=".37" cy=".25"><stop stopColor={on?'#fff9c7':'#e5f1ba'}/><stop offset=".5" stopColor={on?'#ffcf65':'#8ab4a9'}/><stop offset="1" stopColor={on?'#c26936':'#315e57'}/></radialGradient>
    <radialGradient id={id+'halo'}><stop stopColor="#ffd075" stopOpacity=".6"/><stop offset="1" stopColor="#ffd075" stopOpacity="0"/></radialGradient>
    <pattern id={id+'dot'} width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#d6e9c2" opacity=".16"/></pattern>
   </defs>
   <rect width="640" height="427" fill={`url(#${id}wash)`}/>
   <rect x="16" y="16" width="608" height="395" fill={`url(#${id}dot)`}/>
   <path d={path([[-178,-125,-30],[178,-125,-30],[178,125,-30],[-178,125,-30]])} fill="#10201d" opacity=".4" transform="translate(0 14)" filter="blur(12px)"/>
   <path d={path([[-178,125,-15],[178,125,-15],[178,125,0],[-178,125,0]])} fill="#183b37" stroke="#648771" strokeWidth="1"/>
   <path d={path([[178,-125,-15],[178,125,-15],[178,125,0],[178,-125,0]])} fill="#24433a" stroke="#648771" strokeWidth="1"/>
   <path d={path([[-178,-125,0],[178,-125,0],[178,125,0],[-178,125,0]])} fill={`url(#${id}board)`} stroke="#8fb499" strokeWidth="1.3"/>
   {Array.from({length:12},(_,i)=><path key={'z'+i} d={path([[-169,-110+i*20,.1],[168,-110+i*20,.1]],false)} stroke="#b0ccad" opacity=".16"/>)}
   {Array.from({length:17},(_,i)=><path key={'x'+i} d={path([[-160+i*20,-116,.1],[-160+i*20,116,.1]],false)} stroke="#b0ccad" opacity=".16"/>)}
   {[[-160,-107],[-160,107],[160,-107],[160,107]].map(([x,z])=>{const [cx,cy]=project([x,z,1]);return <g key={x+','+z}><ellipse cx={cx} cy={cy} rx="7" ry="3.9" fill="#92ad97" stroke="#1b3830"/><path d={`M${cx-3} ${cy}l6 0`} stroke="#305147" strokeWidth="1.4"/></g>;})}
   <Block x={15} z={-81} width={96} depth={48} height={20} colours={['#f2f0dd','#b9b4a2','#dedac9']}/>
   <Block x={-111} z={41} width={100} depth={67} height={40} colours={['#eff1d8','#94987c','#c0c4a4']}/>
   <Block x={-112} z={42} width={80} depth={46} height={43} colours={['#d7e99f','#adb975','#c9d488']}/>
   <Block x={113} z={57} width={96} depth={77} height={19} colours={['#40564c','#2a403a','#192e2b']}/>
   <ellipse cx={lsx} cy={lsy+2} rx="26" ry="12" fill="#27382a" stroke="#b1b99b" strokeWidth="2"/>
   <ellipse cx={lsx} cy={lsy-7} rx="22" ry="10" fill="#424c3c" stroke="#baa985" strokeWidth="1.5"/>
   <path d={`M${lsx-17} ${lsy-7}v-17h34v17`} fill="#8b7863" stroke="#cdb896"/>
   <circle className="showpiece-halo" cx={lx} cy={ly-7} r="78" fill={`url(#${id}halo)`} opacity={on?1:0}/>
   <path d={`M${lx-14} ${ly+28}C${lx-21} ${ly+16} ${lx-29} ${ly+10} ${lx-29} ${ly-7} C${lx-29} ${ly-43} ${lx+28} ${ly-44} ${lx+30} ${ly-7} C${lx+30} ${ly+10} ${lx+19} ${ly+17} ${lx+15} ${ly+28}Z`} fill={`url(#${id}glass)`} stroke={on?'#ffe5a2':'#accdbc'} strokeWidth="1.8"/>
   <path d={`M${lx-8} ${ly+23}v-17l7-12 7 12v17`} fill="none" stroke={on?'#fff5b2':'#d6e4c3'} strokeWidth="2"/>
   <path d={`M${lx-21} ${ly-12}q3-13 13-17`} fill="none" stroke="#fff8d6" strokeWidth="3" strokeLinecap="round" opacity=".65"/>
   <Cable start={batteryPositive} end={switchIn} bend={46} colour="#f98961" live={on}/>
   <Cable start={switchOut} end={lampIn} bend={78} colour="#d2e997" live={on}/>
   <Cable start={lampOut} end={batteryNegative} bend={45} colour="#7ebce0" live={on}/>
   <path d={`M${sx} ${sy}L${on?ex:ex-9} ${on?ey:ey-28}`} stroke="#333d2d" strokeWidth="9" strokeLinecap="round"/>
   <path d={`M${sx} ${sy-2}L${on?ex:ex-9} ${on?ey-2:ey-30}`} stroke="#d5bf87" strokeWidth="5" strokeLinecap="round"/>
   {[batteryPositive,batteryNegative,switchIn,switchOut,lampIn,lampOut].map((point,i)=><Post key={i} at={point}/>)}
  </svg>
  <figcaption>
   <span><strong>Lamp circuit</strong><span className="showpiece-state"><i className={on?'lamp-on-dot':''}/>{on?'Closed circuit':'Open circuit'}</span></span>
   <button type="button" className="showpiece-power" aria-pressed={on} onClick={()=>setOn(value=>!value)}><Power size={16}/>{on?'Open switch':'Close switch'}</button>
   <button type="button" className="showpiece-link" aria-label="Open 3D circuit lab" onClick={onOpenLab}>3D lab <ArrowUpRight size={18}/></button>
  </figcaption>
 </figure>;
}

