export type Terminal=string;
export type Wire={id:number;from:Terminal;to:Terminal};
export interface NetworkResult {error?:string; current:number; voltages:[number,number]; currents:[number,number];}
const terminals:Terminal[]=['P','N','L1a','L1b','L2a','L2b'];
/** DC nodal analysis for two passive resistors, ideal wires and one ideal source. */
export function solveNetwork(wires:Wire[],voltage=12,resistance=60):NetworkResult{
 const empty:NetworkResult={current:0,voltages:[0,0],currents:[0,0]};
 if(!Number.isFinite(voltage)||voltage<=0||!Number.isFinite(resistance)||resistance<=0)return {...empty,error:'Use positive, finite source and resistance values.'};
 const parent=new Map<Terminal,Terminal>(terminals.map(t=>[t,t]));
 const root=(t:Terminal):Terminal=>{const p=parent.get(t)!;return p===t?t:root(p)};
 for(const w of wires){if(!parent.has(w.from)||!parent.has(w.to))return {...empty,error:'Unknown terminal.'};parent.set(root(w.from),root(w.to));}
 const pos=root('P'),neg=root('N');if(pos===neg)return {...empty,error:'Short circuit across the source. Isolate and remove the bypass wire.'};
 const resistors=[['L1a','L1b'],['L2a','L2b']].map(pair=>pair.map(t=>root(t as Terminal)));
 const reachable=new Set<Terminal>([pos,neg]);let changed=true;
 while(changed){changed=false;for(const [a,b]of resistors)if(reachable.has(a)||reachable.has(b)){if(!reachable.has(a)||!reachable.has(b))changed=true;reachable.add(a);reachable.add(b);}}
 const unknown=[...reachable].filter(n=>n!==pos&&n!==neg);const values=new Map<Terminal,number>([[pos,voltage],[neg,0]]);
 const matrix=unknown.map(n=>{const row=Array(unknown.length+1).fill(0);for(const [a,b] of resistors){if(a===b||a!==n&&b!==n)continue;const other=a===n?b:a;row[unknown.indexOf(n)]+=1/resistance;if(values.has(other))row[unknown.length]+=values.get(other)!/resistance;else row[unknown.indexOf(other)]-=1/resistance;}return row;});
 for(let k=0;k<unknown.length;k++){let pivot=k;for(let i=k+1;i<unknown.length;i++)if(Math.abs(matrix[i][k])>Math.abs(matrix[pivot][k]))pivot=i;[matrix[k],matrix[pivot]]=[matrix[pivot],matrix[k]];if(Math.abs(matrix[k][k])<1e-12)return {...empty,error:'This network cannot be resolved. Check the connections.'};const scale=matrix[k][k];for(let j=k;j<=unknown.length;j++)matrix[k][j]/=scale;for(let i=0;i<unknown.length;i++){if(i===k)continue;const factor=matrix[i][k];for(let j=k;j<=unknown.length;j++)matrix[i][j]-=factor*matrix[k][j];}}
 unknown.forEach((n,i)=>values.set(n,matrix[i][unknown.length]));
 const voltages=resistors.map(([a,b])=>(values.get(a)??0)-(values.get(b)??0)) as [number,number];
 const currents=voltages.map(v=>v/resistance) as [number,number];let current=0;resistors.forEach(([a,b],i)=>{if(a===pos)current+=currents[i];if(b===pos)current-=currents[i]});return {current,voltages,currents};
}
