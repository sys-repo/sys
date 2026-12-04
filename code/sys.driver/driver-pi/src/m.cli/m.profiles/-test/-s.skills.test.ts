import { describe, expect, it } from '../../../-test.ts';
import { ProfileSchema } from '../u.schema/mod.ts';
import { validateProfileYamlText } from '../u/u.validate.ts';

const accepts = (skills: unknown) => ProfileSchema.validate({ skills }).ok;

describe('@sys/driver-pi/cli/Profiles/skills schema', () => {
  it('selection → preserves literal paths and their authored order', () => {
    const skills = ['.pi/skills', '~/shared skills/outline/SKILL.md', '../skills'];
    const yaml = 'skills: [.pi/skills, ~/shared skills/outline/SKILL.md, ../skills]';
    expect(validateProfileYamlText(yaml)).to.eql({ ok: true, doc: { skills } });
    expect(ProfileSchema.validate({}).ok).to.eql(true);
    expect(accepts([])).to.eql(true);
    for (const value of [null, '.pi/skills', [null], ['valid', 7]]) {
      expect(accepts(value)).to.eql(false);
    }
  });

  it('literal spelling → rejects empty, edge whitespace, NUL, and line breaks', () => {
    const edges = ['', '  ', ' a', 'a ', '\ta', 'a\u00a0'];
    const controls = ['a\0b', 'a\rb', 'a\nb', 'a\u2028b', 'a\u2029b'];
    for (const path of [...edges, ...controls]) expect(accepts([path]), path).to.eql(false);
  });

  it('path prefixes → admits absolute drive paths, not schemes or drive-relative paths', () => {
    const local = ['C:/', 'c:/team notes', String.raw`Z:\skills`, './a:b', '/abs/a:b'];
    const invalid = ['npm:pkg', 'file:/tmp', 'https://host', 'A+1.b-c:foo', 'x://host', 'C:rel'];
    for (const path of local) expect(accepts([path]), path).to.eql(true);
    for (const path of invalid) expect(accepts([path]), path).to.eql(false);
  });
});
