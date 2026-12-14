import { describe, expect, expectError, it } from '../../../-test.ts';
import { Fs, type t } from '../common.ts';
import { ProfilePath } from '../u/u.path.ts';
import { validateProfileYamlText } from '../u/u.validate.ts';

describe(`@sys/driver-pi/cli/Profiles/u.path`, () => {
  it('uses the runtime root instead of the invoked nested cwd', () => {
    const root = '/tmp/org.sys/sys' as t.StringDir;
    const invoked = `${root}/code/sys/cell/-sample/foo` as t.StringDir;

    expect(ProfilePath.root({ invoked, git: root })).to.eql(root);
    expect(ProfilePath.resolve(root, '../sys.canon/AGENTS.md')).to.eql(
      '/tmp/org.sys/sys.canon/AGENTS.md',
    );
  });

  it('normalizes profile-authored path lists from the runtime root', () => {
    const root = '/tmp/org.sys/sys' as t.StringDir;
    const paths = ProfilePath.resolveAll(root, ['./canon', '/tmp/extra']);
    expect(paths).to.eql([Fs.join(root, 'canon'), '/tmp/extra']);
  });

  it('YAML → quoted tilde is a path, bare tilde is null', () => {
    const doc = validateProfileYamlText('sandbox: { context: { append: ["~"] } }');
    expect(doc.ok && doc.doc.sandbox?.context?.append).to.eql(['~']);
    expect(validateProfileYamlText('sandbox: { context: { append: [~] } }').ok).to.eql(false);
  });

  it('home spellings across fields → one observation with no suffix rebasing', async () => {
    let calls = 0;
    const readHome = () => Promise.resolve(`/home-${++calls}`);
    const profile = {
      sandbox: {
        capability: { read: ['~', '~/'], write: ['~//out'] },
        context: { append: ['~/a/../notes '] },
      },
      skills: ['.pi/skills', '~/shared skills/outline/SKILL.md', '/abs/skill.md'],
    };
    const paths = await ProfilePath.resolveAuthored('/work', profile, readHome);
    expect(paths).to.eql({
      read: ['/home-1', '/home-1'],
      write: ['/home-1/out'],
      append: ['/home-1/notes '],
      skills: ['/work/.pi/skills', '/home-1/shared skills/outline/SKILL.md', '/abs/skill.md'],
    });
    expect(calls).to.eql(1);
  });

  it('ordinary and explicitly literal paths → no HOME observation', async () => {
    const read = ['./~', './~/notes', '~alice', '$HOME/n', 'x/~/n', ' ~/n', '/abs', '../up', ''];
    const never = () => Promise.reject(new Error('unexpected HOME lookup'));
    const profile = { sandbox: { capability: { read } } };
    const paths = await ProfilePath.resolveAuthored('/work', profile, never);
    expect(paths.read).to.eql([
      '/work/~',
      '/work/~/notes',
      '/work/~alice',
      '/work/$HOME/n',
      '/work/x/~/n',
      '/work/ ~/n',
      '/abs',
      '/up',
      '/work',
    ]);
  });

  it('unusable HOME → error at the offending field and index', async () => {
    const profile = { sandbox: { context: { append: ['./notes', '~/notes'] } } };
    const cases = [
      [() => Promise.reject(new Error('denied')), 'unreadable'],
      [() => Promise.resolve(''), 'missing or empty'],
      [() => Promise.resolve('relative'), 'absolute path'],
      [() => Promise.resolve('/bad\0home'), 'without NUL'],
    ] as const;
    for (const [read, reason] of cases) {
      const resolve = () => ProfilePath.resolveAuthored('/work', profile, read);
      const error = await expectError(resolve);
      expect(error.message).to.include('sandbox.context.append[1]: launcher HOME');
      expect(error.message).to.include(reason);
    }
  });

  it('resolveAuthored → returns empty lists when the profile has no paths', async () => {
    const paths = await ProfilePath.resolveAuthored('/sample/runtime-root');
    expect(paths).to.eql({ read: [], write: [], append: [], skills: [] });
  });
});
