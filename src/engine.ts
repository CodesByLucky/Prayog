import type { CircuitMode, CommandResult, LabAction, SimResult, SimState } from './types';

const controls = new Set<CircuitMode>(['dol', 'reverse', 'star-delta', 'jog', 'sequence', 'tank']);
const isControl = (state: SimState) => controls.has(state.mode);

export function initialState(mode: CircuitMode): SimState {
  return { mode, power: false, start: false, stop: false, overload: false,
    holding: false, direction: 'forward', elapsed: 0, switchA: true,
    switchB: mode!=='tank', fault: 'none', voltage: 12, resistance: 60 };
}

/** Fixed, declared circuit topologies. This is not an arbitrary-network solver. */
export function simulate(state: SimState): SimResult {
  const empty: SimResult = { running: false, current: 0, lampVoltage: 0,
    contactor: false, stage: 'Off', message: 'Supply isolated. Wiring changes are permitted.' };
  if (!state.power) return empty;
  if (isControl(state)) {
    const available = !state.stop && !state.overload && state.fault !== 'wire';
    const energised = available && (state.start || (state.holding && state.fault !== 'holding'));
    let stage = 'Ready';
    let message = 'Press Start to energise the contactor.';
    if (state.overload) { stage = 'Tripped'; message = 'Overload contact is open. Isolate and reset before restarting.'; }
    else if (state.fault === 'wire') { stage = 'Open circuit'; message = 'An open control wire prevents the coil from energising.'; }
    else if (state.stop) { stage = 'Stopped'; message = 'Stop opened the control circuit. A new Start command is required.'; }
    else if (energised) {
      if (state.mode === 'star-delta') {
        // A short break-before-make interval makes the interlock visible.
        stage = state.elapsed < 5 ? 'Star' : state.elapsed < 5.5 ? 'Transition' : 'Delta';
        message = stage === 'Transition' ? 'Star is open; delta waits for the interlocked changeover interval.' : `${stage} contactor selected. The opposite contactor remains open.`;
      } else {
        stage = state.mode === 'reverse' ? (state.direction === 'forward' ? 'Forward' : 'Reverse') : 'Running';
        message = state.fault === 'holding' ? 'Start is held. The failed holding contact cannot sustain the coil after release.' : 'The contactor is energised; its auxiliary contact maintains the holding circuit.';
      }
    } else if (state.fault === 'holding') message = 'The holding circuit is open. Press Start, then release it to observe the fault.';
    return { ...empty, running: energised && stage !== 'Transition', contactor: energised,
      stage, message: `${message} Motor current and speed are not modelled.` };
  }
  if (!Number.isFinite(state.voltage) || !Number.isFinite(state.resistance) || state.voltage <= 0 || state.resistance <= 0) {
    return { ...empty, stage: 'Invalid parameters', message: 'Use a finite positive DC voltage and lamp resistance.' };
  }
  if (state.fault === 'wire') return { ...empty, stage: 'Open circuit', message: 'The upstream wire is open. No lamp current flows.' };
  if (state.mode === 'two-way' && state.switchA !== state.switchB) {
    return { ...empty, stage: 'Open path', message: 'The switches select different travellers. The lamp circuit is open.' };
  }
  if (state.fault === 'lamp' && state.mode !== 'parallel') {
    return { ...empty, stage: 'Failed lamp', message: 'A lamp filament is open, interrupting the series path.' };
  }
  const count = state.mode === 'series' ? 2 : 1;
  const lampVoltage = state.voltage / count;
  const current = state.mode === 'parallel'
    ? state.voltage / state.resistance * (state.fault === 'lamp' ? 1 : 2)
    : state.voltage / (state.resistance * count);
  return { running: true, current, lampVoltage, contactor: false, stage: 'Conducting',
    message: state.mode === 'parallel' && state.fault === 'lamp'
      ? 'One lamp is open. The healthy branch still receives the full supply; total current is halved.'
      : 'Ideal DC model: identical fixed-resistance lamps. Current is total supply current; voltage is across a healthy lamp.' };
}

