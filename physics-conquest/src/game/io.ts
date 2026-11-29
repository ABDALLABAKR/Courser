import type { CategoryId, Difficulty, GameState, Question, QuestionType } from '../types';
import { CATEGORIES } from '../data/categories';
import { ownedBy } from './reducer';

/** RFC-4180-ish CSV parser (quotes, escaped quotes, newlines inside quotes). */
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCSV = (rows: unknown[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\n');

function normCategory(v: string): CategoryId | null {
  const s = v.trim().toLowerCase();
  const c = CATEGORIES.find((c) => c.id === s || c.section === s || c.name.toLowerCase() === s || c.name.toLowerCase().startsWith(s));
  if (c) return c.id;
  const alias: Record<string, CategoryId> = {
    displacement: 'motion', velocity: 'motion', speed: 'motion', 'one dimension': 'motion', acceleration: 'acceleration',
    'free fall': 'freefall', freefall: 'freefall', falling: 'freefall', gravity: 'freefall', operation: 'vectorops',
    component: 'vectorops', resultant: 'vectorops', scalar: 'vectors', vector: 'vectors', 'first law': 'firstlaw',
    inertia: 'firstlaw', equilibrium: 'firstlaw', 'second law': 'laws', 'third law': 'laws', weight: 'everyday',
    normal: 'everyday', friction: 'everyday', 'changes in motion': 'force', force: 'force', newton: 'laws',
  };
  for (const [k, id] of Object.entries(alias)) if (s.includes(k)) return id;
  return null;
}
function normDifficulty(v: string): Difficulty {
  const s = v.trim().toLowerCase();
  if (s.startsWith('h') || s === '3') return 'hard';
  if (s.startsWith('m') || s === '2') return 'moderate';
  return 'easy';
}
function normType(v: string, hasOptions: boolean): QuestionType {
  const s = v.trim().toLowerCase();
  if (s.startsWith('t')) return 'tf';
  if (s.startsWith('m')) return 'mc';
  if (s.startsWith('c')) return 'calc';
  if (s.startsWith('s')) return 'short';
  return hasOptions ? 'mc' : 'short';
}

/** Resolves an answer given as a letter (A–D) to the option text. */
function resolveAnswer(answer: string, options?: string[]): string {
  const a = answer.trim();
  if (options && /^[A-Fa-f]$/.test(a)) {
    const i = a.toUpperCase().charCodeAt(0) - 65;
    if (options[i]) return options[i];
  }
  return a;
}

export interface ImportResult { questions: Question[]; errors: string[] }

export function importFromText(text: string, filename: string): ImportResult {
  const errors: string[] = [];
  const questions: Question[] = [];
  const add = (raw: Record<string, unknown>, where: string) => {
    const text = String(raw.text ?? raw.question ?? '').trim();
    const category = normCategory(String(raw.category ?? ''));
    let options: string[] | undefined = Array.isArray(raw.options)
      ? (raw.options as unknown[]).map(String).filter(Boolean)
      : typeof raw.options === 'string' && raw.options.trim()
        ? raw.options.split('|').map((x) => x.trim()).filter(Boolean)
        : undefined;
    const type = normType(String(raw.type ?? ''), !!options?.length);
    if (type === 'tf' && !options?.length) options = ['True', 'False'];
    const answer = resolveAnswer(String(raw.answer ?? ''), options);
    if (!text) return errors.push(`${where}: missing question text`);
    if (!category) return errors.push(`${where}: unknown category "${raw.category}"`);
    if (!answer) return errors.push(`${where}: missing answer`);
    if ((options?.length ?? 0) < 2) return errors.push(`${where}: needs at least 2 answer options (A|B|C|D) so it can be marked automatically`);
    if (!options!.includes(answer)) return errors.push(`${where}: the answer must match one of the options (or be its letter)`);
    const tl = Number(raw.timeLimit ?? raw.time ?? 0);
    questions.push({
      id: '', text, category, type, options: options?.length ? options : undefined, answer,
      difficulty: normDifficulty(String(raw.difficulty ?? 'easy')),
      explanation: raw.explanation ? String(raw.explanation) : undefined,
      image: raw.image ? String(raw.image) : undefined,
      timeLimit: tl > 0 ? tl : undefined,
    });
  };
  if (filename.toLowerCase().endsWith('.json') || text.trim().startsWith('[') || text.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : parsed.questions;
      if (!Array.isArray(arr)) throw new Error('Expected an array of questions');
      arr.forEach((r: Record<string, unknown>, i: number) => add(r, `Item ${i + 1}`));
    } catch (e) {
      errors.push(`Invalid JSON: ${(e as Error).message}`);
    }
  } else {
    const rows = parseCSV(text);
    if (!rows.length) return { questions, errors: ['Empty file'] };
    const header = rows[0].map((h) => h.trim().toLowerCase());
    const known = ['text', 'question', 'category', 'answer'];
    const hasHeader = header.some((h) => known.includes(h));
    const cols = hasHeader ? header : ['text', 'category', 'difficulty', 'type', 'options', 'answer', 'explanation', 'image', 'timelimit'];
    rows.slice(hasHeader ? 1 : 0).forEach((r, i) => {
      const obj: Record<string, unknown> = {};
      cols.forEach((c, j) => (obj[c === 'timelimit' ? 'timeLimit' : c] = r[j]));
      add(obj, `Row ${i + (hasHeader ? 2 : 1)}`);
    });
  }
  return { questions, errors };
}

export const CSV_TEMPLATE = toCSV([
  ['text', 'category', 'difficulty', 'type', 'options', 'answer', 'explanation', 'image', 'timeLimit'],
  ['What is the SI unit of force?', 'force', 'easy', 'mc', 'joule|newton|watt|pascal', 'B', 'Named after Isaac Newton', '', ''],
  ['A net force of $10\\ \\text{N}$ acts on a $5\\ \\text{kg}$ cart. What is its acceleration?', 'laws', 'moderate', 'calc', '$2\\ \\text{m/s}^2$|$50\\ \\text{m/s}^2$|$0.5\\ \\text{m/s}^2$|$15\\ \\text{m/s}^2$', 'A', '$a = F/m$', '', '40'],
]);

export function download(filename: string, content: string, type = 'text/plain') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function resultsRows(s: GameState) {
  const order = s.phase === 'results' ? s.ranking : [0, 1, 2, 3];
  return order.map((i, rank) => {
    const t = s.teams[i];
    return {
      rank: rank + 1, team: t.name, territories: ownedBy(s, i), correct: t.correct, attempted: t.attempted,
      accuracy: t.attempted ? Math.round((t.correct / t.attempted) * 100) : 0, hardCorrect: t.hardCorrect, energy: t.energy,
    };
  });
}

export function resultsCSV(s: GameState): string {
  const rows = resultsRows(s);
  return toCSV([
    ['Rank', 'Team', 'Territories', 'Correct', 'Attempted', 'Accuracy %', 'Hard correct', 'Energy'],
    ...rows.map((r) => [r.rank, r.team, r.territories, r.correct, r.attempted, r.accuracy, r.hardCorrect, r.energy]),
  ]);
}

/** Copies text to the clipboard (works where file downloads are blocked). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* ignore */ }
    ta.remove();
    return ok;
  }
}

export function exportResults(s: GameState, format: 'csv' | 'json') {
  const rows = resultsRows(s);
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  if (format === 'json') {
    download(`physics-conquest-results-${stamp}.json`, JSON.stringify({
      date: new Date().toISOString(),
      winner: s.winner != null ? s.teams[s.winner].name : null,
      standings: rows,
      turns: s.regularTurns,
      showdowns: s.showdownsHeld,
      log: [...s.log].reverse().map((l) => ({ time: new Date(l.t).toLocaleTimeString(), event: l.text })),
    }, null, 2), 'application/json');
  } else {
    download(`physics-conquest-results-${stamp}.csv`, toCSV([
      ['Rank', 'Team', 'Territories', 'Correct', 'Attempted', 'Accuracy %', 'Hard correct', 'Energy'],
      ...rows.map((r) => [r.rank, r.team, r.territories, r.correct, r.attempted, r.accuracy, r.hardCorrect, r.energy]),
    ]), 'text/csv');
  }
}
