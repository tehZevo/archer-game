// Runs before every test file (see vitest.config.ts). Installs the seeded
// Math.random (./seed.ts) and rewinds it before each test, so a test never
// depends on which tests ran before it.
import { beforeEach } from 'vitest';
import { resetSeed } from './seed';

beforeEach(() => {
  resetSeed();
});
