import {useEffect,useId,useState} from 'react';
import {ArrowLeft,ArrowRight} from 'lucide-react';
import {lessonVisuals,type LessonVisualSpec} from './lessonVisualsData';
import {normaliseSpoken,type VoiceCommand} from './learning';
import './lesson-visuals.css';

const INK='#273c3a', MUTED='#70817b', TEAL='#287569', AMBER='#b27337', RED='#b95742', PAPER='#faf9f3';
const line=(x1:number,y1:number,x2:number,y2:number,color=INK,dash=false)=><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="3" strokeDasharray={dash?'7 6':undefined} strokeLinecap="round"/>;
const label=(x:number,y:number,text:string,color=INK,size=15,anchor:'start'|'middle'|'end'='middle')=><text x={x} y={y} fill={color} fontSize={size} textAnchor={anchor} fontFamily="inherit">{text}</text>;
const box=(x:number,y:number,w:number,h:number,title:string,sub?:string,color=TEAL)=><g><rect x={x} y={y} width={w} height={h} rx="9" fill={PAPER} stroke={color} strokeWidth="2"/>{label(x+w/2,y+h/2+(sub?-3:5),title,color,16)}{sub&&label(x+w/2,y+h/2+19,sub,MUTED,13)}</g>;
const node=(x:number,y:number,color=TEAL)=><circle cx={x} cy={y} r="4" fill={color}/>;
const resistor=(x:number,y:number,w=86,vertical=false)=><g transform={`translate(${x} ${y}) ${vertical?'rotate(90)':''}`}><line x1="0" y1="0" x2={w} y2="0" stroke={INK} strokeWidth="3"/><rect x="12" y="-12" width={w-24} height="24" fill={PAPER} stroke={INK} strokeWidth="2"/></g>;
const lamp=(x:number,y:number,on=false)=><g><circle cx={x} cy={y} r="23" fill={on?'#f1dba5':PAPER} stroke={on?AMBER:INK} strokeWidth="2"/>{line(x-14,y-14,x+14,y+14,on?AMBER:INK)}{line(x-14,y+14,x+14,y-14,on?AMBER:INK)}</g>;
const coils=(x:number,y:number,count=5)=><path d={`M ${x} ${y} ${Array.from({length:count},()=>`q 24 10 0 20`).join(' ')}`} fill="none" stroke={TEAL} strokeWidth="3"/>;
const arrow=(x1:number,y:number,x2:number,color=TEAL)=><g>{line(x1,y,x2,y,color)}<path d={`M ${x2-8} ${y-5} L ${x2} ${y} L ${x2-8} ${y+5}`} fill="none" stroke={color} strokeWidth="2"/></g>;
function wave(x:number,y:number,w:number,h:number,phase=0,rectified=false,smooth=false){
  return Array.from({length:101},(_,i)=>{const a=(i/100)*Math.PI*4+phase;const value=smooth?0.7+0.25*Math.abs(Math.sin(a)):rectified?Math.abs(Math.sin(a)):Math.sin(a);return `${i?'L':'M'}${x+i*w/100},${y-value*h}`;}).join(' ');
}

