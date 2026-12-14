import config from '../../deno.json' with { type: 'json' };
import { describe, expect, it } from '../common.ts';
import { runSuite } from '../task.test.ts';

const cases = [
  ['test', 'all', [
    'test:unit',
    'test:reset:process',
    'test:profiles:process',
    'test:profiles:permissions',
    'test:evidence:authority',
    'test:preview:real',
  ]],
  ['test:profiles', 'profiles', [
    'test:profiles:unit',
    'test:profiles:process',
    'test:profiles:permissions',
  ]],
  ['test:release:local', 'release', [
    'test:release:local:evidence:process',
    'test:release:local:runtime',
    'test:release:local:browser:frozen',
  ]],
] as const;

describe('driver-pi test suites', () => {
  for (const [task, suite, leaves] of cases) {
    it(`${task} → ordered leaves; only the last receives extra arguments`, async () => {
      const code = await runSuite([suite, '--filter=proof'], (commands) => {
        expect(commands.map(({ args }) => args)).to.eql(leaves.map((name, index) => [
          'task',
          name,
          ...(index === leaves.length - 1 ? ['--filter=proof'] : []),
        ]));
        return Promise.resolve(23);
      });

      expect(config.tasks[task]).to.eql(`deno run -P=test-suite ./-scripts/task.test.ts ${suite}`);
      expect(code).to.eql(23);
    });
  }
});
