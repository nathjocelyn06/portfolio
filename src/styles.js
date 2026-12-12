// Which style the kit works in.
//
// A style is one file in styles/. The file name is its handle, and
// styles/default.json is the one used when nothing is asked for. The words a
// style is asked for in are matched against that handle, the style's "name"
// and its "aliases", so "gradient", "the glassy one" and "gradient-ui" all
// reach the same file.
//
// This is the only place in the kit that knows where a style file lives or
// how one is chosen. kit.js resolves once and every step reads the result,
// so adding a style is adding a file here, not a branch anywhere.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const DEFAULT_STYLE = 'default';

// Words that say nothing about which style is meant, so they never score.
const NOISE = new Set([
  'a', 'an', 'and', 'as', 'build', 'file', 'for', 'in', 'into', 'it', 'kit', 'like',
  'look', 'make', 'me', 'my', 'of', 'on', 'one', 'please', 'style', 'styles', 'that',
  'the', 'this', 'to', 'use', 'using', 'version', 'with',
]);

const words = (s) => String(s).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

export function listStyles(root) {
  const dir = join(root, 'styles');
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const handle = f.replace(/\.json$/, '');
      const style = JSON.parse(readFileSync(join(dir, f), 'utf8'));
      return {
        handle,
        file: `styles/${f}`,
        path: join(dir, f),
        style,
        terms: new Set([
          ...words(handle),
          ...words(style.name ?? ''),
          ...(style.aliases ?? []).flatMap(words),
        ]),
      };
    })
    .sort((a, b) => a.handle.localeCompare(b.handle));
}

// asked: the words the style was asked for in, e.g. ['gradient'] or
// ['the', 'quiet', 'one']. Nothing asked means the default style.
export function resolveStyle(root, asked = []) {
  const styles = listStyles(root);
  const names = styles.map((s) => s.handle).join(', ');

  const terms = asked.flatMap(words).filter((w) => !NOISE.has(w));
  if (terms.length === 0) {
    const fallback = styles.find((s) => s.handle === DEFAULT_STYLE);
    if (!fallback) throw new Error(`no style named, and styles/${DEFAULT_STYLE}.json is missing. Styles: ${names}`);
    return { ...fallback, asked: false };
  }

  const scored = styles
    .map((s) => ({ s, score: terms.filter((t) => s.terms.has(t)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const said = asked.join(' ');
  if (scored.length === 0) throw new Error(`no style matches "${said}". Styles: ${names}`);

  const tied = scored.filter((x) => x.score === scored[0].score);
  if (tied.length > 1) {
    throw new Error(`"${said}" matches ${tied.map((x) => x.s.handle).join(' and ')}. Name one of them.`);
  }
  return { ...scored[0].s, asked: true };
}
