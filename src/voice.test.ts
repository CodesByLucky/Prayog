import {describe,it,expect} from 'vitest';
import {initialState} from './engine';
import {resolveVoice} from './voice';

describe('confirmed voice intent',()=>{
  it('does not energise an already isolated supply when asked to turn off',()=>{
    expect(resolveVoice('power off',initialState('dol')).action).toBeUndefined();
    expect(resolveVoice('isolate supply',{...initialState('dol'),power:true})).toMatchObject({action:'power',desiredPower:false});
  });
  it('keeps explicit on requests idempotent',()=>{
    expect(resolveVoice('power on',{...initialState('dol'),power:true}).action).toBeUndefined();
    expect(resolveVoice('supply chalu karo',initialState('dol'))).toMatchObject({action:'power',desiredPower:true});
  });
  it('does not turn a release request into a press',()=>{
    expect(resolveVoice('release Start',initialState('dol')).action).toBeUndefined();
    expect(resolveVoice('release Start',{...initialState('dol'),start:true})).toMatchObject({action:'start',desiredStart:false});
  });
  it('carries measurement intent independently of previous meter selection',()=>{
    expect(resolveVoice('measure current',initialState('series'))).toMatchObject({action:'measure',meter:'current'});
    expect(resolveVoice('voltage check karo',initialState('series'))).toMatchObject({action:'measure',meter:'voltage'});
  });
  it('does not silently measure the lamp when the battery was requested',()=>{
    expect(resolveVoice('measure battery voltage',initialState('series')).action).toBeUndefined();
  });
  it('preserves parser rejection of negation and compound commands',()=>{
    expect(resolveVoice('do not power on',initialState('dol')).action).toBeUndefined();
    expect(resolveVoice('power on and start',initialState('dol')).action).toBeUndefined();
  });
});
