import * as esbuild from 'esbuild';
import { pngGlob } from './pngglob.mjs';

/* esbuild with the PNG glob plugin (plugins need the JS API, not the CLI):
     node scripts/esbuild.mjs <entry> <outfile> [--node] [--minify] [--watch] [--sourcemap]
   --node bundles for Node (tests, bake), otherwise an IIFE for the browser.
   --sourcemap emits a sidecar .map so the browser's devtools profile maps
   back to the .ts sources (see the dev script).
   PNGs and the music (.opus) are inlined as data URLs. */

const [entry, outfile, ...flags] = process.argv.slice(2);
const node = flags.includes('--node');
const options = {
  entryPoints: [entry],
  outfile,
  bundle: true,
  loader: { '.png': 'dataurl', '.opus': 'dataurl' },
  plugins: [pngGlob],
  logLevel: 'warning',
  minify: flags.includes('--minify'),
  sourcemap: flags.includes('--sourcemap'),
  ...(node ? { platform: 'node', target: 'node18' } : { format: 'iife', target: 'es2020' }),
};

if (flags.includes('--watch')) await (await esbuild.context(options)).watch();
else await esbuild.build(options);
