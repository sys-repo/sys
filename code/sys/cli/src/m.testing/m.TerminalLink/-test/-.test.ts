import { describe, expect, it } from '../../../-test.ts';
import { TerminalLink } from '../mod.ts';

const target = new URL('https://example.test/report');
const other = '\x1b]8;;https://example.test/report-full\x1b\\other\x1b]8;;\x1b\\';
const open = '\x1b]8;;https://example.test/report\x1b\\';
const close = '\x1b]8;;\x1b\\';

// Literal frames keep this proof independent of both the helper and the encoder.
describe('CLI: testing / TerminalLink', () => {
  it('exposes the parameterless OSC 8 frame prefix', () => {
    expect(TerminalLink.prefix).to.eql('\x1b]8;;');
  });

  it('returns the exact styled label for the requested URL among other links', () => {
    const label = '\x1b[36mreport\x1b[39m';
    const input = `${other} before ${open}${label}${close} after`;
    expect(TerminalLink.label(input, target)).to.eql(label);
  });

  it('returns undefined when a similarly named target is the only link', () => {
    expect(TerminalLink.label(other, target)).to.eql(undefined);
  });

  it('returns undefined when the target has no closing frame', () => {
    expect(TerminalLink.label(`${open}report`, target)).to.eql(undefined);
  });

  it('does not borrow the closing frame of a later link', () => {
    expect(TerminalLink.label(`${open}report ${other}`, target)).to.eql(undefined);
  });
});
