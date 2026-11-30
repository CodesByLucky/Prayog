export type PartKind='battery'|'ac-source'|'resistor'|'lamp'|'switch'|'motor'|'transformer'|'mcb';
export interface BenchPart {id:string;kind:PartKind;x:number;y:number;value:number;closed:boolean;tripped?:boolean;}
export interface BenchWire {id:string;from:string;to:string;}
export interface BenchDocument {version:1;parts:BenchPart[];wires:BenchWire[];}
export interface BenchResult {
  error?:string;
  mode:'DC'|'AC';
  sourceCurrent:number;
  partVoltages:Record<string,number|null>;
  secondaryVoltages:Record<string,number|null>;
  partCurrents:Record<string,number>;
  terminalVoltages:Record<string,number|null>;
  terminalDomains:Record<string,string>;
  floating:string[];
  tripped:string[];
}

export const benchParts={
  battery:{label:'DC source',prefix:'B',pins:['a','b'],initial:12,min:1,max:48,unit:'V DC',detail:'1–48 V'},
  'ac-source':{label:'AC source',prefix:'A',pins:['a','b'],initial:24,min:1,max:48,unit:'V RMS',detail:'1–48 V RMS'},
  resistor:{label:'Resistor',prefix:'R',pins:['a','b'],initial:60,min:1,max:1e6,unit:'Ω',detail:'Resistance'},
  lamp:{label:'Lamp',prefix:'L',pins:['a','b'],initial:60,min:1,max:1e6,unit:'Ω',detail:'Resistive load'},
  switch:{label:'Switch',prefix:'S',pins:['a','b'],initial:0,min:0,max:0,unit:'',detail:'Open / closed'},
  motor:{label:'DC motor',prefix:'M',pins:['a','b'],initial:60,min:1,max:1e6,unit:'Ω',detail:'Armature load'},
  transformer:{label:'Transformer',prefix:'T',pins:['p1','p2','s1','s2'],initial:2,min:.1,max:20,unit:'Np / Ns',detail:'AC winding ratio'},
  mcb:{label:'MCB',prefix:'Q',pins:['a','b'],initial:1,min:.05,max:32,unit:'A',detail:'Current trip'},
} satisfies Record<PartKind,{label:string;prefix:string;pins:string[];initial:number;min:number;max:number;unit:string;detail:string}>;
export const partKinds=Object.keys(benchParts) as PartKind[];
export const isSource=(part:BenchPart)=>part.kind==='battery'||part.kind==='ac-source';
export function pinsFor(part:BenchPart){return benchParts[part.kind].pins.map(pin=>part.id+':'+pin);}
export function portOffset(part:BenchPart,pin:string):[number,number]{
  if(part.kind==='transformer')return [pin.startsWith('p')?-47:47,pin.endsWith('1')?-13:13];
  return [pin==='a'?-42:42,0];
}
function device(kind:PartKind,id:string,x:number,y:number,value=benchParts[kind].initial,closed=false):BenchPart{
  return {kind,id,x,y,value,closed};
}
function sample(parts:BenchPart[],pairs:string[][]=[]):BenchDocument{
  return {version:1,parts,wires:pairs.map(([from,to],i)=>({id:'example-'+i,from,to}))};
}
export function starterBench():BenchDocument{
  return sample([device('battery','B1',130,200),device('lamp','L1',390,130),device('switch','S1',390,300)]);
}
export type BenchExample='blank'|'series'|'parallel'|'transformer'|'motor';
export function exampleBench(kind:BenchExample):BenchDocument{
  if(kind==='blank')return sample([]);
  if(kind==='transformer')return sample(
    [device('ac-source','A1',135,245),device('transformer','T1',395,245),device('lamp','L1',657,245)],
    [['A1:a','T1:p1'],['A1:b','T1:p2'],['T1:s1','L1:a'],['T1:s2','L1:b']]
  );
  if(kind==='motor')return sample(
    [device('battery','B1',135,245),device('mcb','Q1',375,172,.5,true),device('motor','M1',640,250)],
    [['B1:a','Q1:a'],['Q1:b','M1:a'],['M1:b','B1:b']]
  );
  const parts=[device('battery','B1',130,235),device('lamp','L1',365,135),device('lamp','L2',580,285)];
  return sample(parts,kind==='series'?[['B1:a','L1:a'],['L1:b','L2:a'],['L2:b','B1:b']]:[['B1:a','L1:a'],['L1:b','B1:b'],['B1:a','L2:a'],['L2:b','B1:b']]);
}
export function validateBench(value:unknown):value is BenchDocument{
  const doc=value as BenchDocument;
  if(!doc||doc.version!==1||!Array.isArray(doc.parts)||!Array.isArray(doc.wires)||doc.parts.length>40||doc.wires.length>100)return false;
  const ids=new Set<string>();
  for(const part of doc.parts){
    if(!part|| !partKinds.includes(part.kind)||typeof part.id!=='string'||!/^[ABLMQRST]\d+$/.test(part.id)||ids.has(part.id))return false;
    const {min,max}=benchParts[part.kind];
    if(!Number.isFinite(part.value)||part.value<min||part.value>max||!Number.isFinite(part.x)||!Number.isFinite(part.y)||typeof part.closed!=='boolean')return false;
    if(part.tripped!==undefined&&(part.kind!=='mcb'||typeof part.tripped!=='boolean'))return false;
    ids.add(part.id);
  }
  if(doc.parts.filter(isSource).length>1)return false;
  const ports=new Set(doc.parts.flatMap(pinsFor));
  const wireIds=new Set<string>();
  for(const wire of doc.wires){
    if(!wire||typeof wire.id!=='string'||wireIds.has(wire.id)||!ports.has(wire.from)||!ports.has(wire.to)||wire.from===wire.to)return false;
    wireIds.add(wire.id);
  }
  return true;
}

