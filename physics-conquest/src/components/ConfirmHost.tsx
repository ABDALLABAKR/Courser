import { useEffect, useState } from 'react';

/** In-page confirmation dialog (browser confirm() is blocked in sandboxed viewers). */
type Req = { message: string; ok: string; danger: boolean; resolve: (v: boolean) => void };
let push: ((r: Req) => void) | null = null;

export function askConfirm(message: string, opts: { ok?: string; danger?: boolean } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    if (!push) return resolve(false);
    push({ message, ok: opts.ok ?? 'Yes', danger: opts.danger ?? false, resolve });
  });
}

export function ConfirmHost() {
  const [req, setReq] = useState<Req | null>(null);
  useEffect(() => {
    push = setReq;
    return () => { push = null; };
  }, []);
  useEffect(() => {
    if (!req) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); req.resolve(false); setReq(null); }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [req]);
  if (!req) return null;
  const close = (v: boolean) => { req.resolve(v); setReq(null); };
  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 p-4" onClick={() => close(false)}>
      <div role="alertdialog" aria-modal="true" className="w-full max-w-[440px] rounded-2xl border border-white/15 bg-[#0b1330] p-6 text-slate-100 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <p className="text-[17px] leading-snug">{req.message}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={() => close(false)} className="btn rounded-lg bg-white/10 px-5 py-2.5 text-[15px]">Cancel</button>
          <button autoFocus onClick={() => close(true)} className={`btn rounded-lg px-5 py-2.5 text-[15px] font-semibold text-white ${req.danger ? 'bg-rose-500' : 'bg-sky-500'}`}>{req.ok}</button>
        </div>
      </div>
    </div>
  );
}
