// How well do small vision models agree with the large judge? node critic-test.mjs MODEL [dtype]
import { readFileSync, writeFileSync } from 'node:fs';
import { AutoModel, AutoProcessor, AutoTokenizer, RawImage, env } from '@huggingface/transformers';
const [name, dtype = 'q8'] = process.argv.slice(2);
const dir = '../work/critic/';
const list = JSON.parse(readFileSync(dir + 'list.json', 'utf8'));
const model = await AutoModel.from_pretrained(name, { dtype });
const [processor, tokenizer] = [await AutoProcessor.from_pretrained(name), await AutoTokenizer.from_pretrained(name)];
const siglip = /siglip/i.test(name);
const prompts = [...new Set(list.map((e) => e.prompt))];
const forms = [(p) => `${p}`, (p) => `a picture of ${p} made of lights in the night sky`, (p) => `an icon of ${p} on a black background`];
const norm = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); };
const files = [...new Set(list.map((e) => e.file))];
const images = new Map();
let texts;
const t0 = Date.now();
for (let i = 0; i < files.length; i += 8) {
  const part = files.slice(i, i + 8);
  const pics = await Promise.all(part.map((f) => RawImage.read(dir + f.replace('.f32', '.png'))));
  const vision = await processor(pics);
  const words = tokenizer(texts ? ['x'] : forms.flatMap((f) => prompts.map(f)), { padding: siglip ? 'max_length' : true, truncation: true, ...(siglip && { max_length: 64 }) });
  const out = await model({ ...words, ...vision });
  const te = out.text_embeds ?? out.text_model_output?.pooler_output, ie = out.image_embeds ?? out.vision_model_output?.pooler_output;
  if (!texts) texts = te.tolist().map(norm);
  ie.tolist().map(norm).forEach((v, k) => images.set(part[k], v));
}
const ms = (Date.now() - t0) / files.length;
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const auc = (pos, neg) => { let s = 0; for (const p of pos) for (const n of neg) s += p > n ? 1 : p === n ? 0.5 : 0; return s / (pos.length * neg.length); };
const corr = (a, b) => { const m = (v) => v.reduce((x, y) => x + y, 0) / v.length; const [ma, mb] = [m(a), m(b)]; return a.reduce((s, x, i) => s + (x - ma) * (b[i] - mb), 0) / Math.sqrt(a.reduce((s, x) => s + (x - ma) ** 2, 0) * b.reduce((s, x) => s + (x - mb) ** 2, 0)); };
const rank = (v) => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = []; o.forEach(([, i], k) => (r[i] = k)); return r; };
forms.concat(['all']).forEach((_, f) => {
  const vec = (p) => { const i = prompts.indexOf(p); return f < 3 ? texts[f * prompts.length + i] : norm(texts[i].map((x, d) => x + texts[prompts.length + i][d] + texts[2 * prompts.length + i][d])); };
  const all = prompts.map(vec);
  const rows = list.map((e) => { const s = all.map((t) => dot(images.get(e.file), t)); const own = s[prompts.indexOf(e.prompt)]; const mean = s.reduce((a, b) => a + b, 0) / s.length; const sd = Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / s.length); return { ...e, own, z: (own - mean) / sd, place: s.filter((x) => x > own).length }; });
  // Within one prompt: does the better score belong to the picture that the judge likes better?
  let [good, pairs] = [0, 0];
  for (const p of prompts) { const mine = rows.filter((r) => r.prompt === p); for (const a of mine) for (const b of mine) if (a.agrees > b.agrees + 0.3) { pairs++; good += a.own > b.own ? 1 : 0; } }
  console.log(name.split('/')[1], dtype, 'text', f, '| AUC own', auc(rows.filter((r) => r.agrees > 0.5).map((r) => r.own), rows.filter((r) => r.agrees <= 0.5).map((r) => r.own)).toFixed(3), 'z', auc(rows.filter((r) => r.agrees > 0.5).map((r) => r.z), rows.filter((r) => r.agrees <= 0.5).map((r) => r.z)).toFixed(3), '| rank corr z', corr(rank(rows.map((r) => r.z)), rank(rows.map((r) => r.agrees))).toFixed(3), '| same prompt', (good / pairs).toFixed(3), `(${pairs})`, '| first of 60', (rows.filter((r) => r.place === 0).length / rows.length).toFixed(2), '|', ms.toFixed(0), 'ms');
});
