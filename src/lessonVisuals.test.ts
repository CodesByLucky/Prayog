import {describe,expect,it} from 'vitest';
import {modules} from './data';
import {advancedLessons} from './curriculum';
import {lessonVisuals} from './lessonVisualsData';

describe('curated lesson illustrations',()=>{
  it('provides distinct, explained illustrations for every published lesson',()=>{
    for(const lesson of [...modules.flatMap(m=>m.lessons),...advancedLessons]){
      const panels=lessonVisuals[lesson.id];
      expect(panels,lesson.id).toBeDefined();
      expect(panels.length,lesson.id).toBeGreaterThanOrEqual(2);
      expect(new Set(panels.map(p=>p.title)).size,lesson.id).toBe(panels.length);
      for(const p of panels){expect(p.title.length).toBeGreaterThan(8);expect(p.caption.length).toBeGreaterThan(35);expect(Number.isInteger(p.variant)).toBe(true);}
    }
  });
  it('distinguishes first-module inspection visuals from generic circuit diagrams',()=>{
    expect(lessonVisuals.isolation.every(p=>p.kind==='isolation')).toBe(true);
    expect(lessonVisuals.workmanship.every(p=>p.kind==='termination')).toBe(true);
    expect(lessonVisuals.isolation[1].caption).toContain('verification');
    expect(lessonVisuals.workmanship[1].caption).toContain('continuity');
  });
});
