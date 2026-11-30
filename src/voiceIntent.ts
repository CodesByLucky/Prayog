// Maps free English / Hinglish / Hindi dictation (e.g. from Wispr Flow) to the canonical commands the benches understand.
// Returns null when the phrase is not a recognised control intent, so it can fall through to navigation or the tutor.
const clean=(text:string)=>text.normalize('NFKC').toLowerCase().replace(/[.,!?;:।]+/g,' ').replace(/\s+/g,' ').trim();

const SWITCH=/\b(switch|swich|sw|s ?\d)\b|स्विच/;
const OPEN=/\b(open|kholo|khol do|khol|off|band|bandh|hatao|disconnect|break)\b|खोलो|खोल|बंद|ऑफ/;
const CLOSE=/\b(close|on|chalu|chaalu|lagao|dabao|press|connect|jodo|band kar ?ke circuit poora)\b|चालू|ऑन|दबाओ|लगाओ/;
const POWER=/\b(power|supply|bijli|current|mains|battery)\b|बिजली|सप्लाई|पावर/;

function switchId(text:string){
  const id=text.match(/\b(?:s|switch|sw) ?(\d)\b/);if(id)return ` s${id[1]}`;
  const letter=text.match(/\b(?:switch|sw) (a|b)\b/);if(letter)return letter[1]==='a'?' s1':' s2';
  if(/\b(pehla|pahla|first|one)\b|पहला/.test(text))return ' s1';
  if(/\b(dusra|doosra|second|two)\b|दूसरा/.test(text))return ' s2';
  return '';
}

export function canonicalIntent(raw:string):string|null{
  const text=clean(raw);
  if(!text)return null;
  if(/^(haan|ha|haa|yes|ok|okay|theek hai|thik hai|confirm|confirm karo|kar do|done)$|^हाँ$|^हां$|^ठीक है$/.test(text))return 'confirm';
  if(/^(cancel|ruko|rehne do|chhodo|no)$|^रुको$/.test(text))return 'cancel';
  if(SWITCH.test(text)){
    const open=OPEN.test(text),close=CLOSE.test(text);
    // "band karo" alone means switch off for an electrician; "on/chalu" means closed (lamp on).
    if(open&&!/\b(on|chalu|chaalu)\b|चालू|ऑन/.test(text))return `switch open${switchId(text)}`;
    if(close)return `switch close${switchId(text)}`;
    return `switch toggle${switchId(text)}`;
  }
  if(POWER.test(text)){
    if(/\b(on|chalu|chaalu|do|de do|start|energise|energize)\b|चालू|ऑन|दो/.test(text))return 'power on';
    if(/\b(off|band|bandh|kato|cut|isolate|hatao)\b|बंद|ऑफ|काटो/.test(text))return 'power off';
  }
  if(/\b(light|lamp|bulb|batti)\b|बत्ती|बल्ब/.test(text)){
    if(/\b(jalao|on|chalu|jala do)\b|जलाओ|चालू/.test(text))return 'switch close';
    if(/\b(bujhao|off|band|bujha do)\b|बुझाओ|बंद/.test(text))return 'switch open';
  }
  if(/\b(voltage|meter|reading)\b.*\b(napo|naapo|padho|check|batao|read|measure)\b|वोल्टेज/.test(text))return 'read meter';
  const add=text.match(/\b(lamp|bulb|battery|resistor|switch|motor|mcb|breaker|transformer)\b.*\b(lagao|jodo|add|daalo|rakho)\b|^(?:add|place) (?:an? )?(lamp|bulb|battery|resistor|motor|mcb|transformer)$/);
  if(add){const part=(add[1]||add[3]);return `add ${part==='bulb'?'lamp':part}`;}
  return null;
}

export function isQuestion(raw:string){
  const text=clean(raw);
  return /\?$/.test(raw.trim())||/^(why|what|how|when|where|which|who|explain|tell me|can you|is it|kya|kyu|kyun|kyon|kaise|kaun|kab|kahan|batao|samjhao|matlab)\b|^(क्या|क्यों|कैसे|कौन|बताओ|समझाओ)/.test(text)||/\b(kyu|kyun|kya hai|kaise|samjhao|batao)\b|क्यों|कैसे/.test(text);
}
