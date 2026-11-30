import { describe, expect, it } from 'vitest';
import { applyAction, initialState, parseCommand, simulate } from './engine';
import type { CircuitMode, SimState } from './types';

const powered = (mode: CircuitMode) => applyAction(initialState(mode), 'power');

describe('declared resistive circuit models', () => {
  it('calculates total series current and voltage across each lamp', () => {
    const value = simulate(powered('series'));
    expect(value.current).toBeCloseTo(0.1); expect(value.lampVoltage).toBe(6);
  });
  it('calculates parallel supply current and preserves the healthy branch on lamp failure', () => {
    const state = powered('parallel');
    expect(simulate(state).current).toBeCloseTo(0.4);
    const fault = simulate({ ...state, fault: 'lamp' });
    expect(fault.current).toBeCloseTo(0.2); expect(fault.lampVoltage).toBe(12); expect(fault.running).toBe(true);
  });
  it('opens both series lamps when one fails and isolates all readings without power', () => {
    expect(simulate({ ...powered('series'), fault: 'lamp' }).current).toBe(0);
    expect(simulate(initialState('parallel')).running).toBe(false);
  });
  it('rejects invalid electrical parameters instead of creating infinite readings', () => {
    expect(simulate({ ...powered('series'), resistance: 0 }).stage).toBe('Invalid parameters');
    expect(simulate({ ...powered('parallel'), voltage: NaN }).current).toBe(0);
  });
  it('toggles a two-way lamp from either switching location', () => {
    const a = powered('two-way'); expect(simulate(a).running).toBe(true);
    const b = applyAction(a, 'switch-a'); expect(simulate(b).running).toBe(false);
    expect(simulate(applyAction(b, 'switch-b')).running).toBe(true);
  });
  it('permits restoring a wire only after isolation', () => {
    const state: SimState = { ...powered('series'), fault: 'wire' };
    expect(applyAction(state, 'connect')).toEqual(state);
    const repaired = applyAction(applyAction(state, 'power'), 'connect');
    expect(repaired.fault).toBe('none'); expect(repaired.power).toBe(false);
  });
});

describe('motor control and interlocks', () => {
  it('holds after Start release and stops without automatic restart', () => {
    const pressed = applyAction(powered('dol'), 'start');
    const released = applyAction(pressed, 'start');
    expect(released.start).toBe(false); expect(simulate(released).running).toBe(true);
    expect(simulate(applyAction(released, 'stop')).running).toBe(false);
    expect(simulate(applyAction(applyAction(released, 'power'), 'power')).running).toBe(false);
  });
  it('exposes a failed holding contact on release of Start', () => {
    const state: SimState = { ...powered('dol'), fault: 'holding' };
    const pressed = applyAction(state, 'start');
    expect(simulate(pressed).running).toBe(true);
    expect(simulate(applyAction(pressed, 'start')).running).toBe(false);
  });
  it('blocks a live direction change and allows it once stopped', () => {
    const running = applyAction(powered('reverse'), 'start');
    expect(applyAction(running, 'reverse').direction).toBe('forward');
    const stopped = applyAction(running, 'stop');
    expect(applyAction(stopped, 'reverse').direction).toBe('reverse');
  });
  it('trips immediately, blocks restart and requires isolation for overload reset', () => {
    const tripped = applyAction(applyAction(powered('dol'), 'start'), 'overload');
    expect(simulate(tripped).running).toBe(false);
    expect(applyAction(tripped, 'start')).toEqual(tripped);
    expect(applyAction(tripped, 'overload')).toEqual(tripped);
    const reset = applyAction(applyAction(tripped, 'power'), 'overload');
    expect(reset.overload).toBe(false);
    expect(simulate(applyAction(reset, 'power')).running).toBe(false);
  });
  it('separates star and delta with a dead interval', () => {
    const state = applyAction(powered('star-delta'), 'start');
    expect(simulate({ ...state, elapsed: 4.99 }).stage).toBe('Star');
    expect(simulate({ ...state, elapsed: 5.1 }).stage).toBe('Transition');
    expect(simulate({ ...state, elapsed: 5.1 }).running).toBe(false);
    expect(simulate({ ...state, elapsed: 5.5 }).stage).toBe('Delta');
  });
  it('does not claim measured motor current', () => {
    expect(simulate(applyAction(powered('dol'), 'start')).message).toContain('not modelled');
  });
});

describe('multilingual command interpretation', () => {
  it.each(['Press Start', 'start button dabao', 'स्टार्ट दबाओ'])('parses %s', (text) => {
    expect(parseCommand(text).action).toBe('start');
  });
  it.each(['Battery ka voltage check karo', 'वोल्टेज मापो', 'Measure current'])('parses measurement %s', text => {
    expect(parseCommand(text).action).toBe('measure');
  });
  it('resolves explicit switch identity but clarifies missing or multiple identities', () => {
    expect(parseCommand('switch A kholo').action).toBe('switch-a');
    expect(parseCommand('दूसरा स्विच खोलो').action).toBe('switch-b');
    expect(parseCommand('switch kholo').action).toBeUndefined();
    expect(parseCommand('switch A B').action).toBeUndefined();
  });
  it('refuses negation, compound actions and unsupported measurements', () => {
    for (const text of ['do not start', 'start mat karo', 'स्टार्ट मत करो', 'start and stop', 'check continuity', 'connect terminal A1']) {
      expect(parseCommand(text).action).toBeUndefined();
    }
  });
  it('returns a helpful message for empty and unsupported input', () => {
    expect(parseCommand('').action).toBeUndefined();
    expect(parseCommand('calibrate my transformer')).toHaveProperty('message');
    expect(parseCommand('calibrate my transformer').action).toBeUndefined();
  });
});