function Diagram({spec,a,b,mode,phase}:{spec:LessonVisualSpec;a:boolean;b:boolean;mode:number;phase:number}){
 const v=spec.variant;
 switch(spec.kind){
 case 'isolation': return <g>
   {label(110,50,'MOTOR SUPPLY',MUTED,13)}{label(110,185,'CONTROL SUPPLY',MUTED,13)}
   {box(35,65,150,58,'Main source')}{box(35,200,150,58,'Control source')}
   {line(185,94,253,94,a?RED:MUTED)}{node(253,94)}{line(253,94,300,a?94:68,a?RED:MUTED)}{node(300,94)}{line(300,94,420,94,a?RED:MUTED)}
   {line(185,229,253,229,b?AMBER:MUTED)}{node(253,229)}{line(253,229,300,b?229:203,b?AMBER:MUTED)}{node(300,229)}{line(300,229,420,229,b?AMBER:MUTED)}
   <rect x="420" y="52" width="245" height="220" rx="12" fill="#e9eee8" stroke={MUTED} strokeWidth="1.5"/>
   {box(448,72,188,56,'Power section',a?'Connected in this view':'Shown disconnected',a?RED:TEAL)}
   {box(448,200,188,56,'Control section',b?'Connected in this view':'Shown disconnected',b?AMBER:TEAL)}
   {label(542,167,'Same enclosure',MUTED,14)}{label(275,128,'Main switch',MUTED,13)}{label(275,264,'Control switch',MUTED,13)}
 </g>;
 case 'termination': return <g>
   <path d="M35 122H285V182H35" fill="#355852"/><path d="M265 137H440V169H265" fill="#c79556"/>
   {[0,1,2,3].map(i=><line key={i} x1="265" y1={141+i*7} x2="435" y2={141+i*7} stroke="#ead0a1" strokeWidth="2"/>)}
   <path d="M380 114H530L570 130H632V175H570L530 192H380Z" fill="#d5dcd7" stroke={MUTED} strokeWidth="2"/>
   <ellipse cx="603" cy="152" rx="18" ry="12" fill={PAPER} stroke={MUTED} strokeWidth="2"/>
   <path d="M414 116V190M445 116V190M476 116V190" stroke="#a5b7ae" strokeWidth="6"/>
   {label(155,217,'Insulation')}{label(450,228,'Crimp barrel')}{label(603,217,'Lug palm')}
   {(a||v===1)&&<g><path d="M283 141Q319 87 366 108M282 148Q327 111 362 92" stroke={RED} strokeWidth="3" fill="none"/>{line(336,98,336,55,RED)}{label(336,40,'Escaped strands',RED)}{line(329,177,329,250,RED)}{label(329,275,'Excess exposed conductor',RED)}</g>}
   {!a&&v===0&&<g>{line(300,134,300,75,TEAL)}{label(300,54,'Inspect the conductor entry',TEAL)}</g>}
 </g>;
 case 'cable': return <g>
   {label(75,65,'Route A',TEAL,16,'start')}{line(75,95,640,95,TEAL)}{label(365,79,'Short, separated route',MUTED)}
   {label(75,165,'Route B',AMBER,16,'start')}
   <path d="M75 190H220V240H500V190H640" fill="none" stroke={AMBER} strokeWidth="6"/>
   {v===0?<><rect x="280" y="175" width="160" height="80" rx="8" fill="none" stroke={MUTED} strokeDasharray="5 5"/>{label(360,156,'Grouped / enclosed',MUTED)}{line(295,209,425,209,MUTED)}{line(295,222,425,222,MUTED)}</>:<>{label(360,216,'Longer current path',AMBER)}{label(360,278,'For fixed conductor: resistance grows with length',MUTED)}</>}
 </g>;
 case 'test': return <g>
   <rect x="90" y="93" width="540" height="118" rx="35" fill="#e1e7df"/>
   {line(110,127,610,127,AMBER)}{line(110,177,610,177,TEAL)}{label(73,132,'A',AMBER)}{label(73,182,'B',TEAL)}
   {v===1?<><path d="M355 118L341 145L368 158L353 184" stroke={RED} strokeWidth="5" fill="none"/>{label(360,62,'Damaged insulation barrier',RED)}{line(360,73,360,110,RED)}{label(360,254,'Copper path may still be continuous',MUTED)}</>:<>{label(360,55,'Along a conductor: continuity',AMBER)}<path d="M115 112V77H605V112" fill="none" stroke={AMBER} strokeWidth="2"/>{label(360,258,'Between conductors: insulation',TEAL)}<path d="M325 129V177M318 129H332M318 177H332" fill="none" stroke={TEAL} strokeWidth="2"/></>}
 </g>;
 case 'resistors': return <g>
   {v<2?<><path d="M90 160V85H245M331 85H415M501 85H630V230H90V190" fill="none" stroke={INK} strokeWidth="3"/>{resistor(245,85)}{resistor(415,85)}{line(72,163,108,163)}{line(80,184,100,184)}{label(58,177,'12 V',MUTED,14)}{label(287,55,'6 Ω')}{label(457,55,'6 Ω')}{v===1?<><rect x="530" y="77" width="45" height="16" fill={PAPER}/>{line(530,85,570,58,RED)}{label(550,126,'Open',RED)}{label(360,268,'No complete current path',RED)}</>:<>{arrow(130,230,220)}{label(360,268,'12 Ω total · 1 A · 6 V per load',TEAL)}</>}</>:<><path d="M90 155V80H620V230H90V185M340 80V112M340 198V230M530 80V112M530 198V230" fill="none" stroke={INK} strokeWidth="3"/>{resistor(340,112,86,true)}{resistor(530,112,86,true)}{line(72,158,108,158)}{line(80,181,100,181)}{label(60,174,'12 V',MUTED,14)}{label(385,158,'12 Ω')}{label(575,158,'12 Ω')}{node(340,80)}{node(340,230)}{node(530,80)}{node(530,230)}{label(360,273,'12 V per branch · 1 A each · 2 A total',TEAL)}</>}
 </g>;
 case 'power': return <g>
   <path d="M135 235H555V75Z" fill="#e3ebe2" stroke={TEAL} strokeWidth="3"/>
   {label(345,266,'Real power P = 920 W')}{label(590,154,'Q',MUTED,19)}{label(346,126,'S = 1,150 VA',TEAL,18)}
   <path d="M204 235A69 69 0 0 0 200 211" fill="none" stroke={AMBER} strokeWidth="2"/>{label(226,224,'φ',AMBER,20)}
   {label(360,35,v?'Power factor = P / S = 0.8':'Sinusoidal single-phase example',MUTED)}
 </g>;
 case 'phase': return <g>
   {v===0?<>{line(360,155,175,65)}{line(360,155,545,65)}{line(360,155,360,260)}{node(360,155)}{resistor(232,93,75)}{resistor(414,93,75)}{resistor(360,177,60,true)}{label(155,55,'L1')}{label(565,55,'L2')}{label(390,266,'L3')}{label(460,190,'Phase ≈ 231 V',TEAL)}{label(360,30,'Line-to-line: 400 V',MUTED)}</>:<><path d="M360 50L170 245H550Z" fill="none" stroke={INK} strokeWidth="3"/>{resistor(315,245,90)}{label(360,30,'L1')}{label(140,257,'L2')}{label(580,257,'L3')}{label(360,159,'Each branch: 400 V',TEAL)}{node(360,50)}{node(170,245)}{node(550,245)}</>}
 </g>;
 case 'contactor': return <g>
   <path d="M135 83H300V220H135Z" fill="#e3e8e0" stroke={MUTED} strokeWidth="2"/>{coils(160,98,5)}{coils(238,98,5)}
   <rect x={a?278:305} y="100" width="27" height="100" rx="3" fill={a?TEAL:'#98a59c'}/>
   {line(a?305:332,150,450,150,MUTED,true)}{line(450,150,540,a?150:105,a?TEAL:INK)}{node(450,150)}{node(540,150)}{line(540,150,620,150,a?TEAL:INK)}
   {label(215,58,'Coil / magnetic core')}{label(490,60,'Linked contact')}{label(215,264,a?'Coil energised':'Coil not energised',a?TEAL:MUTED)}{label(520,225,a?'Contact closed':'Contact open',a?TEAL:MUTED)}
 </g>;
 case 'battery': return <g>
   {box(65,95,225,105,'12 V · 100 Ah','Matched unit A')}{box(430,95,225,105,'12 V · 100 Ah','Matched unit B')}
   {label(95,130,'−',TEAL,24)}{label(260,130,'+',AMBER,24)}{label(460,130,'−',TEAL,24)}{label(625,130,'+',AMBER,24)}
   <path d="M260 95V55H460V95" stroke={AMBER} strokeWidth="4" fill="none"/>
   <path d="M95 200V250M625 200V250" stroke={INK} strokeWidth="3"/>{label(360,265,v?'Nominal energy: 24 × 100 = 2,400 Wh':'Free terminals: 24 V · 100 Ah',TEAL,18)}
 </g>;
 case 'switching': return <g>
   {line(70,150,180,150)}{node(180,150)}{line(180,150,250,a?100:200,TEAL)}{node(250,100)}{node(250,200)}
   {line(250,100,470,100,a&&b?TEAL:MUTED)}{line(250,200,470,200,!a&&!b?TEAL:MUTED)}{node(470,100)}{node(470,200)}
   {line(470,b?100:200,540,150,TEAL)}{node(540,150)}{line(540,150,595,150)}{lamp(620,150,a===b)}{line(645,150,675,150)}
   {label(180,251,'Switch A')}{label(540,251,'Switch B')}{label(360,78,'Traveller 1',MUTED,13)}{label(360,225,'Traveller 2',MUTED,13)}{label(360,35,a===b?'Selected path is complete':'Selected paths do not meet',a===b?TEAL:AMBER)}
 </g>;
 case 'distribution': return <g>
   {box(35,117,155,66,'Supply inputs','Verify first')}{line(190,150,255,150)}{line(255,60,255,245)}
   {[['Lighting','Locations / demand'],['Sockets','Intended equipment'],['Fixed loads','Nameplates / routes']].map(([t,s],i)=><g key={t}>{line(255,62+i*90,330,62+i*90)}{box(330,35+i*90,330,58,t,v?'Protection and route to be designed':s)}{node(255,62+i*90)}</g>)}
 </g>;
 case 'earth': return <g>
   <rect x="330" y="55" width="240" height="195" rx="15" fill="#e5e9e2" stroke={INK} strokeWidth="2"/>{label(450,85,'Metal case')}{resistor(410,145,80)}
   <path d="M65 130H410M490 145H535V205H65" stroke={INK} strokeWidth="3" fill="none"/>{label(45,136,'L',INK)}{label(45,211,'N',INK)}
   <path d="M65 260H330V225" stroke={TEAL} strokeWidth="4" fill="none"/>{label(110,284,'Protective conductor',TEAL,14)}{node(330,225)}
   {v===1&&<><path d="M370 130L350 109L333 130" fill="none" stroke={RED} strokeWidth="4"/>{label(205,75,'Fault to case',RED)}{line(255,80,343,115,RED,true)}</>}
 </g>;
 case 'lamp': return <g>{box(40,110,145,75,'Supply')}{arrow(185,147,255)}{box(255,110,185,75,'Control gear','Driver / ballast')}{arrow(440,147,535)}{lamp(575,147,v===0)}{label(575,214,'Compatible lamp')}{label(360,52,v?'Same symptom after replacement':'Follow each functional stage',MUTED)}{v===1&&<path d="M262 228H435" stroke={AMBER} strokeWidth="4"/>}</g>;
 case 'meter': return <g>
   <rect x="208" y="22" width="280" height="258" rx="25" fill="#dcc46e" stroke={INK} strokeWidth="3"/>
   <rect x="236" y="43" width="224" height="64" rx="5" fill="#edf1e6"/>{label(348,84,['Voltage V','Current A','Resistance Ω'][mode],INK,22)}
   <circle cx="348" cy="164" r="44" fill="#314b43"/><line x1="348" y1="164" x2={[320,376,348][mode]} y2={[131,131,201][mode]} stroke={PAPER} strokeWidth="7" strokeLinecap="round"/>
   {label(283,145,'V')}{label(413,145,'A')}{label(348,225,'Ω')}
   {[['A',270],['COM',348],['V / Ω',426]].map(([t,x])=><g key={t}>{node(Number(x),253,t==='COM'?INK:RED)}{label(Number(x),271,String(t),INK,11)}</g>)}
   {v>1?<>{label(88,96,'Movement',MUTED)}{resistor(48,143,80,true)}{line(48,143,165,143)}{line(48,223,165,223)}{resistor(165,143,80,true)}{label(140,260,'Shunt',TEAL)}</>:<>{label(115,130,'Mode',MUTED)}{line(132,136,205,160,MUTED,true)}{label(588,238,'Input choice',MUTED)}{line(490,249,545,239,MUTED,true)}</>}
 </g>;
 case 'calibration': return <g>{box(65,65,245,120,'Reference','100 V')}{box(410,65,245,120,'Test instrument','102 V')}{line(310,125,410,125,MUTED,true)}{label(360,236,v?'102 − 100 = +2 V':'Compare under stated conditions',TEAL,22)}{label(360,275,'Uncertainty and adjustment are separate questions',MUTED,14)}</g>;
 case 'energy': return <g>
   {line(110,235,630,235,MUTED)}{line(110,235,110,45,MUTED)}{label(75,60,v?'kWh':'kW',MUTED)}{label(630,265,'Hours',MUTED)}
   {v?<><path d="M110 230L590 70" stroke={TEAL} strokeWidth="4" fill="none"/>{label(155,210,'125')}{label(595,54,'127')}{label(370,150,'+2 kWh',TEAL,22)}</>:<><path d="M110 235V100H590V235Z" fill="#dfebe0" stroke={TEAL} strokeWidth="3"/>{label(350,170,'1 kW × 2 h = 2 kWh',TEAL,22)}</>}{label(110,260,'0')}{label(590,260,'2')}
 </g>;
 case 'heater': return <g>
   <path d="M85 150V80H245M305 80H420M510 80H625V235H85V180" fill="none" stroke={INK} strokeWidth="3"/>{node(245,80)}{node(305,80)}{line(245,80,299,v?50:80,v?RED:INK)}{resistor(420,80,90)}{label(275,132,'Thermostat',v?RED:INK)}{label(465,132,'Element')}{label(360,197,v?'Open control interrupts the path':'Supplied series-path example',v?RED:MUTED)}{label(65,164,'Supply',MUTED,13)}
 </g>;
 case 'transformer': return <g>
   {v<2?<><rect x="303" y="65" width="100" height="170" rx="9" fill="#dde4db" stroke={MUTED}/>{coils(285,82,7)}<g transform="translate(705 0) scale(-1 1)">{coils(285,112,4)}</g>{label(170,108,'Primary',TEAL,18)}{label(170,140,'1,000 turns')}{label(170,174,'230 V AC')}{label(550,108,'Secondary',TEAL,18)}{label(550,140,'100 turns')}{label(550,174,'23 V ideal')}{label(355,275,v?'Different windings, shared magnetic circuit':'Vs / Vp = Ns / Np',MUTED)}</>:v<4?<>{box(90,65,195,75,'Transformer A','Ratio / polarity')}{box(90,185,195,75,'Transformer B','Ratio / polarity')}{line(285,103,470,103)}{line(285,223,470,223)}{line(470,103,470,223)}{arrow(470,163,555)}{box(555,130,120,65,'Load')}{label(420,45,v===3?'Impedance affects sharing':'Verify phase relationships',TEAL)}</>:<>{box(65,92,240,100,'No-load record','Core-loss approximation')}{box(415,92,240,100,'Reduced-voltage record','Winding-loss approximation')}{label(360,246,'Different conditions · different interpretation',MUTED)}{label(360,50,'Authored test records, not a test procedure',TEAL)}</>}
 </g>;
 case 'dc-motor': return <g>
   <circle cx="350" cy="147" r="83" fill="#e3e9e0" stroke={INK} strokeWidth="2"/><circle cx="350" cy="147" r="45" fill={PAPER} stroke={TEAL} strokeWidth="3"/>{label(350,155,v>1?'G':'M',TEAL,26)}
   {line(92,115,267,115)}{line(92,182,267,182)}{arrow(117,94,218,TEAL)}{label(170,67,v>1?'Field / speed':'Applied V',TEAL)}
   {arrow(480,147,615,AMBER)}{label(550,113,v>1?'Generated E':'Back EMF E',AMBER)}{label(360,270,v>1?'Record field current and shaft speed':v?'Running example: (100 − 80) / 2 = 10 A':'Standstill example: (100 − 0) / 2 = 50 A',MUTED,16)}
 </g>;
 case 'starter': return <g>
   {v<2?<>{box(65,105,150,85,'Supply')}{arrow(215,147,290)}{box(290,105,180,85,'No-volt coil')}{arrow(470,147,535)}{box(535,105,135,85,v?'Separate path':'Shunt field')}{label(360,57,v?'Four-point functional distinction':'Typical three-point relationship',TEAL)}{label(360,255,'Read the actual equipment schematic',MUTED)}</>:<>{box(50,105,150,85,'Supply')}{arrow(200,147,260)}{box(260,105,190,85,v===2?'Autotransformer':'Motor stator')}{arrow(450,147,520)}{box(520,105,150,85,v===2?'Stator':'Rotor circuit')}{label(360,54,v===2?'Stator-side voltage change':'Accessible rotor resistance',TEAL)}{v===3&&<>{line(595,190,595,240)}{resistor(540,240,110)}{label(405,246,'External resistance',MUTED)}</>}</>}
 </g>;
 case 'speed': return <g>
   {label(85,60,'Rotating field',INK,17,'start')}{label(85,170,'Measured shaft',INK,17,'start')}
   <rect x="85" y="80" width="540" height="38" rx="5" fill="#bed4c8"/><rect x="85" y="190" width={v>1?524:518} height="38" rx="5" fill={TEAL}/>
   {label(605,105,v>1?'1,200 rpm':'1,500 rpm',INK,16,'end')}{label(590,216,v>1?'1,165 rpm':'1,440 rpm',PAPER,16,'end')}{label(360,274,v>1?'Four poles · 40 Hz · supplied speed record':'s = (1,500 − 1,440) / 1,500 = 4%',MUTED)}
 </g>;
 case 'capacitor': return <g>
   <path d="M75 150V65H335M385 65H645V240H75V150M75 150H240M265 150H335M385 150H645" fill="none" stroke={INK} strokeWidth="3"/>
   {coils(337,40,3)}<g transform="translate(0 85)">{coils(337,40,3)}</g>{line(240,128,240,172)}{line(265,128,265,172)}
   {label(475,50,'Main winding')}{label(475,133,'Auxiliary winding')}{label(250,195,'Capacitor')}{label(360,282,v?'Check the actual start/run arrangement':'One simplified capacitor-motor arrangement',MUTED)}
 </g>;
 case 'sync': return <g>
   {line(65,150,660,150,MUTED)}<path d={wave(65,150,595,75)} fill="none" stroke={TEAL} strokeWidth="3"/><path d={wave(65,150,595,75,phase*Math.PI/180)} fill="none" stroke={AMBER} strokeWidth="3"/>
   {label(190,40,'Source A',TEAL,17)}{label(520,40,`Source B · ${phase}°`,AMBER,17)}{label(360,272,'Ideal equal-frequency waveforms · adjustable phase',MUTED)}
 </g>;
 case 'vcurve': return <g>
   {line(105,240,635,240,MUTED)}{line(105,240,105,35,MUTED)}<path d="M150 60Q335 385 600 55" stroke={TEAL} strokeWidth="4" fill="none"/>{label(365,282,'Field excitation',MUTED)}{label(105,21,'Current',MUTED)}{label(360,93,v?'Mechanical load held constant':'Conceptual curve only',TEAL)}{line(365,230,365,190,AMBER,true)}{label(470,210,'Current minimum',AMBER)}
 </g>;
 case 'winding': return <g>
   <circle cx="250" cy="148" r="109" fill="#e4e9e0" stroke={INK} strokeWidth="2"/><circle cx="250" cy="148" r="72" fill={PAPER} stroke={MUTED}/>
   {Array.from({length:12},(_,i)=>{const r=i*Math.PI/6;const x=250+90*Math.cos(r),y=148+90*Math.sin(r);return <g key={i}><circle cx={x} cy={y} r="10" fill={i%3===0?AMBER:TEAL}/>{label(x,y+4,String(i+1),PAPER,10)}</g>;})}
   <path d="M340 148Q270 5 172 103M172 103Q250 200 340 148" stroke={AMBER} fill="none" strokeWidth="3"/>
   {box(435,60,230,56,'Record slot / coil links')}{box(435,133,230,56,v?'Physical inspection':'Preserve terminal IDs')}{box(435,206,230,56,v?'Separate test evidence':'Retain machine ratings')}
 </g>;
 case 'rectifier': return <g>
   {v<2?<><path d="M210 62L330 150L210 238L90 150Z" fill="none" stroke={INK} strokeWidth="3"/>{label(210,40,'Bridge')}{label(55,155,'AC',MUTED)}{line(330,150,465,150)}{line(210,238,465,238)}{resistor(465,150,88,true)}{label(520,196,'Load')}{label(370,125,'+',TEAL,20)}{label(370,263,'−',TEAL,20)}{[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,y],i)=><g key={i} transform={`translate(${210+x*60} ${150+y*44}) rotate(${x*y>0?36:-36})`}><path d="M-12 -10L9 0L-12 10Z" fill={PAPER} stroke={TEAL} strokeWidth="2"/>{line(10,-13,10,13,TEAL)}</g>)}{v===1&&<path d={wave(550,235,130,55,0,true)} fill="none" stroke={AMBER} strokeWidth="3"/>}</>:<>{line(70,235,665,235,MUTED)}<path d={wave(70,235,595,150,0,true)} stroke="#b5c4b8" fill="none" strokeWidth="2"/><path d={wave(70,235,595,150,0,false,true)} stroke={TEAL} fill="none" strokeWidth="3"/>{label(360,47,v===3?'More load tends to increase ripple':'Illustrative smoothing envelope',TEAL)}{label(360,280,'Not a calculated component waveform',MUTED)}</>}
 </g>;
 case 'scope': return <g>
   <rect x="73" y="30" width="575" height="225" rx="10" fill="#213f39"/>
   {Array.from({length:9},(_,i)=><line key={i} x1={96+i*66} y1="45" x2={96+i*66} y2="240" stroke="#527066" strokeWidth=".7"/>)}{Array.from({length:5},(_,i)=><line key={i} x1="88" y1={62+i*40} x2="633" y2={62+i*40} stroke="#527066" strokeWidth=".7"/>)}
   <path d={wave(96,145,528,68)} stroke="#b7d99d" strokeWidth="3" fill="none"/>{label(360,280,v?'20 ms period → 50 Hz':'4 divisions × 5 ms/div = 20 ms',TEAL,18)}
 </g>;
 case 'logic': return <g>
   {box(60,65,110,55,`A = ${a?1:0}`,undefined,a?TEAL:MUTED)}{box(60,175,110,55,`B = ${b?1:0}`,undefined,b?TEAL:MUTED)}{line(170,92,260,92,a?TEAL:MUTED)}{line(170,202,260,202,b?TEAL:MUTED)}
   <path d="M260 60H320A87 87 0 0 1 320 234H260Z" fill="#e1e9de" stroke={TEAL} strokeWidth="2"/>{label(320,155,'AND',TEAL,22)}{line(408,147,515,147,a&&b?TEAL:MUTED)}{lamp(550,147,a&&b)}{label(550,220,`Output = ${a&&b?1:0}`,a&&b?TEAL:MUTED,18)}
 </g>;
 case 'ladder': return <g>
   {line(70,45,70,260)}{line(650,45,650,260)}{label(70,30,'P')}{label(650,30,'N')}
   {line(70,110,155,110)}{line(155,94,155,126)}{line(175,94,175,126)}{line(150,128,180,91)}{label(165,77,'Stop',MUTED)}{line(175,110,270,110)}
   {line(270,110,320,110)}{line(320,94,320,126)}{line(340,94,340,126)}{line(340,110,530,110)}{label(330,77,v>=4?'Jog':v>1?'Direction':'Start',MUTED)}
   <circle cx="555" cy="110" r="25" fill={PAPER} stroke={TEAL} strokeWidth="2"/>{label(555,116,'K1',TEAL)}{line(580,110,650,110)}
   {v<4?<><path d="M270 110V205H320M340 205H430V110" fill="none" stroke={INK} strokeWidth="3"/>{line(320,189,320,221)}{line(340,189,340,221)}{label(330,250,v>1?'Interlock concept':'K1 auxiliary',TEAL)}{node(270,110)}{node(430,110)}</>:label(360,218,'No maintaining branch in the reference',MUTED,17)}
 </g>;
 case 'sequence': return <g>
   {v>=4?<><rect x="65" y="45" width="180" height="210" rx="12" fill="#e2ece6" stroke={INK} strokeWidth="2"/><path d="M67 155H243V243H67Z" fill="#b1cfc0"/>{line(75,85,235,85,AMBER,true)}{line(75,205,235,205,TEAL,true)}{label(155,74,'High cutoff',AMBER)}{label(155,233,'Low request',TEAL)}{arrow(245,155,320)}{box(320,113,170,80,'Holding state')}{arrow(490,155,545)}{box(545,113,120,80,'Pump')}</>:<>{box(45,115,170,75,v<2?'STAR':'M1 feedback')}{arrow(215,152,275)}{box(275,115,170,75,v<2?'TRANSITION':'Delay / permission')}{arrow(445,152,505)}{box(505,115,170,75,v<2?'DELTA':'M2 / next stage')}{label(360,55,v===1?'Mutually compatible states only':v===3?'Check feedback and its separate indication':'Follow the required state order',TEAL)}{label(360,255,'Functional sequence, not a terminal wiring diagram',MUTED)}</>}
 </g>;
 case 'backup': return <g>
   {box(40,45,160,70,'Mains')}{box(40,190,160,70,'Battery')}{line(200,80,300,80)}{line(200,225,300,225)}{box(300,45,180,70,v>1?'Source selector':'Transfer / charger')}{box(300,190,180,70,'Inverter')}
   {line(480,80,560,80)}{line(480,225,560,225)}{line(560,80,560,225)}{arrow(560,151,610)}{label(655,157,'Load',TEAL,20)}
   {label(360,151,v===3?'Prevent unintended backfeed':v===1?'Compare the failed operating mode':'Conceptual functional paths',MUTED)}
 </g>;
 case 'solar': return <g>
   {[0,1,2].map(i=><g key={i}><rect x={45+i*190} y="75" width="145" height="110" rx="7" fill={v>1&&i===1?'#8d9e92':'#385f58'} stroke={INK} strokeWidth="2"/>{[1,2,3].map(n=><line key={n} x1={45+i*190+n*36} y1="80" x2={45+i*190+n*36} y2="180" stroke="#9fbcb0"/>)}{line(50+i*190,130,185+i*190,130,'#9fbcb0')}{label(118+i*190,217,v===1?'45 V cold':v>1&&i===1?'Shaded':'40 V reference',v>1&&i===1?AMBER:TEAL,14)}{i<2&&line(190+i*190,130,235+i*190,130,AMBER)}</g>)}
   {label(360,38,v>1?'A series string shares current':'Supplied open-circuit values',TEAL,18)}{label(360,272,v===1?'3 × 45 = 135 V > fictional 130 V limit':v>1?'Bypass arrangements and conditions affect actual output':'3 × 40 = 120 V at reference conditions',MUTED)}
 </g>;
 case 'single-line': return <g>
   {label(60,153,'Supply',MUTED,13)}{line(100,147,150,147)}{box(150,117,90,60,'CB')}{line(240,147,295,147)}<circle cx="320" cy="147" r="25" fill="none" stroke={TEAL} strokeWidth="2"/><circle cx="350" cy="147" r="25" fill="none" stroke={TEAL} strokeWidth="2"/>{line(375,147,470,147)}{line(470,60,470,240,v?AMBER:TEAL)}{node(470,147)}{line(470,80,550,80)}{line(470,220,550,220)}{box(550,52,120,56,'Feeder A')}{box(550,192,120,56,'Feeder B')}{label(335,210,'Transformer',MUTED)}{label(470,36,'Bus',v?AMBER:TEAL)}
 </g>;
 case 'generation': return <g>
   {box(35,100,160,90,v?'Sunlight':'Water energy')}{arrow(195,145,265)}{box(265,100,180,90,v?'PV cells':'Turbine + shaft')}{arrow(445,145,515)}{box(515,100,170,90,v?'Electrical output':'Generator')}{label(360,250,v?'No turbine stage in photovoltaic conversion':'Mechanical input precedes electrical output',TEAL)}
 </g>;
 case 'protection': return <g>
   {[['Sustained excess load','Overload function'],['Low-impedance fault','Fault protection'],['Planned work','Verified isolation']].map(([t,s],i)=><g key={t}>{box(55,35+i*88,280,65,t)}{arrow(335,67+i*88,395)}{box(395,35+i*88,270,65,s,undefined,i===2?AMBER:TEAL)}</g>)}
 </g>;
 case 'charging': return <g>
   {v>1?<>{box(40,105,170,90,'Existing demand')}{arrow(210,150,275)}{box(275,105,170,90,'Site review')}{arrow(445,150,510)}{box(510,105,170,90,'Proposed charger')}{label(360,255,'Supply · routes · protection · controls',TEAL)}</>:<>{box(35,105,170,85,'Vehicle detected')}{arrow(205,147,275)}{box(275,105,170,85,'Conditions checked',v?'Refusal recorded':'Before energising',v?AMBER:TEAL)}{arrow(445,147,515,MUTED)}{box(515,105,170,85,'Charge enabled',undefined,v?MUTED:TEAL)}{label(360,255,'Preserve the stage and exact event code',MUTED)}</>}
 </g>;
 case 'drawing': return <g>
   <rect x="55" y="35" width="280" height="230" rx="6" fill={PAPER} stroke={MUTED}/>{label(195,68,'Schematic · revision 03',MUTED)}{line(80,140,160,140)}<circle cx="195" cy="140" r="35" fill="none" stroke={TEAL} strokeWidth="2"/>{label(195,146,'K1',TEAL,22)}{line(230,140,310,140)}{label(195,225,'Equipment tag')}
   {arrow(335,140,400)}{box(400,72,265,150,'K1 component schedule',v?'Coil voltage: unresolved':'Match the correct revision',v?AMBER:TEAL)}
 </g>;
 case 'efficiency': return <g>
   <path d="M55 110H300L390 75H655V155H390L300 190H55Z" fill="#c2d7c8"/>
   <path d="M300 170L410 240H630V270H400L280 190Z" fill="#d6b786"/>
   {label(160,155,'1,000 W input',INK,18)}{label(520,120,'800 W useful',TEAL,18)}{label(520,258,'200 W losses',INK,16)}{label(360,35,v?'η = 800 / 1,000 = 80%':'One stated operating point',TEAL,18)}
 </g>;
 case 'report': return <g>
   {['Symptom','Evidence','Diagnosis','Verification'].map((t,i)=><g key={t}>{box(35+i*175,105,145,85,t,undefined,i===3?AMBER:TEAL)}{i<3&&arrow(180+i*175,147,208+i*175)}</g>)}{label(360,55,'A useful handover preserves the reasoning',TEAL)}{label(360,250,v?'Record what was checked after the corrective action':'Do not substitute a part name for evidence',MUTED)}
 </g>;
 case 'rlc': return <g>
   <path d="M65 180V100H180M265 100H330M410 100H475M500 100H655V235H65V180" fill="none" stroke={INK} strokeWidth="3"/>{resistor(180,100,85)}<path d="M330 100q10 -35 20 0q10 -35 20 0q10 -35 20 0q10 -35 20 0" fill="none" stroke={TEAL} strokeWidth="3"/>{line(475,80,475,120)}{line(500,80,500,120)}{label(220,155,'R')}{label(370,155,'L')}{label(490,155,'C')}{label(360,270,v?'At resonance: XL = XC, so ideal Z = R':'Ideal series RLC concept',TEAL,18)}
 </g>;
 case 'machine-test': return <g>{box(45,65,280,160,'No-load record','Rotation with no useful shaft load')}{box(395,65,280,160,'Blocked-rotor record','Reduced-voltage supervised test')}{label(360,267,v?'Never infer a physical procedure from this diagram':'Compare voltage, current, power and stated conditions',MUTED)}</g>;
 }
}