export function applyAction(state: SimState, action: LabAction): SimState {
  const next = { ...state };
  switch (action) {
    case 'reset': return initialState(state.mode);
    case 'power':
      next.power = !state.power;
      next.start = false; next.holding = false; next.stop = false; next.elapsed = 0;
      return next;
    case 'measure': return state;
    case 'connect':
      if (state.power) return state;
      // The exercise only supports restoring the declared open-wire fault.
      return state.fault === 'wire' ? { ...state, fault: 'none' } : state;
    case 'switch-a': return (state.mode === 'two-way'||state.mode === 'tank') ? { ...state, switchA: !state.switchA } : state;
    case 'switch-b': return (state.mode === 'two-way'||state.mode === 'tank') ? { ...state, switchB: !state.switchB } : state;
    case 'reverse':
      if (state.mode !== 'reverse' || simulate(state).contactor) return state;
      return { ...state, direction: state.direction === 'forward' ? 'reverse' : 'forward' };
    case 'start':
      if (!isControl(state) || !state.power || state.overload || state.fault === 'wire') return state;
      next.start = !state.start;
      next.stop = false;
      next.holding = state.fault !== 'holding';
      if (!simulate(state).contactor || (!next.start && !next.holding)) next.elapsed = 0;
      return next;
    case 'stop':
      return isControl(state) ? { ...state, start: false, holding: false, stop: true, elapsed: 0 } : state;
    case 'overload':
      if (!isControl(state)) return state;
      if (state.overload && state.power) return state;
      return { ...state, overload: !state.overload, start: false, holding: false, elapsed: 0 };
    case 'fault': {
      const faults: SimState['fault'][] = state.mode==='jog' ? ['none','wire'] : isControl(state) ? ['none', 'wire', 'holding'] : ['none', 'wire', 'lamp'];
      const fault = faults[(faults.indexOf(state.fault) + 1) % faults.length];
      return { ...state, fault, holding: false, start: false, elapsed: 0 };
    }
  }
}

/** Parse only supported operations. Confirmation is required before execution. */
export function parseCommand(text: string): CommandResult {
  const input = text.normalize('NFKC').toLowerCase().replace(/[.,!?;:]/g, ' ').replace(/\s+/g, ' ').trim();
  const result = (action: LabAction, message: string): CommandResult => ({ action, message });
  if (!input) return { message: 'Speak or type one action, for example “Press Start”.' };
  // Do not turn a negated command into the operation it forbids.
  if (/\b(don't|dont|not|never|mat|nahi|nahin)\b|मत|नहीं/.test(input))
    return { message: 'No action selected. Please state the single action you want to perform.' };
  if (/\b(and|then|aur|phir)\b|और|फिर/.test(input))
    return { message: 'Please give one action at a time so each change can be reviewed.' };
  if (/\b(reset|restart exercise|shuru se)\b|रीसेट|दोबारा शुरू/.test(input)) return result('reset', 'Reset this exercise to its initial, isolated state?');
  if (/\b(overload|trip|over load)\b|ओवरलोड/.test(input)) return result('overload', 'Operate the simulated overload? A tripped overload can only be reset with power isolated.');
  if (/\b(reverse|direction|ulta|ulti)\b|उल्टा|दिशा/.test(input)) return result('reverse', 'Change direction? The motor contactor must be off.');
  if (/\b(voltage|current|measure|reading|multimeter|voltmeter|napo|naapo|check voltage)\b|वोल्टेज|धारा|माप/.test(input))
    return result('measure', 'Show the supported readings for this circuit? Motor electrical readings are not modelled.');
  if (/\b(continuity|resistance|ohm|insulation)\b|कंटिन्यूटी|प्रतिरोध/.test(input))
    return { message: 'This command does not yet support continuity, insulation or resistance testing. No instrument action was applied.' };
  if (/\b(connect|wire|jodo|jod|repair)\b|जोड़|जोड़/.test(input)) {
    if (/\b(a\d|b\d|terminal|parallel|series|lamp)\b|टर्मिनल/.test(input))
      return { message: 'Custom terminal wiring is not supported by this exercise. Use the declared circuit layout.' };
    return result('connect', 'Restore the open-wire connection in this exercise? Isolate the supply first.');
  }
  if (/\b(switch|स्विच)\b|स्विच/.test(input)) {
    const a = /\b(a|s1|one|1|pehla)\b|पहला|एक/.test(input);
    const b = /\b(b|s2|two|2|dusra|doosra)\b|दूसरा|दो/.test(input);
    if (a === b) return { message: 'Which switch do you mean: A (S1) or B (S2)? Choose one.' };
    return result(a ? 'switch-a' : 'switch-b', `Toggle switch ${a ? 'A' : 'B'}? Review its current position before confirming.`);
  }
  if (/\b(stop|band|roko|ruk|off motor)\b|बंद|रोको/.test(input) && !/\b(power|supply|bijli)\b|सप्लाई|बिजली/.test(input))
    return result('stop', 'Press Stop and release the motor holding circuit?');
  if (/\b(start|jog|chalu|chalao|release start)\b|स्टार्ट|चालू/.test(input) && !/\b(power|supply|bijli)\b|सप्लाई|बिजली|आपूर्ति/.test(input))
    return result('start', 'Press or release Start, according to its current button state?');
  if (/\b(power|supply|bijli|isolate)\b|सप्लाई|बिजली|आपूर्ति/.test(input))
    return result('power', 'Toggle the simulated supply? Review whether it is currently on or isolated.');
  if (/\b(fault|kharabi)\b|खराबी/.test(input)) return result('fault', 'Change to the next supported fault scenario?');
  return { message: 'I could not identify a supported action. Try “Press Start”, “Measure voltage” or “Switch A”, or use the controls.' };
}
