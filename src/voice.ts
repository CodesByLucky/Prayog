import {parseCommand} from './engine';
import type {CommandResult, SimState} from './types';

export type MeterMode = 'voltage'|'current'|'continuity';
export interface VoicePreview extends CommandResult {
  meter?: MeterMode;
  desiredPower?: boolean;
  desiredStart?: boolean;
}

/** Recognisers may spell labelled terminals as “L one A” or “stop one”. */
export function spokenTerminal(label:string,terminals:string[]){
  const spoken=label.normalize('NFKC').toLowerCase().trim()
    .replace(/\b(one|two)\b/g,word=>word==='one'?'1':'2')
    .replace(/\b(pee|en|ell|el)\b/g,word=>({pee:'p',en:'n',ell:'l',el:'l'})[word]!)
    .replace(/पी|एन|एल|एक|दो|ए|बी/g,word=>({'पी':'p','एन':'n','एल':'l','एक':'1','दो':'2','ए':'a','बी':'b'})[word]!)
    .replace(/[\s.-]/g,'');
  return terminals.find(terminal=>terminal.toLowerCase()===spoken);
}

/** Resolve voice intent without applying changes. Confirmation remains the caller's responsibility. */
export function resolveVoice(text:string,state:SimState):VoicePreview {
  const input=text.normalize('NFKC').toLowerCase().trim();
  const parsed=parseCommand(text);
  if (!parsed.action) return parsed;
  if(parsed.action==='power') {
    const off=/\b(off|isolate|disconnect|band)\b|बंद|अलग/.test(input);
    const on=/\b(on|energise|energize|chalu)\b|चालू/.test(input);
    if(off&&on) return {message:'Do you want the supply on or isolated? Specify one state.'};
    if(!off&&!on) return {message:'Should the supply be energised or isolated? Say “power on” or “power off”.'};
    const desiredPower=on;
    if(state.power===desiredPower) return {message:desiredPower?'The supply is already energised. No change needed.':'The supply is already isolated. No change needed.'};
    return {...parsed,desiredPower,message:desiredPower?'Energise the simulated supply?':'Isolate the simulated supply?'};
  }
  if(parsed.action==='start') {
    const release=/\b(release|chhodo|chodo)\b|छोड़|छोड़/.test(input);
    const desiredStart=!release;
    if(state.start===desiredStart) return {message:desiredStart?'Start is already pressed. Say “release Start” to release it.':'Start is already released. No change needed.'};
    return {...parsed,desiredStart,message:desiredStart?'Press and hold the Start button?':'Release the Start button?'};
  }
  if(parsed.action==='measure') {
    const voltage=/\b(voltage|volts?|voltmeter)\b|वोल्टेज/.test(input);
    const current=/\b(current|amps?|ammeter)\b|धारा|करंट/.test(input);
    if(voltage&&current) return {message:'Choose one measurement at a time: voltage or current.'};
    if(/\b(battery|source|coil|terminal|resistor)\b|बैटरी|टर्मिनल/.test(input)) return {message:'This workbench supports voltage across a healthy lamp or total supply current. Select one of those measurement points.'};
    if(voltage) return {...parsed,meter:'voltage',message:'Select voltage mode and measure across a healthy lamp? Control-lab voltage readings are not modelled.'};
    if(current) return {...parsed,meter:'current',message:'Select current mode and measure total supply current? Motor current is not modelled.'};
    return {...parsed,message:'Take a reading using the currently selected meter mode?'};
  }
  return parsed;
}
