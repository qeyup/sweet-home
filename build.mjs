// Bundles src/card.js (+ three.js and the GLTF loader) into dist/sweet-home-card.js, and the card editor into
// dist/sweet-home-editor.js (downloaded by the card only when the card is edited).
import { build, transform } from 'esbuild';
import { readFileSync, readdirSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));

// src/styles.js keeps the stylesheet readable (comments, one rule per line); in the bundle it is minified like the code
const minifyCss = {
  name: 'minify-css',
  setup(b) {
    b.onLoad({ filter: /src[\\/]styles\.js$/ }, async args => {
      const src = readFileSync(args.path, 'utf8');
      const m = src.match(/export const CSS = `([\s\S]*)`;\s*$/);
      if (!m || m[1].includes('${')) throw new Error('styles.js: expected one `export const CSS = `...`;` with no ${}');
      const { code } = await transform(m[1], { loader: 'css', minify: true });
      return { contents: `export const CSS = ${JSON.stringify(code.trim())};\n`, loader: 'js' };
    });
  },
};

// src/lang/*.js keep each text next to its English original; in the bundle the English texts are stored once for all of
// them, and each language is the list of its texts in that order (a smaller card to download)
const langFile = f => import(new URL(`./src/lang/${f}`, import.meta.url).href).then(m => m.default);
const sharedLangKeys = {
  name: 'shared-lang-keys',
  setup(b) {
    const all = Promise.all(readdirSync(new URL('./src/lang/', import.meta.url)).sort().map(langFile)).then(ds => [...new Set(ds.flatMap(d => Object.keys(d)))]);
    b.onResolve({ filter: /^lang-keys$/ }, () => ({ path: 'lang-keys', namespace: 'lang-keys' }));
    b.onLoad({ filter: /.*/, namespace: 'lang-keys' }, async () => ({ contents: `const K = ${JSON.stringify(await all)};\nexport default L => Object.fromEntries(K.map((k, i) => [k, L[i]]).filter(x => x[1]));\n`, loader: 'js' }));
    b.onLoad({ filter: /src[\\/]lang[\\/][a-z]+\.js$/ }, async args => {
      const d = await langFile(args.path.split(/[\\/]/).pop());
      return { contents: `import dict from 'lang-keys';\nexport default dict(${JSON.stringify((await all).map(k => d[k] ?? 0))});\n`, loader: 'js' };
    });
  },
};

// three.js makes a program for each kind of material, and two things split kinds that draw the same: a one-sided material (its back
// is never drawn) against a two-sided one, and a solid one against a see-through one (a solid one's own alpha is 1). Fewer programs: a
// shorter wait for the first image, and none when a wall turns see-through.
const fewerPrograms = {
  name: 'fewer-programs',
  setup(b) {
    b.onLoad({ filter: /three[\\/]build[\\/]three\.module\.js$/ }, args => {
      let src = readFileSync(args.path, 'utf8');
      for (const [a, c] of [['opaque: material.transparent === false &&', 'opaque: ( material.alphaTest > 0 || material.opacity < 1 ) && material.transparent === false &&'], ['doubleSided: material.side === DoubleSide,', 'doubleSided: material.side !== BackSide,']]) {
        if (src.split(a).length !== 2) throw new Error(`three.js changed: "${a}" not found once`);
        src = src.replace(a, c);
      }
      return { contents: src, loader: 'js' };
    });
  },
};

const common = {
  bundle: true,
  format: 'esm',
  target: 'es2021',
  minify: true,
  legalComments: 'eof',
  define: { __SH_VERSION__: JSON.stringify(version) },
  loader: { '.woff2': 'dataurl', '.webp': 'dataurl' }, // the Inter font and the cars' pictures are bundled (no request to an outside server)
  plugins: [minifyCss, sharedLangKeys, fewerPrograms],
  logLevel: 'info',
};
// the card: everything a dashboard needs to show it
await build({ ...common, entryPoints: ['src/card.js'], outfile: 'dist/sweet-home-card.js' });
// the card editor: loaded by the card only when it is edited (Home Assistant asks for the editor)
await build({ ...common, entryPoints: ['src/editor.js'], outfile: 'dist/sweet-home-editor.js' });
