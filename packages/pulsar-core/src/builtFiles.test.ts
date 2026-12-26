import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const packages = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** What the built files of a package ask for by the name of a package: the imports of its code and of its types. */
function importsOf(name: string): Set<string> {
  const dist = path.join(packages, name, 'dist');
  const found = readdirSync(dist)
    .filter((file) => /\.(m?js|d\.m?ts)$/.test(file))
    .flatMap((file) => {
      // The examples of the documentation, which stay in the types, import what an app has
      const code = readFileSync(path.join(dist, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      return [...code.matchAll(/\b(?:from|import|require\(|import\()\s*["']([@a-z][\w@./-]*)["']/g)];
    })
    .map(([, asked]) => asked);
  return new Set(found);
}

/** `react` itself, and what asks for it: the root of `zustand` is its hook. */
const OF_REACT = /^react(-dom)?(\/|$)|^zustand(\/(react|shallow|traditional)(\/|$)|$)/;

// The core and the adapters are for any framework. A hook in the core asked for the root of `zustand`, which asks for
// `react`: an app without it did not build
describe.each(['pulsar-core', 'pulsar-evm', 'pulsar-solana'])('the built files of %s', (name) => {
  it('ask for nothing of React', () => {
    const imports = [...importsOf(name)];
    expect(imports.length, 'build the packages first').toBeGreaterThan(0);
    expect(imports.filter((asked) => OF_REACT.test(asked))).toEqual([]);
  });
});

// tsup leaves out of the build whatever is among the development dependencies too: a package that imports one and does
// not declare it works here and nowhere else
describe.each(['pulsar-core', 'pulsar-evm', 'pulsar-solana', 'pulsar-react'])('the manifest of %s', (name) => {
  it('names every package its built files ask for', () => {
    const manifest = JSON.parse(readFileSync(path.join(packages, name, 'package.json'), 'utf8')) as {
      dependencies?: object;
      peerDependencies?: object;
    };
    const declared = Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies });
    const names = [...importsOf(name)].map((asked) =>
      asked
        .split('/')
        .slice(0, asked.startsWith('@') ? 2 : 1)
        .join('/'),
    );
    expect(names.filter((asked) => !declared.includes(asked))).toEqual([]);
  });
});
