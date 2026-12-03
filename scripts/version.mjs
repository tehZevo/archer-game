import { readFileSync } from 'node:fs';

/** The app version ("0.2.0"), straight from package.json, so `npm version`
 *  keeps the baked-in `__APP_VERSION__` current. Shared by the esbuild build
 *  and the vitest config, which both define it. */
export const APP_VERSION = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
).version;
