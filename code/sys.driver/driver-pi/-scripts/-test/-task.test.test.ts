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
      const calls: string[][] = [];
      const code = await runSuite([suite, '--filter=proof'], (request) => {
        calls.push([...(request.args ?? [])]);
        return Promise.resolve({ code: 0, success: true, signal: null });
      });

      expect(config.tasks[task]).to.eql(`deno run -P=test-suite ./-scripts/task.test.ts ${suite}`);
      expect(code).to.eql(0);
      expect(calls).to.eql(leaves.map((name, index) => [
        'task',
        name,
        ...(index === leaves.length - 1 ? ['--filter=proof'] : []),
      ]));
    });
  }

  it('first failed leaf → exact exit code, no later launches', async () => {
    const calls: string[][] = [];
    const code = await runSuite(['all'], (request) => {
      calls.push([...(request.args ?? [])]);
      return Promise.resolve({ code: 23, success: false, signal: null });
    });
    expect(calls).to.eql([['task', 'test:unit']]);
    expect(code).to.eql(23);
  });
});
