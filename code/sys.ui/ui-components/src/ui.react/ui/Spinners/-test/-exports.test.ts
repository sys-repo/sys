import { Spinners } from '@sys/ui-components/react/spinners';
import { describe, EsmAssert, expect, it, Obj, Path } from '../../../-test.ts';

describe('Spinners exports', () => {
  const kinds = ['Bar', 'Circular', 'Ring'] as const;
  for (const kind of kinds) {
    it(`${kind} leaf → only its owner, without the family or its siblings`, async () => {
      const siblings = kinds.filter((other) => other !== kind);
      const canonical = `@sys/ui-components/react/spinners/${kind.toLowerCase()}`;

      const owner = await import(canonical);
      const name = `${kind}Spinner`;
      expect(Obj.keys(owner)).to.eql([name]);
      expect(owner[name].UI).to.equal(Spinners[kind]);

      await EsmAssert.runtimeGraphBoundary({
        entry: Path.fromFileUrl(import.meta.resolve(canonical)),
        forbiddenPathIncludes: ['/ui/Spinners/', ...siblings.map((s) => `/ui/Spinners.${s}/`)],
        forbiddenImports: ['@sys/ui-components/react/spinners', '@sys/ui-components/spinners'],
      });
    });
  }
});
