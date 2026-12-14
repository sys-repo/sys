import { describe, expect, it } from '../../../-test.ts';
import { Str } from '../common.ts';
import { ProfileSchema } from '../u.schema/mod.ts';
import { validateProfileYamlText } from '../u/u.validate.ts';

const accepts = (profile: unknown) => ProfileSchema.validate(profile).ok;
const acceptsTools = (tools: unknown) => accepts({ tools });
const acceptsPdf = (pdf: unknown) => acceptsTools({ ocr: { pdf } });

describe(`@sys/driver-pi/cli/Profiles/u.schema`, () => {
  it('initial → returns the minimal profile config', () => {
    expect(ProfileSchema.initial()).to.eql({
      sandbox: {
        capability: { read: [], write: [], env: {} },
        context: { append: [] },
      },
      tools: {
        remove: { enabled: true, recursive: true },
        move: { enabled: true },
        copy: { enabled: true },
        ocr: {
          pdf: {
            enabled: false,
            languages: ['eng'],
            defaultLanguage: 'eng',
            dpi: 200,
            maxPages: 10,
            maxChars: 60_000,
            timeoutMs: 120_000,
          },
        },
        zip: { enabled: true },
      },
    });
  });

  it('validate → accepts the profile config shape and rejects residue fields', () => {
    const profile = {
      prompt: { system: 'You are focused.' },
      sandbox: { capability: { read: ['./canon'] } },
      tools: {
        remove: { enabled: true, recursive: false },
        move: { enabled: true },
        copy: { enabled: true },
        ocr: {
          pdf: {
            enabled: true,
            languages: ['eng', 'deu'],
            defaultLanguage: 'eng',
            dpi: 200,
            maxPages: 10,
            maxChars: 60_000,
            timeoutMs: 120_000,
          },
        },
      },
    };
    expect(accepts(profile)).to.eql(true);
    expect(acceptsTools({ remove: {}, move: {}, copy: {}, ocr: {} })).to.eql(true);
    expect(accepts({ prompt: { system: '' } })).to.eql(false);
    expect(accepts({ name: 'main' })).to.eql(false);
    expect(accepts({ args: [], sandbox: {} })).to.eql(false);
    expect(accepts({ sandbox: {}, read: ['./legacy'] })).to.eql(false);
    expect(acceptsTools({ delete: { enabled: true } })).to.eql(false);
    expect(acceptsTools({ remove: { force: true } })).to.eql(false);
    expect(acceptsTools({ move: { force: true } })).to.eql(false);
    expect(acceptsTools({ copy: { recursive: true } })).to.eql(false);
    expect(acceptsTools({ ocr: { image: { enabled: true } } })).to.eql(false);
  });

  it('validate → enforces PDF option bounds and rejects unknown options', () => {
    expect(acceptsPdf({})).to.eql(true);
    expect(acceptsPdf({ dpi: 71 })).to.eql(false);
    expect(acceptsPdf({ dpi: 601 })).to.eql(false);
    expect(acceptsPdf({ maxPages: 1.5 })).to.eql(false);
    expect(acceptsPdf({ maxPages: 101 })).to.eql(false);
    expect(acceptsPdf({ maxChars: 1_000_001 })).to.eql(false);
    expect(acceptsPdf({ timeoutMs: 999 })).to.eql(false);
    expect(acceptsPdf({ timeoutMs: 600_001 })).to.eql(false);
    expect(acceptsPdf({ languages: [] })).to.eql(false);
    expect(acceptsPdf({ defaultLanguage: '' })).to.eql(false);
    expect(acceptsPdf({ executable: '/usr/bin/tesseract' })).to.eql(false);
  });

  it('validateProfileYamlText → parses valid YAML and reports invalid YAML', () => {
    const yaml = Str.dedent(`
      prompt:
        system: null
      sandbox:
        capability:
          read: []
          write: []
          env: {}
        context:
          append: []
    `);
    expect(validateProfileYamlText(yaml).ok).to.eql(true);

    const invalid = validateProfileYamlText('sandbox:\n  context:\n    include: [./legacy]\n');
    expect(invalid.ok).to.eql(false);
  });
});
