import { describe, expect, it } from '../../../-test.ts';
import { Fs, type t } from '../common.ts';
import { ProfilePath } from '../u/u.path.ts';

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

  it('resolveAuthored → keeps leading tildes literal', () => {
    const root = '/tmp/org.sys/sys';
    const sandbox = {
      capability: { read: ['~/read'], write: ['~/write'] },
      context: { append: ['~/notes'] },
    };

    const paths = ProfilePath.resolveAuthored(root, sandbox);

    expect(paths).to.eql({
      read: [Fs.join(root, '~', 'read')],
      write: [Fs.join(root, '~', 'write')],
      append: [Fs.join(root, '~', 'notes')],
    });
  });

  it('resolveAuthored → returns empty lists when the sandbox is absent', () => {
    const paths = ProfilePath.resolveAuthored('/tmp/org.sys/sys');
    expect(paths).to.eql({ read: [], write: [], append: [] });
  });
});