const tolerance=1e-9;
function solveLinear(matrix:number[][]){
  // Gauss–Jordan also identifies unbound node potentials in partial circuits.
  const count=matrix.length,pivots=new Map<number,number>();
  let row=0;
  for(let column=0;column<count&&row<count;column++){
    let pivot=row;
    for(let other=row+1;other<count;other++)if(Math.abs(matrix[other][column])>Math.abs(matrix[pivot][column]))pivot=other;
    if(Math.abs(matrix[pivot][column])<tolerance)continue;
    [matrix[row],matrix[pivot]]=[matrix[pivot],matrix[row]];
    const factor=matrix[row][column];
    for(let j=column;j<=count;j++)matrix[row][j]/=factor;
    for(let i=0;i<count;i++){
      if(i===row||Math.abs(matrix[i][column])<tolerance)continue;
      const subtract=matrix[i][column];
      for(let j=column;j<=count;j++)matrix[i][j]-=subtract*matrix[row][j];
    }
    pivots.set(column,row++);
  }
  if(matrix.slice(row).some(line=>Math.abs(line[count])>tolerance))return null;
  const free=Array.from({length:count},(_,i)=>i).filter(i=>!pivots.has(i));
  return Array.from({length:count},(_,column)=>{
    const index=pivots.get(column);
    if(index===undefined||free.some(i=>Math.abs(matrix[index][i])>tolerance))return null;
    return matrix[index][count];
  });
}

