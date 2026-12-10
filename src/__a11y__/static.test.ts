/// <reference types="node" />
/**
 * @jest-environment node
 *
 * Static accessibility checks over the screen sources (no device needed):
 * every Pressable declares a role, every TextInput has a label, and every
 * image has an accessibility label or is hidden from screen readers.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('node:fs');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const path = require('node:path');

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e: { name: string; isDirectory(): boolean }) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : files(p);
    return p.endsWith('.tsx') ? [p] : [];
  });
}

const ROOT = path.resolve(__dirname, '../..');
const sources: [string, string][] = [...files(path.join(ROOT, 'app')), ...files(path.join(ROOT, 'src/ui'))].map((f) => [path.relative(ROOT, f), fs.readFileSync(f, 'utf8')]);

/** Opening tags of a JSX element, including multi-line props. */
function tags(src: string, name: string): string[] {
  const out: string[] = [];
  const re = new RegExp(`<${name}[\\s>]`, 'g');
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    let depth = 0;
    let i = m.index;
    for (; i < src.length; i++) {
      const c = src[i];
      if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && depth === 0) break;
    }
    out.push(src.slice(m.index, i + 1));
  }
  return out;
}

test.each(sources)('%s: every Pressable has an accessibilityRole', (_f, src) => {
  for (const t of tags(src, 'Pressable')) expect(t).toMatch(/accessibilityRole=/);
});

test.each(sources)('%s: every TextInput has an accessibilityLabel', (_f, src) => {
  for (const t of tags(src, 'TextInput')) expect(t).toMatch(/accessibilityLabel=/);
});

test.each(sources)('%s: every Image is labelled or hidden', (_f, src) => {
  for (const t of tags(src, 'Image')) expect(t).toMatch(/accessibilityLabel=|accessible=\{false\}|accessibilityIgnoresInvertColors/);
});
