import { describe, it, expect } from 'vitest';
import { importFromText, CSV_TEMPLATE, parseCSV } from '../src/game/io';

describe('question import', () => {
  it('parses the CSV template including letter answers and quoted commas', () => {
    const { questions, errors } = importFromText(CSV_TEMPLATE, 'q.csv');
    expect(errors).toEqual([]);
    expect(questions).toHaveLength(2);
    expect(questions[0]).toMatchObject({ category: 'force', difficulty: 'easy', type: 'mc', answer: 'newton' });
    expect(questions[1]).toMatchObject({ category: 'laws', difficulty: 'moderate', type: 'calc', timeLimit: 40 });
    expect(questions[1].options).toContain(questions[1].answer);
  });
  it('handles quotes, embedded newlines and category names', () => {
    const rows = parseCSV('a,"b, ""c""\nd",e\r\n1,2,3');
    expect(rows).toEqual([['a', 'b, "c"\nd', 'e'], ['1', '2', '3']]);
    const { questions } = importFromText('question,category,difficulty,options,answer\n"Define inertia.",Newton\'s First Law,hard,"resistance to change in motion|a force|speed",resistance to change in motion', 'x.csv');
    expect(questions[0]).toMatchObject({ category: 'firstlaw', difficulty: 'hard', type: 'mc', answer: 'resistance to change in motion' });
  });
  it('imports JSON and reports bad rows', () => {
    const json = JSON.stringify([
      { text: 'True or false: force is a vector.', category: '3-1', type: 'tf', answer: 'True' },
      { text: '', category: 'force', answer: 'x' },
      { text: 'Q', category: 'astrology', answer: 'x' },
      { text: 'Open question', category: 'everyday', answer: 'x' },
    ]);
    const { questions, errors } = importFromText(json, 'q.json');
    expect(questions).toHaveLength(1);
    expect(questions[0].options).toEqual(['True', 'False']);
    expect(errors).toHaveLength(3);
    expect(errors[2]).toMatch(/options/);
  });
});
