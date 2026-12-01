// Mechanics checks, run with `npm test` after the smoke test. Each one is a
// short, seeded, deterministic run (a few hundred frames at most). No long
// fuzzing: if a check needs more than a second, shrink it.
//
// The suite lives in section files that share their imports and helpers
// through ./harness.

import './menu-polish';
import { failed } from './harness';

if (failed()) {
  console.log(`\n${failed()} mechanics check(s) failed.`);
  process.exit(1);
}
