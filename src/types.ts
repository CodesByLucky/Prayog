export type LabKind = 'circuit' | 'control' | 'procedure';
export interface Lesson { id:string; title:string; description:string; kind:LabKind; duration:number; level:'Foundation'|'Applied'|'Advanced'; objectives:string[]; steps:string[]; question:string; options:string[]; answer:number; explanation:string; limitation:string; }
export interface Module { id:string; title:string; subtitle:string; year:1|2; lessons:Lesson[]; }
export type CircuitMode = 'series'|'parallel'|'two-way'|'dol'|'reverse'|'star-delta'|'jog'|'sequence'|'tank';
export interface SimState { mode:CircuitMode; power:boolean; start:boolean; stop:boolean; overload:boolean; holding:boolean; direction:'forward'|'reverse'; elapsed:number; switchA:boolean; switchB:boolean; fault:'none'|'wire'|'lamp'|'holding'; voltage:number; resistance:number; }
export interface SimResult { running:boolean; current:number; lampVoltage:number; contactor:boolean; stage:string; message:string; }
export type LabAction = 'power'|'start'|'stop'|'reset'|'overload'|'reverse'|'measure'|'switch-a'|'switch-b'|'connect'|'fault';
export interface CommandResult { action?:LabAction; message:string; }
