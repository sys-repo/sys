import { TerminalLink } from '@sys/cli/testing';
import { c, Cli, describe, expect, Fs, it, pkg, type t, Time } from '../../-test.ts';
import {
  readUpgradeAdvisoryState,
  toRootUpgradeAdvisoryPrelude,
  writeUpgradeAdvisoryFailure,
  writeUpgradeAdvisorySuccess,
} from '../u.advisory.ts';
import { rootAdvisoryPrelude, rootPendingAdvisoryPrelude } from '../u.advisory.fmt.ts';
import { resolveUpgradeAdvisoryPath } from '../u.advisory.path.ts';
import { runUpgradeAdvisoryProbe } from '../u.advisory.probe.ts';
import { getVersionInfo } from '../u.ts';
import { versionsFailure, versionsMalformed } from './u.fixture.ts';

describe('cli.upgrade advisory', () => {
  it('resolves advisory path from XDG cache home', () => {
    const env = fixture.env({ XDG_CACHE_HOME: '/tmp/xdg', HOME: '/tmp/home' });
    const path = resolveUpgradeAdvisoryPath(env);
    expect(path).to.eql('/tmp/xdg/@sys.tools/advisory.json');
  });

  it('falls back to HOME cache when XDG cache home is unavailable', () => {
    const path = resolveUpgradeAdvisoryPath(fixture.env({ HOME: '/tmp/home' }));
    expect(path).to.eql('/tmp/home/.cache/@sys.tools/advisory.json');
  });

  it('disables advisory path resolution when no cache root is available', () => {
    const path = resolveUpgradeAdvisoryPath(fixture.env({}));
    expect(path).to.eql(undefined);
  });

  it('suppresses the pre-menu advisory when cached actionable version is not newer', () => {
    const text = toRootUpgradeAdvisoryPrelude({
      schemaVersion: 2,
      package: '@sys/tools',
      checkedAt: 1,
      ok: true,
      local: '0.0.1',
      published: '0.0.1',
      actionable: '0.0.1',
      status: 'none',
    });

    expect(text).to.eql(undefined);
  });

  it('reads malformed advisory files fail-quiet', async () => {
    const tmp = await Fs.makeTempDir({ prefix: 'sys.tools.upgrade.advisory.malformed.' });
    const path = `${tmp.absolute}/advisory.json`;

    try {
      await Fs.write(path, '{nope');
      const res = await readUpgradeAdvisoryState({ path });
      expect(res.record).to.eql(undefined);
      expect(res.hasUpgrade).to.eql(false);
      expect(res.prelude).to.eql(undefined);
    } finally {
      await Fs.remove(tmp.absolute);
    }
  });

  it('ignores old remote-only advisory records fail-quiet', async () => {
    const tmp = await Fs.makeTempDir({ prefix: 'sys.tools.upgrade.advisory.v1.' });
    const path = `${tmp.absolute}/advisory.json`;

    try {
      await Fs.write(path, '{"package":"@sys/tools","checkedAt":1,"ok":true,"remote":"9.9.9"}');
      const res = await readUpgradeAdvisoryState({ path });
      expect(res.record).to.eql(undefined);
      expect(res.hasUpgrade).to.eql(false);
      expect(res.prelude).to.eql(undefined);
    } finally {
      await Fs.remove(tmp.absolute);
    }
  });

  it('expires cached upgrade advisories once the actionable version is adopted', async () => {
    const tmp = await Fs.makeTempDir({ prefix: 'sys.tools.upgrade.advisory.adopted.' });
    const path = `${tmp.absolute}/advisory.json`;

    try {
      await Fs.writeJson(path, {
        schemaVersion: 2,
        package: '@sys/tools',
        checkedAt: 1,
        ok: true,
        local: '0.0.0',
        published: pkg.version,
        actionable: pkg.version,
        status: 'upgrade-available',
      });
      const res = await readUpgradeAdvisoryState({ path });

      expect(res.record).to.eql(undefined);
      expect(res.hasUpgrade).to.eql(false);
      expect(res.prelude).to.eql(undefined);
    } finally {
      await Fs.remove(tmp.absolute);
    }
  });

  it('expires cached pending advisories once the published version is adopted', async () => {
    const tmp = await Fs.makeTempDir({ prefix: 'sys.tools.upgrade.advisory.pending.adopted.' });
    const path = `${tmp.absolute}/advisory.json`;

    try {
      await Fs.writeJson(path, {
        schemaVersion: 2,
        package: '@sys/tools',
        checkedAt: 1,
        ok: true,
        local: '0.0.0',
        published: pkg.version,
        actionable: '0.0.0',
        status: 'pending',
        reason: { code: 'policy:minimum-dependency-age' },
      });
      const res = await readUpgradeAdvisoryState({ path });

      expect(res.record).to.eql(undefined);
      expect(res.hasUpgrade).to.eql(false);
      expect(res.prelude).to.eql(undefined);
    } finally {
      await Fs.remove(tmp.absolute);
    }
  });

  it('debug remote env forces a pre-menu advisory block without persistence', async () => {
    const key = 'SYS_TOOLS_DEBUG_UPGRADE_ADVISORY_REMOTE';
    const before = Deno.env.get(key);

    try {
      Deno.env.set(key, '9.9.9');
      const res = await readUpgradeAdvisoryState();
      expect(res.path).to.eql(undefined);
      expect(res.hasUpgrade).to.eql(true);
      expect(res.record?.ok).to.eql(true);
      if (res.record?.ok) {
        expect(res.record.published).to.eql('9.9.9');
        expect(res.record.actionable).to.eql('9.9.9');
        expect(res.record.status).to.eql('upgrade-available');
      }
      expect(Cli.stripAnsi(res.prelude ?? '')).to.contain('sys upgrade --latest');
      expect(Cli.stripAnsi(res.prelude ?? '')).to.not.contain('Package');
    } finally {
      before === undefined ? Deno.env.delete(key) : Deno.env.set(key, before);
    }
  });

  it('derives a narrow pre-menu advisory block only when cached actionable version is newer', () => {
    const text = Cli.stripAnsi(
      toRootUpgradeAdvisoryPrelude({
        schemaVersion: 2,
        package: '@sys/tools',
        checkedAt: 1,
        ok: true,
        local: '0.0.1',
        published: '9.9.9',
        actionable: '9.9.9',
        status: 'upgrade-available',
      }) ?? '',
    );
    const lines = text.split('\n').filter(Boolean);

    expect(text).to.not.contain('Package');
    expect(text).to.not.contain('@sys/tools');
    expect(lines.length).to.eql(3);
    expect(lines[1]?.startsWith('Run sys upgrade --latest')).to.eql(true);
    expect(lines[1]?.endsWith('next available 9.9.9')).to.eql(true);
    expect(lines[1]?.length).to.eql(lines[0]?.length);
  });

  it('emphasizes the upgrade command and links the actionable version only on terminals', () => {
    const actionable = '9.9.9';
    const label = c.white(actionable);
    const url = new URL('https://jsr.io/@sys/tools@9.9.9');
    const link = c.white(Cli.Fmt.hyperlink(actionable, url, { underline: true }));
    const width = 80;
    const [, linked = ''] = rootAdvisoryPrelude(actionable, { width, terminal: true }).split('\n');
    const [, plain = ''] = rootAdvisoryPrelude(actionable, { width, terminal: false }).split('\n');

    expect(
      linked.startsWith(`${c.gray('Run ')}${c.white('sys upgrade ')}${c.green('--latest')}`),
    ).to.eql(true);
    expect(TerminalLink.label(linked, url)).to.eql(c.underline(actionable));
    expect(linked.endsWith(`${c.gray('next available ')}${link}`)).to.eql(true);
    expect(linked.replace(link, label)).to.eql(plain);
  });

  it('writes and reads actionable success advisory records', async () => {
    const tmp = await Fs.makeTempDir({ prefix: 'sys.tools.upgrade.advisory.success.' });
    const path = `${tmp.absolute}/advisory.json`;

    try {
      await writeUpgradeAdvisorySuccess(
        {
          local: '0.0.1',
          remote: '9.9.9',
          latest: '9.9.9',
          actionable: '9.9.9',
          is: { latest: false, upgradeAvailable: true, pending: false },
        },
        { path, now: fixture.now(12_345) },
      );
      const res = await readUpgradeAdvisoryState({ path });

      expect(res.record).to.eql({
        schemaVersion: 2,
        package: '@sys/tools',
        checkedAt: 12_345,
        ok: true,
        local: '0.0.1',
        published: '9.9.9',
        actionable: '9.9.9',
        status: 'upgrade-available',
      });
      expect(res.hasUpgrade).to.eql(true);
      expect(Cli.stripAnsi(res.prelude ?? '')).to.contain('sys upgrade --latest');
    } finally {
      await Fs.remove(tmp.absolute);
    }
  });

  it('keeps actionable advisories readable when latest is standing down', async () => {
    const tmp = await Fs.makeTempDir({ prefix: 'sys.tools.upgrade.advisory.intermediate.' });
    const path = `${tmp.absolute}/advisory.json`;

    try {
      await writeUpgradeAdvisorySuccess(
        {
          local: '0.0.466',
          remote: '9.9.10',
          remoteCreatedAt: '2026-07-05T01:17:43.938610Z' as t.StringTimestamp,
          latest: '9.9.9',
          actionable: '9.9.9',
          latestResolution: {
            ok: false,
            specifier: 'jsr:@sys/tools@9.9.10' as t.StringModuleSpecifier,
            registry: 'jsr',
            package: '@sys/tools' as t.StringPkgName,
            reason: {
              code: 'policy:minimum-dependency-age',
              minimumDependencyDate: '2026-07-04T04:32:25.677189Z' as t.StringTimestamp,
            },
          },
          is: { latest: false, upgradeAvailable: true, pending: true },
        },
        { path, now: fixture.now(12_348) },
      );
      const res = await readUpgradeAdvisoryState({ path });
      const prelude = Cli.stripAnsi(res.prelude ?? '');

      expect(res.record).to.eql({
        schemaVersion: 2,
        package: '@sys/tools',
        checkedAt: 12_348,
        ok: true,
        local: '0.0.466',
        published: '9.9.10',
        actionable: '9.9.9',
        status: 'upgrade-available',
        reason: {
          code: 'policy:minimum-dependency-age',
          minimumDependencyDate: '2026-07-04T04:32:25.677189Z',
        },
        minimumDependencyAgeStanddown: {
          version: '9.9.10',
          createdAt: '2026-07-05T01:17:43.938610Z',
          minimumDependencyDate: '2026-07-04T04:32:25.677189Z',
          remaining: 74_718_261,
        },
      });
      expect(res.hasUpgrade).to.eql(true);
      expect(prelude).to.contain('sys upgrade --latest');
      expect(prelude).to.contain('next available 9.9.9');
      expect(prelude).to.not.contain('standing down');
    } finally {
      await Fs.remove(tmp.absolute);
    }
  });

  it('writes pending advisory records without a root CTA', async () => {
    const tmp = await Fs.makeTempDir({ prefix: 'sys.tools.upgrade.advisory.pending.' });
    const path = `${tmp.absolute}/advisory.json`;

    try {
      await writeUpgradeAdvisorySuccess(
        {
          local: '0.0.318',
          remote: '9.9.9',
          latest: '0.0.318',
          actionable: '0.0.318',
          is: { latest: true, upgradeAvailable: false, pending: true },
        },
        { path, now: fixture.now(12_346) },
      );
      const res = await readUpgradeAdvisoryState({ path });

      expect(res.record).to.eql({
        schemaVersion: 2,
        package: '@sys/tools',
        checkedAt: 12_346,
        ok: true,
        local: '0.0.318',
        published: '9.9.9',
        actionable: '0.0.318',
        status: 'pending',
      });
      expect(res.hasUpgrade).to.eql(false);
      expect(res.prelude).to.eql(undefined);
    } finally {
      await Fs.remove(tmp.absolute);
    }
  });

  it('surfaces pending minimum-age resolver policy without a root CTA', async () => {
    const tmp = await Fs.makeTempDir({ prefix: 'sys.tools.upgrade.advisory.pending.reason.' });
    const path = `${tmp.absolute}/advisory.json`;

    try {
      await writeUpgradeAdvisorySuccess(
        {
          local: '0.0.318',
          remote: '9.9.9',
          remoteCreatedAt: '2026-07-05T01:17:43.938610Z' as t.StringTimestamp,
          latest: '0.0.318',
          actionable: '0.0.318',
          latestResolution: {
            ok: false,
            specifier: 'jsr:@sys/tools@9.9.9' as t.StringModuleSpecifier,
            registry: 'jsr',
            package: '@sys/tools' as t.StringPkgName,
            reason: {
              code: 'policy:minimum-dependency-age',
              message: 'minimum dependency date',
              minimumDependencyDate: '2026-07-04T04:32:25.677189Z' as t.StringTimestamp,
            },
          },
          is: { latest: true, upgradeAvailable: false, pending: true },
        },
        { path, now: fixture.now(12_347) },
      );
      const res = await readUpgradeAdvisoryState({ path, now: fixture.now(12_347) });
      const prelude = Cli.stripAnsi(res.prelude ?? '');

      expect(res.record).to.eql({
        schemaVersion: 2,
        package: '@sys/tools',
        checkedAt: 12_347,
        ok: true,
        local: '0.0.318',
        published: '9.9.9',
        actionable: '0.0.318',
        status: 'pending',
        reason: {
          code: 'policy:minimum-dependency-age',
          message: 'minimum dependency date',
          minimumDependencyDate: '2026-07-04T04:32:25.677189Z',
        },
        minimumDependencyAgeStanddown: {
          version: '9.9.9',
          createdAt: '2026-07-05T01:17:43.938610Z',
          minimumDependencyDate: '2026-07-04T04:32:25.677189Z',
          remaining: 74_718_261,
        },
      });
      expect(res.hasUpgrade).to.eql(false);
      const lines = prelude.split('\n').filter(Boolean);
      expect(lines[1]?.startsWith('auto-upgrade pending — standing down')).to.eql(true);
      expect(lines[1]?.endsWith('next:@sys/tools 9.9.9')).to.eql(true);
      expect(prelude).to.contain(
        'waiting 21h for the minimum dependency age window to pass',
      );
      expect(prelude).to.not.contain('sys upgrade --latest');
    } finally {
      await Fs.remove(tmp.absolute);
    }
  });

  it('links only the pending version to its exact JSR release on a terminal', () => {
    const pendingVersion = '9.9.999';
    const terminal = { width: 61, terminal: true };
    const redirected = { ...terminal, terminal: false };
    const [, linked = ''] = rootPendingAdvisoryPrelude(pendingVersion, terminal).split('\n');
    const [, plain = ''] = rootPendingAdvisoryPrelude(pendingVersion, redirected).split('\n');
    const label = c.white(pendingVersion);
    const url = new URL('https://jsr.io/@sys/tools@9.9.999');
    const link = c.white(Cli.Fmt.hyperlink(pendingVersion, url, { underline: true }));

    expect(TerminalLink.label(linked, url)).to.eql(c.underline(pendingVersion));
    expect(linked.replace(link, label)).to.eql(plain);
    expect(plain).not.to.contain(TerminalLink.prefix);
    expect(Cli.stripAnsi(plain)).to.eql(
      'auto-upgrade pending — standing down  next:@sys/tools 9.9.999',
    );
  });

  it('omits the pending version segment when only one gap cell remains', () => {
    const options = { width: 60, terminal: true };
    const [, title = ''] = rootPendingAdvisoryPrelude('0.0.508', options).split('\n');

    expect(Cli.stripAnsi(title)).to.eql('auto-upgrade pending — standing down');
    expect(title).not.to.contain(TerminalLink.prefix);
  });

  it('ages cached minimum-age timing before rendering the pending root advisory', () => {
    const checkedAt = 10_000 as t.UnixTimestamp;
    const twoHours = (2 * Time.Date.HOUR) as t.Msecs;
    const record: t.UpgradeTool.AdvisoryRecord = {
      schemaVersion: 2,
      package: '@sys/tools',
      checkedAt,
      ok: true,
      local: '0.0.318',
      published: '9.9.9',
      actionable: '0.0.318',
      status: 'pending',
      reason: { code: 'policy:minimum-dependency-age' },
      minimumDependencyAgeStanddown: {
        version: '9.9.9',
        createdAt: '2026-07-05T01:17:43.938610Z',
        minimumDependencyDate: '2026-07-04T23:17:43.938610Z',
        remaining: twoHours,
      },
    };

    const aged = Cli.stripAnsi(
      toRootUpgradeAdvisoryPrelude(
        record,
        fixture.now((checkedAt + 30 * Time.Date.MINUTE) as t.UnixTimestamp),
      ) ?? '',
    );
    const elapsed = toRootUpgradeAdvisoryPrelude(
      record,
      fixture.now((checkedAt + twoHours + Time.Date.MINUTE) as t.UnixTimestamp),
    );

    expect(aged).to.contain('waiting 2h for the minimum dependency age window to pass');
    expect(elapsed).to.eql(undefined);
  });

  it('writes failure advisory records quietly', async () => {
    const tmp = await Fs.makeTempDir({ prefix: 'sys.tools.upgrade.advisory.failure.' });
    const path = `${tmp.absolute}/advisory.json`;

    try {
      await writeUpgradeAdvisoryFailure(new Error('network down'), { path, now: fixture.now(55) });
      const res = await readUpgradeAdvisoryState({ path });

      expect(res.record).to.eql({
        schemaVersion: 2,
        package: '@sys/tools',
        checkedAt: 55,
        ok: false,
        error: 'network down',
      });
      expect(res.hasUpgrade).to.eql(false);
      expect(res.prelude).to.eql(undefined);
    } finally {
      await Fs.remove(tmp.absolute);
    }
  });

  it('probe writes success advisory state from fetched version info', async () => {
    let written: t.UpgradeTool.VersionInfo | undefined;
    const res = await runUpgradeAdvisoryProbe({
      getVersionInfo: () =>
        Promise.resolve({
          local: '0.0.1',
          remote: '0.0.2',
          latest: '0.0.2',
          actionable: '0.0.2',
          is: { latest: false, upgradeAvailable: true, pending: false },
        }),
      writeSuccess: (version) => {
        written = version;
        return Promise.resolve();
      },
      writeFailure: () => {
        throw new Error('should not write failure');
      },
    });

    expect(res).to.eql({ ok: true, remote: '0.0.2' });
    expect(written?.remote).to.eql('0.0.2');
    expect(written?.actionable).to.eql('0.0.2');
  });

  it('probe writes pending advisory state without a root CTA', async () => {
    const tmp = await Fs.makeTempDir({ prefix: 'sys.tools.upgrade.advisory.probe.pending.' });
    const path = `${tmp.absolute}/advisory.json`;

    try {
      const res = await runUpgradeAdvisoryProbe({
        getVersionInfo: () =>
          Promise.resolve({
            local: '0.0.318',
            remote: '9.9.9',
            latest: '0.0.318',
            actionable: '0.0.318',
            is: { latest: true, upgradeAvailable: false, pending: true },
          }),
        writeSuccess: (version) =>
          writeUpgradeAdvisorySuccess(version, { path, now: fixture.now(22) }),
        writeFailure: () => {
          throw new Error('should not write failure');
        },
      });
      const state = await readUpgradeAdvisoryState({ path });

      expect(res).to.eql({ ok: true, remote: '9.9.9' });
      expect(state.record?.ok && state.record.status).to.eql('pending');
      expect(state.hasUpgrade).to.eql(false);
      expect(state.prelude).to.eql(undefined);
    } finally {
      await Fs.remove(tmp.absolute);
    }
  });

  it('probe keeps live success when advisory persistence fails', async () => {
    const res = await runUpgradeAdvisoryProbe({
      getVersionInfo: () =>
        Promise.resolve({
          local: '0.0.1',
          remote: '0.0.2',
          latest: '0.0.2',
          actionable: '0.0.2',
          is: { latest: false, upgradeAvailable: true, pending: false },
        }),
      writeSuccess: () => {
        throw new Error('cache unavailable');
      },
      writeFailure: () => {
        throw new Error('should not write failure after live success');
      },
    });

    expect(res).to.eql({ ok: true, remote: '0.0.2' });
  });

  it('probe persists failure advisory state for unavailable or malformed registry metadata', async () => {
    const tmp = await Fs.makeTempDir({ prefix: 'sys.tools.upgrade.advisory.registry-failure.' });
    const cases = [
      {
        name: 'unavailable',
        versions: () => versionsFailure(),
        error: 'Could not retrieve JSR package metadata for @sys/tools: HTTP 503',
      },
      {
        name: 'empty',
        versions: () => versionsMalformed(undefined),
        error: 'Could not retrieve JSR package metadata for @sys/tools: empty response',
      },
      {
        name: 'invalid-latest',
        versions: () => versionsMalformed({ scope: 'sys', name: 'tools', versions: {} }),
        error: 'Could not retrieve JSR package metadata for @sys/tools: invalid latest version',
      },
    ];

    try {
      for (const test of cases) {
        const path = `${tmp.absolute}/${test.name}.json`;
        let resolutions = 0;
        let successWrites = 0;
        const res = await runUpgradeAdvisoryProbe({
          getVersionInfo: () =>
            getVersionInfo('/tmp' as t.StringDir, {
              versions: test.versions,
              resolvePackage: () => {
                resolutions += 1;
                throw new Error('should not resolve a package without registry metadata');
              },
            }),
          writeSuccess: () => {
            successWrites += 1;
            return Promise.resolve();
          },
          writeFailure: (error) =>
            writeUpgradeAdvisoryFailure(error, { path, now: fixture.now(56) }),
        });
        const state = await readUpgradeAdvisoryState({ path });

        expect(res).to.eql({ ok: false });
        expect(resolutions).to.eql(0);
        expect(successWrites).to.eql(0);
        expect(state.record).to.eql({
          schemaVersion: 2,
          package: '@sys/tools',
          checkedAt: 56,
          ok: false,
          error: test.error,
        });
      }
    } finally {
      await Fs.remove(tmp.absolute);
    }
  });
});

const fixture = {
  env(values: Record<string, string | undefined>) {
    return {
      get(key: string) {
        return values[key];
      },
    };
  },

  now(timestamp: t.UnixTimestamp) {
    return () => timestamp;
  },
} as const;