function VisualPanel({spec}:{spec:LessonVisualSpec}){
 const [a,setA]=useState(spec.kind==='isolation'),[b,setB]=useState(spec.kind==='isolation'),[mode,setMode]=useState(0),[phase,setPhase]=useState(45);
 const titleId=useId();
 return <>
   <div className="lv-canvas"><svg viewBox="0 0 720 300" role="img" aria-labelledby={titleId}><title id={titleId}>{spec.title}. {spec.caption}</title><Diagram spec={spec} a={a} b={b} mode={mode} phase={phase}/></svg></div>
   {spec.kind==='isolation'&&<div className="lv-controls"><button aria-pressed={a} onClick={()=>setA(!a)}>Main supply: {a?'connected':'disconnected'}</button><button aria-pressed={b} onClick={()=>setB(!b)}>Control supply: {b?'connected':'disconnected'}</button><span role="status">{a||b?'At least one source remains connected in this view.':'Both drawn sources are disconnected. Physical verification is still required.'}</span></div>}
   {spec.kind==='termination'&&spec.variant===0&&<div className="lv-controls"><button aria-pressed={a} onClick={()=>setA(!a)}>{a?'Hide inspection findings':'Reveal inspection findings'}</button></div>}
   {spec.kind==='contactor'&&<div className="lv-controls"><button aria-pressed={a} onClick={()=>setA(!a)}>Coil: {a?'energised':'not energised'}</button><span>Ideal contact movement only.</span></div>}
   {spec.kind==='switching'&&<div className="lv-controls"><button aria-pressed={a} onClick={()=>setA(!a)}>Switch A: {a?'traveller 1':'traveller 2'}</button><button aria-pressed={b} onClick={()=>setB(!b)}>Switch B: {b?'traveller 1':'traveller 2'}</button><span role="status">Lamp path {a===b?'complete':'open'}.</span></div>}
   {spec.kind==='meter'&&spec.variant<2&&<div className="lv-controls">{['Voltage','Current','Resistance'].map((m,i)=><button key={m} aria-pressed={mode===i} onClick={()=>setMode(i)}>{m}</button>)}<span>{['Potential difference between two points.','Current through an appropriate measuring path.','Resistance with appropriate isolated preparation.'][mode]}</span></div>}
   {spec.kind==='sync'&&<div className="lv-controls"><label className="lv-range">Phase difference <input aria-label="Source phase difference" type="range" min="0" max="180" step="15" value={phase} onChange={e=>setPhase(Number(e.target.value))}/><output>{phase}°</output></label><span>Equal-frequency illustration only.</span></div>}
   {spec.kind==='logic'&&<div className="lv-controls"><button aria-pressed={a} onClick={()=>setA(!a)}>Input A: {a?'1':'0'}</button><button aria-pressed={b} onClick={()=>setB(!b)}>Input B: {b?'1':'0'}</button><span role="status">AND output: {a&&b?'1':'0'}</span></div>}
 </>;
}

