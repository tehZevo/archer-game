// The seeded Math.random the tests run on (see ./setup.ts, which installs it).
// It lives here, rather than in setup.ts, so the legacy mechanics run — which
// bundles ./helpers without a vitest runner — can reach resetSeed() too.

const SEED = 12345;
let seed = SEED;

/** Put the stream back at its start (see arena(), which does this once the
 *  floor and its first wave are up, so a test's rolls don't depend on how many
 *  enemies that wave happened to make). */
export function resetSeed(): void {
  seed = SEED;
}

Math.random = (): number => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
