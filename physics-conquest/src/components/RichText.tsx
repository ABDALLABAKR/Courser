import { memo, useMemo } from 'react';
import katex from 'katex';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>');

/** Renders text containing $inline$ and $$display$$ KaTeX math. */
export function renderRich(text: string): string {
  const out: string[] = [];
  const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    out.push(esc(text.slice(last, m.index)));
    const display = m[1] != null;
    try {
      out.push(katex.renderToString(display ? m[1] : m[2], { displayMode: display, throwOnError: false, output: 'html' }));
    } catch {
      out.push(esc(m[0]));
    }
    last = re.lastIndex;
  }
  out.push(esc(text.slice(last)));
  return out.join('');
}

export const RichText = memo(function RichText({ text, className }: { text: string; className?: string }) {
  const html = useMemo(() => renderRich(text ?? ''), [text]);
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
});
