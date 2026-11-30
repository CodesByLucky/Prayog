import {describe,expect,it} from 'vitest';
import {allLessons} from './catalog';
import {getTeachingLesson} from './curriculum';
import {supportedModes,terminalIds} from './wiring';
import {sceneTerminals} from './sceneLayout';
import {learningPercent,type LearningRecord} from './learning';

describe('classroom catalog',()=>{
  it('provides a unique, complete teaching path for each lesson',()=>{
    expect(allLessons.length).toBeGreaterThanOrEqual(169);
    expect(new Set(allLessons.map(l=>l.id)).size).toBe(allLessons.length);
    for(const lesson of allLessons){
      const content=getTeachingLesson(lesson);
      expect(content.overview.length,lesson.id).toBeGreaterThan(40);
      expect(content.jobScenario.length,lesson.id).toBeGreaterThan(40);
      expect(content.equipment.length,lesson.id).toBeGreaterThanOrEqual(2);
      expect(content.concepts.length,lesson.id).toBeGreaterThanOrEqual(2);
      expect(content.practical.length,lesson.id).toBeGreaterThanOrEqual(3);
      for(const step of content.practical)expect(step.expected.trim(),lesson.id).toBeTruthy();
    }
  });
  it('gives every live lesson matching editable 3D terminals',()=>{
    const live=allLessons.filter(l=>l.kind!=='procedure').map(l=>l.id);
    expect([...supportedModes].sort()).toEqual(live.sort());
    for(const mode of supportedModes){
      expect(Object.keys(sceneTerminals(mode)).sort(),mode).toEqual(terminalIds(mode).sort());
    }
  });
  it('scores evidence for the actual steps and requires review to reach 100%',()=>{
    const record:LearningRecord={phase:'practice',understood:true,quizPassed:false,updatedAt:'',evidence:{0:'A clear observation.',1:'  ',2:'A second observation.',99:'Old step no longer in this lesson.'}};
    expect(learningPercent(record,3)).toBe(60);
    record.evidence[1]='A third observation.';
    expect(learningPercent(record,3)).toBe(80);
    expect(learningPercent({...record,quizPassed:true},3)).toBe(100);
  });
});
