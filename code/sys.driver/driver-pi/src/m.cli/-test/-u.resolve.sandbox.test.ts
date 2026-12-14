import { describe, expect, it } from '../../-test.ts';
import { Fs, type t } from '../common.ts';
import { resolveSandbox } from '../u/u.resolve.sandbox.ts';

describe(`@sys/driver-pi/cli/u.resolve.sandbox`, () => {
  it('builds the effective sandbox summary from launcher scope resolution', async () => {
    const prevTmp = Deno.env.get('TMPDIR');
    const cwd = '/tmp/pi-cli-test' as t.StringDir;
    try {
      Deno.env.set('TMPDIR', '/tmp/pi-cli-runtime');

      const { summary: res } = await resolveSandbox({
        cwd: { invoked: `${cwd}/nested` as t.StringDir, git: cwd },
        read: ['./canon' as t.StringPath],
        write: ['./out' as t.StringPath],
        context: {
          include: ['./AGENTS.md' as t.StringPath],
        },
      });

      expect(res.cwd).to.eql({ invoked: `${cwd}/nested`, git: cwd });
      expect(res.permissions).to.eql('scoped');
      expect(res.read?.summary).to.include.members(['cwd', 'runtime', 'extra']);
      expect(res.read?.summary).not.to.include('context');
      expect(res.read?.detail).to.include('./canon');
      expect(res.read?.detail).to.include(Fs.join(cwd, '.pi', '@sys', 'tmp', 'deno'));
      expect(res.read?.detail).to.include('/bin/bash');
      expect(res.write?.summary).to.include.members(['cwd', 'temp', 'extra']);
      expect(res.write?.detail).to.include('./out');
      expect(res.write?.detail).to.include('/tmp/pi-cli-runtime');
      expect(res.context?.include).to.eql(['./AGENTS.md']);
    } finally {
      restoreEnv('TMPDIR', prevTmp);
    }
  });

  it('classifies the resolved tmp dir as temp even when the path is outside heuristic defaults', async () => {
    const prevTmp = Deno.env.get('TMPDIR');
    const cwd = '/tmp/pi-cli-test' as t.StringDir;
    try {
      Deno.env.set('TMPDIR', '/var/tmp/pi-cli-runtime/');

      const { summary: res } = await resolveSandbox({
        cwd: { invoked: cwd, git: cwd },
        write: ['./out' as t.StringPath],
      });

      expect(res.permissions).to.eql('scoped');
      expect(res.write?.summary).to.include.members(['cwd', 'temp', 'extra']);
      expect(res.write?.detail).to.include('/var/tmp/pi-cli-runtime');
      expect(res.write?.detail).not.to.include('/var/tmp/pi-cli-runtime/');
      expect(res.write?.detail).to.include('./out');
    } finally {
      restoreEnv('TMPDIR', prevTmp);
    }
  });

  it('reports narrow project-trust probes as runtime scope for git-rooted launches', async () => {
    const cwd = '/tmp/pi-cli-test/sample' as t.StringDir;
    const parent = Fs.dirname(cwd) as t.StringDir;
    const { summary: res } = await resolveSandbox({
      cwd: { invoked: cwd, git: cwd },
    });

    expect(res.read?.summary).to.include.members(['cwd', 'runtime']);
    expect(res.read?.summary).not.to.include('extra');
    expect(res.read?.detail).to.include(Fs.join(parent, '.agents', 'skills'));
    expect(res.read?.detail).not.to.include(Fs.join(parent, '.git'));
    expect(res.read?.detail).not.to.include(parent);
  });

  it('reports narrow ancestor discovery probes as runtime scope for gitless launches', async () => {
    const cwd = '/tmp/pi-cli-test/sample' as t.StringDir;
    const parent = Fs.dirname(cwd) as t.StringDir;
    const { summary: res } = await resolveSandbox({
      cwd: { invoked: cwd, root: cwd },
    });

    expect(res.read?.summary).to.include.members(['cwd', 'runtime']);
    expect(res.read?.summary).not.to.include('extra');
    expect(res.read?.detail).to.include(Fs.join(parent, '.git'));
    expect(res.read?.detail).to.include(Fs.join(parent, '.agents', 'skills'));
    expect(res.read?.detail).not.to.include(parent);
  });

  it('records allow-all as the effective permission posture', async () => {
    const cwd = '/tmp/pi-cli-test' as t.StringDir;
    const { summary: res } = await resolveSandbox({
      cwd: { invoked: cwd, git: cwd },
      allowAll: true,
    });

    expect(res.permissions).to.eql('allow-all');
  });
});

function restoreEnv(name: string, value: string | undefined) {
  if (value === undefined) {
    Deno.env.delete(name);
    return;
  }
  Deno.env.set(name, value);
}
