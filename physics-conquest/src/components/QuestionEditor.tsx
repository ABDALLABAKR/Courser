import { useMemo, useRef, useState } from 'react';
import type { CategoryId, Difficulty, Question, QuestionType } from '../types';
import { CATEGORIES, CATEGORY_NAME, DIFFICULTY_INFO } from '../data/categories';
import { deleteQuestion, exportLibrary, importQuestions, newId, restoreBuiltIns, saveQuestion, useQuestions } from '../game/library';
import { CSV_TEMPLATE, download, importFromText } from '../game/io';
import { RichText } from './RichText';
import { getState } from '../game/store';
import { askConfirm } from './ConfirmHost';

const TYPES: { id: QuestionType; label: string }[] = [
  { id: 'mc', label: 'Multiple choice' },
  { id: 'tf', label: 'True / False' },
  { id: 'short', label: 'Short answer / definition' },
  { id: 'calc', label: 'Calculation / equation' },
];

const blank = (): Question => ({ id: newId(), text: '', category: 'units', difficulty: 'easy', type: 'mc', options: ['', '', '', ''], answer: '', custom: true });

export function QuestionEditor({ onClose }: { onClose: () => void }) {
  const questions = useQuestions();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState<CategoryId | 'all'>('all');
  const [diff, setDiff] = useState<Difficulty | 'all'>('all');
  const [draft, setDraft] = useState<Question | null>(null);
  const [msg, setMsg] = useState<{ text: string; tone: 'good' | 'bad' } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);
  const used = new Set(getState().usedQuestions);

  const list = useMemo(() => questions.filter((q) =>
    (cat === 'all' || q.category === cat) && (diff === 'all' || q.difficulty === diff) &&
    (!search || (q.text + ' ' + q.answer).toLowerCase().includes(search.toLowerCase()))), [questions, cat, diff, search]);

  const isNew = draft && !questions.some((q) => q.id === draft.id);
  const upd = (patch: Partial<Question>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  const validate = (q: Question): string | null => {
    if (!q.text.trim()) return 'Question text is required.';
    if (!q.answer.trim()) return 'Correct answer is required.';
    if (q.type === 'mc') {
      const opts = (q.options ?? []).filter((o) => o.trim());
      if (opts.length < 2) return 'Multiple choice needs at least 2 options.';
      if (!opts.includes(q.answer)) return 'Select which option is correct.';
    }
    return null;
  };

  const save = () => {
    if (!draft) return;
    const q: Question = {
      ...draft,
      options: draft.type === 'mc' ? (draft.options ?? []).filter((o) => o.trim()) : draft.type === 'tf' ? ['True', 'False'] : undefined,
      explanation: draft.explanation?.trim() || undefined,
      image: draft.image?.trim() || undefined,
      timeLimit: draft.timeLimit && draft.timeLimit > 0 ? draft.timeLimit : undefined,
    };
    const err = validate(q);
    if (err) return setMsg({ text: err, tone: 'bad' });
    saveQuestion(q);
    setDraft(q);
    setMsg({ text: 'Question saved.', tone: 'good' });
  };

  const onImport = async (f: File) => {
    const text = await f.text();
    const { questions: qs, errors } = importFromText(text, f.name);
    const n = qs.length ? importQuestions(qs) : 0;
    setMsg({ text: `Imported ${n} question${n === 1 ? '' : 's'}.${errors.length ? ` ${errors.length} skipped: ${errors.slice(0, 3).join('; ')}${errors.length > 3 ? '…' : ''}` : ''}`, tone: errors.length && !n ? 'bad' : 'good' });
  };

  const onImage = (f: File) => {
    if (f.size > 600_000) return setMsg({ text: 'Image is larger than 600 KB — please use a smaller image or an image URL.', tone: 'bad' });
    const r = new FileReader();
    r.onload = () => upd({ image: String(r.result) });
    r.readAsDataURL(f);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur max-md:p-0" onKeyDown={(e) => e.stopPropagation()}>
      <div className="flex h-full max-h-[940px] w-full max-w-[1500px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#081028] text-slate-100 shadow-2xl">
        {/* header */}
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-5 py-3">
          <div className="mr-auto">
            <div className="font-display text-[24px] font-bold tracking-[0.1em]">QUESTION EDITOR</div>
            <div className="text-[13px] text-slate-400">{questions.length} questions · use $…$ for KaTeX maths, e.g. $F = ma$ or $\frac{'{'}1{'}'}{'{'}2{'}'}mv^2$</div>
          </div>
          <input ref={fileRef} type="file" accept=".csv,.json,text/csv,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onImport(f); e.target.value = ''; }} />
          <HB onClick={() => fileRef.current?.click()}>⇧ Import CSV / JSON</HB>
          <HB onClick={() => download('physics-conquest-template.csv', CSV_TEMPLATE, 'text/csv')}>CSV template</HB>
          <HB onClick={() => download('physics-conquest-questions.json', JSON.stringify(exportLibrary(), null, 2), 'application/json')}>⇩ Export JSON</HB>
          <HB onClick={() => void askConfirm('Restore all built-in questions to their original text (custom questions are kept)?', { ok: 'Restore' }).then((ok) => ok && restoreBuiltIns())}>Restore built-ins</HB>
          <button onClick={() => { setDraft(blank()); setMsg(null); }} className="btn rounded-lg bg-sky-500 px-4 py-2 text-[14px] text-white">＋ New question</button>
          <button onClick={onClose} className="btn ml-2 h-9 w-9 rounded-lg bg-white/10" aria-label="Close editor">✕</button>
        </div>
        {msg && <div className={`px-5 py-2 text-[14px] ${msg.tone === 'good' ? 'bg-emerald-500/15 text-emerald-200' : 'bg-rose-500/15 text-rose-200'}`}>{msg.text}</div>}

        <div className="flex min-h-0 flex-1 max-md:flex-col">
          {/* list */}
          <div className="flex w-[42%] min-w-[360px] flex-col border-r border-white/10 max-md:max-h-[38%] max-md:w-full max-md:min-w-0 max-md:border-b max-md:border-r-0">
            <div className="flex flex-wrap gap-2 p-3">
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/30 px-3 py-1.5 text-[14px] outline-none focus:border-sky-400" />
              <select value={cat} onChange={(e) => setCat(e.target.value as CategoryId | 'all')} className="rounded-lg border border-white/15 bg-[#0b1330] px-2 py-1.5 text-[13px]">
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select value={diff} onChange={(e) => setDiff(e.target.value as Difficulty | 'all')} className="rounded-lg border border-white/15 bg-[#0b1330] px-2 py-1.5 text-[13px]">
                <option value="all">All levels</option>
                {(['easy', 'moderate', 'hard'] as Difficulty[]).map((d) => <option key={d} value={d}>{DIFFICULTY_INFO[d].label}</option>)}
              </select>
            </div>
            <div className="scroll-thin flex-1 overflow-y-auto px-3 pb-3">
              <div className="mb-1 text-[12px] text-slate-500">{list.length} shown</div>
              {list.map((q) => (
                <button key={q.id} onClick={() => { setDraft({ ...q, options: q.options ? [...q.options] : q.type === 'mc' ? ['', '', '', ''] : undefined }); setMsg(null); }}
                  className={`mb-1.5 block w-full rounded-lg border px-3 py-2 text-left text-[13px] transition ${draft?.id === q.id ? 'border-sky-400 bg-sky-400/10' : 'border-white/8 bg-white/[0.02] hover:bg-white/5'}`}>
                  <div className="mb-0.5 flex items-center gap-2 text-[11px]">
                    <span style={{ color: DIFFICULTY_INFO[q.difficulty].color }}>{DIFFICULTY_INFO[q.difficulty].label}</span>
                    <span className="text-slate-400">{CATEGORY_NAME[q.category]}</span>
                    {q.custom && <span className="rounded bg-violet-500/30 px-1 text-violet-200">custom</span>}
                    {used.has(q.id) && <span className="rounded bg-white/10 px-1 text-slate-300">used</span>}
                  </div>
                  <div className="line-clamp-2 text-slate-100"><RichText text={q.text} /></div>
                </button>
              ))}
            </div>
          </div>
          {/* form */}
          <div className="scroll-thin flex-1 overflow-y-auto p-5">
            {!draft ? (
              <div className="flex h-full items-center justify-center text-center text-slate-400">
                <div>
                  <div className="text-[40px]">✎</div>
                  Select a question to edit, or create a new one.<br />
                  <span className="text-[13px]">CSV columns: text, category, difficulty, type, options (A|B|C|D), answer (text or letter), explanation, image, timeLimit</span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <Field label="Question text">
                  <textarea value={draft.text} onChange={(e) => upd({ text: e.target.value })} rows={3} className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-[15px] outline-none focus:border-sky-400" />
                  {draft.text && <div className="mt-2 rounded-lg bg-white/5 p-3 text-[18px]"><RichText text={draft.text} /></div>}
                </Field>
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <Field label="Category">
                    <select value={draft.category} onChange={(e) => upd({ category: e.target.value as CategoryId })} className="w-full rounded-lg border border-white/15 bg-[#0b1330] px-2 py-2 text-[14px]">
                      {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Difficulty">
                    <select value={draft.difficulty} onChange={(e) => upd({ difficulty: e.target.value as Difficulty })} className="w-full rounded-lg border border-white/15 bg-[#0b1330] px-2 py-2 text-[14px]">
                      {(['easy', 'moderate', 'hard'] as Difficulty[]).map((d) => <option key={d} value={d}>{DIFFICULTY_INFO[d].label}</option>)}
                    </select>
                  </Field>
                  <Field label="Question type">
                    <select value={draft.type} onChange={(e) => {
                      const type = e.target.value as QuestionType;
                      upd({ type, options: type === 'mc' ? (draft.options?.length ? draft.options : ['', '', '', '']) : type === 'tf' ? ['True', 'False'] : undefined, answer: type === 'tf' ? 'True' : draft.answer });
                    }} className="w-full rounded-lg border border-white/15 bg-[#0b1330] px-2 py-2 text-[14px]">
                      {TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </select>
                  </Field>
                  <Field label="Time limit (s, blank = default)">
                    <input type="number" min={0} value={draft.timeLimit ?? ''} onChange={(e) => upd({ timeLimit: e.target.value ? Number(e.target.value) : undefined })} className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-[14px] outline-none focus:border-sky-400" />
                  </Field>
                </div>
                {draft.type === 'mc' && (
                  <Field label="Options — click the circle to mark the correct one">
                    <div className="flex flex-col gap-2">
                      {(draft.options ?? []).map((o, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <button onClick={() => upd({ answer: o })} className={`btn h-8 w-8 shrink-0 rounded-full border-2 text-[13px] font-bold ${o && draft.answer === o ? 'border-emerald-400 bg-emerald-500 text-white' : 'border-white/25'}`}>{String.fromCharCode(65 + i)}</button>
                          <input value={o} onChange={(e) => {
                            const options = [...(draft.options ?? [])];
                            const wasAnswer = draft.answer === options[i];
                            options[i] = e.target.value;
                            upd({ options, answer: wasAnswer ? e.target.value : draft.answer });
                          }} className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/30 px-3 py-1.5 text-[14px] outline-none focus:border-sky-400" />
                          <span className="w-[200px] truncate text-[14px] max-md:hidden"><RichText text={o} /></span>
                          <button onClick={() => upd({ options: (draft.options ?? []).filter((_, j) => j !== i) })} className="btn h-8 w-8 rounded bg-white/10 text-[13px]" aria-label="Remove option">✕</button>
                        </div>
                      ))}
                      {(draft.options?.length ?? 0) < 6 && <button onClick={() => upd({ options: [...(draft.options ?? []), ''] })} className="btn self-start rounded-lg bg-white/10 px-3 py-1 text-[13px]">＋ Add option</button>}
                    </div>
                  </Field>
                )}
                {draft.type === 'tf' && (
                  <Field label="Correct answer">
                    <div className="flex gap-2">
                      {['True', 'False'].map((v) => (
                        <button key={v} onClick={() => upd({ answer: v })} className={`btn rounded-lg px-5 py-2 text-[14px] ${draft.answer === v ? 'bg-emerald-500 text-white' : 'bg-white/10'}`}>{v}</button>
                      ))}
                    </div>
                  </Field>
                )}
                {(draft.type === 'short' || draft.type === 'calc') && (
                  <Field label="Correct answer (shown only when revealed)">
                    <input value={draft.answer} onChange={(e) => upd({ answer: e.target.value })} className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-[15px] outline-none focus:border-sky-400" />
                    {draft.answer && <div className="mt-2 rounded-lg bg-white/5 p-2 text-[16px]"><RichText text={draft.answer} /></div>}
                  </Field>
                )}
                <Field label="Explanation (optional)">
                  <textarea value={draft.explanation ?? ''} onChange={(e) => upd({ explanation: e.target.value })} rows={2} className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-[14px] outline-none focus:border-sky-400" />
                </Field>
                <Field label="Diagram / image (optional): paste a URL or upload a file">
                  <div className="flex items-center gap-2">
                    <input value={draft.image?.startsWith('data:') ? '(uploaded image)' : draft.image ?? ''} onChange={(e) => upd({ image: e.target.value })} placeholder="https://…" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-[14px] outline-none focus:border-sky-400" />
                    <input ref={imgRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onImage(f); e.target.value = ''; }} />
                    <button onClick={() => imgRef.current?.click()} className="btn rounded-lg bg-white/10 px-3 py-2 text-[13px]">Upload</button>
                    {draft.image && <button onClick={() => upd({ image: undefined })} className="btn rounded-lg bg-white/10 px-3 py-2 text-[13px]">Remove</button>}
                  </div>
                  {draft.image && <img src={draft.image} alt="" className="mt-2 max-h-[180px] rounded-lg bg-white p-1" />}
                </Field>
                <div className="flex items-center gap-2 border-t border-white/10 pt-4">
                  <button onClick={save} className="btn rounded-lg bg-emerald-500 px-6 py-2 text-[15px] font-semibold text-white">{isNew ? 'Create question' : 'Save changes'}</button>
                  {!isNew && <button onClick={() => { setDraft({ ...draft, id: newId(), custom: true }); setMsg({ text: 'Duplicated — edit and save as a new question.', tone: 'good' }); }} className="btn rounded-lg bg-white/10 px-4 py-2 text-[14px]">Duplicate</button>}
                  {!isNew && <button onClick={() => void askConfirm('Delete this question?', { ok: 'Delete', danger: true }).then((ok) => { if (ok) { deleteQuestion(draft.id); setDraft(null); setMsg({ text: 'Question deleted.', tone: 'good' }); } })} className="btn ml-auto rounded-lg bg-rose-500/80 px-4 py-2 text-[14px] text-white">Delete</button>}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const HB = ({ children, onClick }: { children: React.ReactNode; onClick: () => void }) => (
  <button onClick={onClick} className="btn rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-[13px]">{children}</button>
);
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="block">
    <div className="mb-1 text-[12px] font-semibold uppercase tracking-wider text-slate-400">{label}</div>
    {children}
  </div>
);
