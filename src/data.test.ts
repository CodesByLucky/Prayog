import { describe, expect, it } from 'vitest';
import { answerQuestion, modules } from './data';

const lessons = modules.flatMap(module => module.lessons);

describe('curriculum content integrity', () => {
  it('covers the agreed groups and keeps lesson identifiers unique', () => {
    expect(modules).toHaveLength(24);
    expect(lessons.length).toBeGreaterThanOrEqual(56);
    expect(new Set(modules.map(module => module.id)).size).toBe(modules.length);
    expect(new Set(lessons.map(lesson => lesson.id)).size).toBe(lessons.length);
    expect(modules.every(module => module.lessons.length > 0 && [1, 2].includes(module.year))).toBe(true);
  });

  it.each(lessons.map(lesson => [lesson.id, lesson] as const))('%s has a playable, bounded exercise', (_id, lesson) => {
    expect(lesson.title.trim()).not.toBe('');
    expect(lesson.description.trim()).not.toBe('');
    expect(lesson.objectives.length).toBeGreaterThan(0);
    expect(lesson.objectives.every(value => value.trim().length > 0)).toBe(true);
    expect(lesson.steps.length).toBeGreaterThan(0);
    expect(lesson.steps.every(value => value.trim().length > 0)).toBe(true);
    expect(lesson.question.trim()).not.toBe('');
    expect(lesson.options.length).toBeGreaterThanOrEqual(2);
    expect(new Set(lesson.options).size).toBe(lesson.options.length);
    expect(Number.isInteger(lesson.answer)).toBe(true);
    expect(lesson.answer).toBeGreaterThanOrEqual(0);
    expect(lesson.answer).toBeLessThan(lesson.options.length);
    expect(lesson.explanation.trim()).not.toBe('');
    expect(lesson.limitation.trim()).not.toBe('');
    expect(lesson.duration).toBeGreaterThan(0);
  });

  it('does not label authored procedure scenarios as electrical simulations', () => {
    expect(lessons.filter(lesson => lesson.kind !== 'procedure').map(lesson => lesson.id))
      .toEqual(['series', 'parallel', 'two-way', 'dol', 'reverse', 'star-delta']);
    for (const lesson of lessons.filter(lesson => lesson.kind === 'procedure')) {
      expect(lesson.limitation).toMatch(/not an electrical simulation|conceptual|supplied|scenario|illustrat|records|calculation|exercise|authored/i);
    }
  });
});

describe('authored tutor intent routing', () => {
  it.each([
    ['holding contact kya hai', 'holding contact'],
    ['होल्डिंग कांटेक्ट क्या है', 'holding contact'],
    ['सीरीज सर्किट समझाओ', 'same current'],
    ['पैरेलल कनेक्शन', 'same voltage'],
    ['star delta kaise kaam karta hai', 'star-delta starter'],
    ['अर्थिंग क्यों जरूरी है', 'Protective earthing'],
    ['What does overload mean?', 'sustained excessive'],
    ['Explain two way lighting', 'traveller'],
    ['What is power factor?', 'real power'],
    ['What is motor slip?', 'synchronous speed'],
  ])('recognises %s', (question, fragment) => {
    expect(answerQuestion(question, 'dol')).toContain(fragment);
  });

  it.each([
    ['What is the current now?', 'current model reading'],
    ['वोल्टेज अभी कितना है', 'current model reading'],
    ['Can I bypass the overload?', 'Do not bypass'],
  ])('does not invent live observations or bypass instructions for %s', (question, fragment) => {
    expect(answerQuestion(question, 'dol')).toContain(fragment);
  });

  it.each([
    ['Explain series batteries', 'ampere-hour capacity'],
    ['Explain parallel transformers', 'impedance compatibility'],
    ['What is reverse bias in a diode?', 'reverse-biased'],
    ['Why check alternators before parallel operation?', 'phase relationship'],
    ['Explain meter calibration', 'reference uncertainty'],
  ])('prefers the specific equipment concept for %s', (question, fragment) => {
    expect(answerQuestion(question, 'series')).toContain(fragment);
  });

  it('uses the selected lesson only for explicit contextual questions', () => {
    expect(answerQuestion('Explain this lesson', 'efficiency')).toContain('80%');
    expect(answerQuestion('Why?', 'EFFICIENCY')).toContain('80%');
    expect(answerQuestion('Why is the sky blue?', 'efficiency')).toContain('do not have a reliable');
  });

  it.each(['Explain calibration-free cloud deployment', 'What are drive parameters?', 'What is a threshold?', 'Tell me about startups'])('does not mistake substrings for another intent: %s', question => {
    // Each query must not accidentally become transformer, meter, holding or UPS advice.
    const response = answerQuestion(question, '');
    expect(response).not.toContain('ideal transformer');
    expect(response).not.toContain('Choose the quantity first');
    expect(response).not.toContain('A holding contact');
    expect(response).not.toContain('Backup-power diagnosis');
  });

  it('gives a usable empty-input response and an honest unsupported fallback', () => {
    expect(answerQuestion('   ', '')).toContain('Ask about');
    expect(answerQuestion('quantum tunnelling', '')).toContain('do not have a reliable');
  });
});
