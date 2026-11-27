import { describe, expect, expectTypeOf, it } from '../../-test.ts';
import { Cli } from '../../m.core/mod.ts';
import type { t } from '../common.ts';
import { FakeSpinner, TerminalLink, withSelectPrompt } from '../mod.ts';

describe('CLI: testing / API', () => {
  it('exports the CLI test helpers', async () => {
    const m = await import('@sys/cli/testing');

    expect(m.FakeSpinner).to.equal(FakeSpinner);
    expect(m.TerminalLink).to.equal(TerminalLink);
    expectTypeOf(m.TerminalLink).toEqualTypeOf<t.TerminalLink.Lib>();
    expect(m.withSelectPrompt).to.equal(withSelectPrompt);
  });

  it('scopes select-prompt dependencies to the injected async flow', async () => {
    let message = '';
    const result = await withSelectPrompt(
      (options) => {
        message = options.message ?? '';
        return Promise.resolve('beta');
      },
      () => Cli.Input.Select.prompt({ message: 'Choose:', options: ['alpha', 'beta'] }),
    );

    expect(result).to.eql('beta');
    expect(message).to.eql('Choose:');
  });
});