export function LessonVisuals({lessonId}:{lessonId:string}){
 const panels=lessonVisuals[lessonId];
 const [index,setIndex]=useState(0);
 useEffect(()=>{
   function voice(event:Event){
     const {detail}=event as CustomEvent<VoiceCommand>;
     if(detail.handled||!panels?.length)return;
     const text=normaliseSpoken(detail.text);
     if(!/^(?:(?:next|previous|read|show) (?:diagram|illustration)|slide (?:next|back))$/.test(text))return;
     const shift=/next/.test(text)?1:/previous|back/.test(text)?-1:0;
     const next=Math.max(0,Math.min(index+shift,panels.length-1));
     const spec=panels[next];
     setIndex(next);
     detail.handled=true;
     detail.reply=`${spec.title}. ${spec.caption}`;
   }
   window.addEventListener('prayog-command',voice,true);
   return ()=>window.removeEventListener('prayog-command',voice,true);
 },[index,panels]);
 if(!panels?.length)return null;
 const current=Math.min(index,panels.length-1),spec=panels[current];
 return <section className="lesson-visuals" aria-label="Illustrated lesson concepts">
   <div className="lv-heading"><h3>{spec.title}</h3><span className="lv-page">{current+1} / {panels.length}</span></div>
   <VisualPanel key={`${lessonId}-${current}`} spec={spec}/>
   <div className="lv-bottom"><p>{spec.caption}</p><div className="lv-navigation"><button disabled={current===0} onClick={()=>setIndex(current-1)} aria-label="Previous illustration"><ArrowLeft size={18}/></button><button disabled={current===panels.length-1} onClick={()=>setIndex(current+1)} aria-label="Next illustration"><ArrowRight size={18}/></button></div></div>
 </section>;
}