function solveOnce(doc:BenchDocument,powered:boolean,source:BenchPart):BenchResult{
  const ac=source.kind==='ac-source';
  const result:BenchResult={mode:ac?'AC':'DC',sourceCurrent:0,partVoltages:{},secondaryVoltages:{},partCurrents:{},terminalVoltages:{},terminalDomains:{},floating:[],tripped:[]};
  const ports=doc.parts.flatMap(pinsFor);
  // Closed ideal switches and wires share a node. MCBs retain a small contact resistance so their branch current can be read.
  const parent=new Map(ports.map(pin=>[pin,pin]));
  function node(pin:string):string{
    const next=parent.get(pin)!;
    if(pin===next)return pin;
    const root=node(next);parent.set(pin,root);return root;
  }
  function join(a:string,b:string){parent.set(node(a),node(b));}
  doc.wires.forEach(w=>join(w.from,w.to));
  doc.parts.filter(p=>p.kind==='switch'&&p.closed).forEach(p=>{const [a,b]=pinsFor(p);join(a,b);});
  const [positive,negative]=pinsFor(source).map(node);
  if(powered&&positive===negative)return {...result,error:'Source short circuit. Isolate the board and check the bypass.'};

  const allNodes=[...new Set(ports.map(node))];
  const graph=new Map(allNodes.map(n=>[n,new Set<string>()]));
  function link(a:string,b:string){graph.get(a)!.add(b);graph.get(b)!.add(a);}
  link(positive,negative);
  const loads=doc.parts.filter(p=>p.kind==='resistor'||p.kind==='lamp'||(!ac&&p.kind==='motor')||(p.kind==='mcb'&&p.closed&&!p.tripped)).map(part=>{
    const [a,b]=pinsFor(part).map(node);
    link(a,b);
    return {part,a,b,resistance:part.kind==='mcb'?.01:part.value};
  });
  const transformers=ac?doc.parts.filter(part=>part.kind==='transformer').map(part=>{
    const [p1,p2,s1,s2]=pinsFor(part).map(node);
    link(p1,p2);link(s1,s2);
    return {part,p1,p2,s1,s2};
  }):[];
  const domains=new Map<string,string>();
  for(const reference of [negative,...allNodes]){
    const stack=[reference];
    while(stack.length){
      const next=stack.pop()!;
      if(domains.has(next))continue;
      domains.set(next,reference);
      stack.push(...graph.get(next)!);
    }
  }
  const activeDomains=new Set([domains.get(negative)!]);
  let changed=true;
  while(changed){
    changed=false;
    for(const {p1,s1} of transformers){
      const a=domains.get(p1)!,b=domains.get(s1)!;
      if(activeDomains.has(a)===activeDomains.has(b))continue;
      activeDomains.add(a);activeDomains.add(b);changed=true;
    }
  }
  const active=(n:string)=>activeDomains.has(domains.get(n)!);
  const variables=allNodes.filter(n=>active(n)&&domains.get(n)!==n);
  const index=new Map(variables.map((n,i)=>[n,i]));
  const constraints:{part:BenchPart;entries:[string,number][];volts:number}[]=[];
  if(positive!==negative)constraints.push({part:source,entries:[[positive,1],[negative,-1]],volts:powered?source.value:0});
  for(const {part,p1,p2,s1,s2} of transformers){
    if(!active(p1))continue;
    // Ratio Np/Ns: Vp = n × Vs, and ideal branch power balances.
    constraints.push({part,entries:[[p1,1],[p2,-1],[s1,-part.value],[s2,part.value]],volts:0});
  }
  const count=variables.length+constraints.length;
  const matrix=Array.from({length:count},()=>Array<number>(count+1).fill(0));
  function stamp(a:string,b:string,value:number){
    const i=index.get(a),j=index.get(b);
    if(i!==undefined&&j!==undefined)matrix[i][j]+=value;
  }
  for(const {a,b,resistance} of loads){
    const conductance=1/resistance;
    stamp(a,a,conductance);stamp(b,b,conductance);stamp(a,b,-conductance);stamp(b,a,-conductance);
  }
  constraints.forEach(({entries,volts},offset)=>{
    const branch=offset+variables.length;
    for(const [name,weight] of entries){
      const i=index.get(name);
      if(i===undefined)continue;
      matrix[i][branch]+=weight;matrix[branch][i]+=weight;
    }
    matrix[branch][count]=volts;
  });
  const solved=solveLinear(matrix);
  if(!solved)return {...result,error:'The source and transformer constraints conflict. Check for a shorted winding or conflicting ratio connections.'};
  function potential(n:string){
    if(!active(n))return null;
    const i=index.get(n);
    return i===undefined?0:solved![i];
  }
  for(const port of ports){
    const n=node(port);
    result.terminalVoltages[port]=potential(n);
    result.terminalDomains[port]=domains.get(n)!;
  }
  for(const part of doc.parts){
    const [a,b,c,d]=pinsFor(part);
    result.partVoltages[part.id]=benchVoltage(result,a,b);
    if(c&&d)result.secondaryVoltages[part.id]=benchVoltage(result,c,d);
    result.partCurrents[part.id]=0;
    if(result.partVoltages[part.id]===null)result.floating.push(part.id);
  }
  for(const {part,resistance} of loads){
    const volts=result.partVoltages[part.id];
    result.partCurrents[part.id]=volts===null?0:volts/resistance;
  }
  constraints.forEach(({part},offset)=>{
    result.partCurrents[part.id]=-(solved[variables.length+offset]??0);
  });
  result.sourceCurrent=Math.abs(result.partCurrents[source.id]);
  return result;
}

export function benchVoltage(result:BenchResult,a:string,b:string):number|null{
  const from=result.terminalVoltages[a],to=result.terminalVoltages[b];
  if(from==null||to==null||result.terminalDomains[a]!==result.terminalDomains[b])return null;
  return Math.abs(from-to)<tolerance?0:from-to;
}

export function solveBench(doc:BenchDocument,powered=true):BenchResult{
  const blank:BenchResult={mode:'DC',sourceCurrent:0,partVoltages:{},secondaryVoltages:{},partCurrents:{},terminalVoltages:{},terminalDomains:{},floating:[],tripped:[]};
  if(!validateBench(doc))return {...blank,error:'Check component values and terminal connections.'};
  const source=doc.parts.find(isSource);
  if(!source)return {...blank,error:'Add a DC or AC source to test this circuit.'};
  let parts=doc.parts;
  const trips:string[]=[];
  let result=solveOnce(doc,powered,source);
  // Incrementally open over-limit branches and solve again so downstream readings reflect the break.
  while(powered&&!result.error){
    const over=parts.filter(p=>p.kind==='mcb'&&p.closed&&!p.tripped&&Math.abs(result.partCurrents[p.id]||0)>p.value+tolerance);
    if(!over.length)break;
    trips.push(...over.map(p=>p.id));
    parts=parts.map(p=>trips.includes(p.id)?{...p,closed:false,tripped:true}:p);
    result=solveOnce({...doc,parts},powered,source);
  }
  return {...result,tripped:trips};
}

