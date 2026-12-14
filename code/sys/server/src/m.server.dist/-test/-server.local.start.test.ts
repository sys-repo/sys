import { Hash } from '@sys/crypto/hash';
import { describe, expect, Fs, it, type t, WebFixture } from '../../-test.ts';
import { setup, teardown } from '../../-test/u.fixture.dist.ts';
import { DistServer } from '../mod.ts';
import { D, type StartDependencies, startLocalWith } from '../u.server.start/mod.ts';

const HASH = `sha256-${'0'.repeat(64)}` as t.StringHash;

describe('DistServer.Local.start', () => {
  describe('authority', () => {
    it('local observation → no pin authority; exact manifest bytes remain a serving fence', async () => {
      const fixture = await setup();
      let server: t.DistServer.Started | undefined;
      let pinnedReads = 0;
      let localReads = 0;
      try {
        const manifest = fixture.manifestBytes;
        const exactManifest = new Uint8Array(manifest.byteLength + 1);
        exactManifest.set(manifest);
        exactManifest[exactManifest.byteLength - 1] = 0x0a;
        await Fs.write(Fs.join(fixture.source, 'dist.json'), exactManifest);
        const manifestChecksum = Hash.sha256(exactManifest);

        server = await startLocalWith(
          {
            dir: fixture.source as t.StringDir,
            limits: fixture.policy.verification,
            silent: true,
          },
          {
            ...D.DEPS,
            readPart(args) {
              pinnedReads += 1;
              return D.DEPS.readPart(args);
            },
            readLocalPart(args) {
              localReads += 1;
              return D.DEPS.readLocalPart(args);
            },
          },
        );

        expect(server.authority).to.eql({ kind: 'local-unpinned' });
        expect(server.verification.manifestChecksum).to.eql(manifestChecksum);
        expect(server.verification.content).to.eql(fixture.cloneDist().hash);
        expect(server.verification.manifestBytes).to.eql(exactManifest.byteLength);
        expect(Object.isFrozen(server.authority)).to.eql(true);
        expect(Object.isFrozen(server.verification)).to.eql(true);
        expect(Object.isFrozen(server.verification.content)).to.eql(true);
        expect(Object.isFrozen(server.verification.content.parts)).to.eql(true);

        const authority = Object.getOwnPropertyDescriptor(server, 'authority');
        const verification = Object.getOwnPropertyDescriptor(server, 'verification');
        expect({
          enumerable: authority?.enumerable,
          writable: authority?.writable,
          configurable: authority?.configurable,
        }).to.eql({ enumerable: true, writable: false, configurable: false });
        expect({
          enumerable: verification?.enumerable,
          writable: verification?.writable,
          configurable: verification?.configurable,
        }).to.eql({ enumerable: true, writable: false, configurable: false });

        const initial = await fetch(server.origin);
        expect(initial.status).to.eql(200);
        expect(await initial.text()).to.eql('<h1>verified</h1>');

        const asset = await fetch(`${server.origin}/assets/app.js`);
        expect(asset.status).to.eql(200);
        expect(await asset.text()).to.eql('console.info("verified");');

        const assetHead = await fetch(`${server.origin}/assets/app.js`, { method: 'HEAD' });
        expect(assetHead.status).to.eql(200);
        expect(assetHead.headers.get('content-length')).to.eql(
          String(new TextEncoder().encode('console.info("verified");').byteLength),
        );
        expect((await assetHead.arrayBuffer()).byteLength).to.eql(0);

        const servedManifest = await fetch(`${server.origin}/dist.json`);
        expect(servedManifest.status).to.eql(200);
        expect(servedManifest.headers.get('cache-control')).to.eql('no-store');
        expect(new Uint8Array(await servedManifest.arrayBuffer())).to.eql(exactManifest);

        const manifestHead = await fetch(`${server.origin}/dist.json`, { method: 'HEAD' });
        expect(manifestHead.status).to.eql(200);
        expect(manifestHead.headers.get('content-length')).to.eql(String(exactManifest.byteLength));
        expect((await manifestHead.arrayBuffer()).byteLength).to.eql(0);

        const changedManifestBytes = new Uint8Array(exactManifest.byteLength + 1);
        changedManifestBytes.set(exactManifest);
        await Fs.write(Fs.join(fixture.source, 'dist.json'), changedManifestBytes);
        const changedManifest = await fetch(`${server.origin}/dist.json`);
        expect(changedManifest.status).to.eql(412);
        expect((await changedManifest.arrayBuffer()).byteLength).to.eql(0);

        await Fs.write(Fs.join(fixture.source, 'index.html'), '<h1>tampered</h1>');
        const changed = await fetch(server.origin);
        expect(changed.status).to.eql(412);
        expect((await changed.arrayBuffer()).byteLength).to.eql(0);
        expect(pinnedReads).to.eql(0);
        expect(localReads).to.be.greaterThan(0);
      } finally {
        await server?.close('test.cleanup');
        await teardown(fixture);
      }
    });

    it('refuses an undeclared local entry as a sanitized verification failure', async () => {
      const fixture = await setup();
      try {
        await Fs.write(Fs.join(fixture.source, 'undeclared.txt'), 'not declared');
        const error = await catchStart(() => {
          return DistServer.Local.start({
            dir: fixture.source as t.StringDir,
            limits: fixture.policy.verification,
            silent: true,
          });
        });

        expect(DistServer.Error.is(error)).to.eql(true);
        expect(error?.reason).to.eql('unexpected-entry');
        expect(error?.message).to.eql('DistServer.start: pinned generation verification failed.');
        expect(await Response.json(error).text()).to.not.include(fixture.source);
        expect(error).to.not.have.property('cause');
      } finally {
        await teardown(fixture);
      }
    });

    it('rejects cross-mode and malformed local input before verification or listener startup', async () => {
      let pinnedVerifies = 0;
      let localVerifies = 0;
      let starts = 0;
      const deps: StartDependencies = {
        ...D.DEPS,
        verify() {
          pinnedVerifies += 1;
          return Promise.resolve({ kind: 'missing' });
        },
        verifyLocal() {
          localVerifies += 1;
          return Promise.resolve({ kind: 'unexpected-entry' });
        },
        startHttp() {
          starts += 1;
          throw new Error('Listener must not start.');
        },
      };

      let getterReads = 0;
      const accessor = validLocalInput();
      Object.defineProperty(accessor, 'dir', {
        enumerable: true,
        get() {
          getterReads += 1;
          return '/tmp/ambient';
        },
      });
      const tagged = validLocalInput();
      Object.defineProperty(tagged, Symbol.toStringTag, {
        get() {
          getterReads += 1;
          return 'Object';
        },
      });

      let proxyTraps = 0;
      const trap = () => {
        proxyTraps += 1;
        throw new Error('input Proxy trap invoked');
      };
      const trapped = new Proxy(validLocalInput(), {
        get: trap,
        getOwnPropertyDescriptor: trap,
        getPrototypeOf: trap,
        ownKeys: trap,
      });
      const transparent = new Proxy(validLocalInput(), {});

      const inherited = Object.create({ dir: '/tmp/ambient' });
      Object.assign(inherited, validLocalInput());
      delete inherited.dir;

      const cases: readonly [unknown, t.DistServer.StartFailureReason][] = [
        [{ ...validLocalInput(), pkgSubpath: 'ui' }, 'invalid-input'],
        [{ ...validLocalInput(), integrity: HASH }, 'invalid-input'],
        [{ ...validLocalInput(), pin: { scheme: 'sys.dist/v2', digest: HASH } }, 'invalid-input'],
        [{ ...validLocalInput(), unexpected: true }, 'invalid-input'],
        [
          { ...validLocalInput(), limits: { ...validLocalInput().limits, unexpected: true } },
          'invalid-input',
        ],
        [accessor, 'invalid-input'],
        [tagged, 'invalid-input'],
        [trapped, 'invalid-input'],
        [transparent, 'invalid-input'],
        [inherited, 'invalid-input'],
        [{ ...validLocalInput(), hostname: '0.0.0.0' }, 'invalid-hostname'],
      ];

      for (const [input, reason] of cases) {
        const error = await catchStart(() => startLocalWith(input, deps));
        expect(error?.reason).to.eql(reason);
      }
      expect({ pinnedVerifies, localVerifies, starts, getterReads, proxyTraps }).to.eql({
        pinnedVerifies: 0,
        localVerifies: 0,
        starts: 0,
        getterReads: 0,
        proxyTraps: 0,
      });

      const refused = await catchStart(() => startLocalWith(validLocalInput(), deps));
      expect(refused?.reason).to.eql('unexpected-entry');
      expect({ pinnedVerifies, localVerifies, starts }).to.eql({
        pinnedVerifies: 0,
        localVerifies: 1,
        starts: 0,
      });
    });

    it('snapshots local authority before the scheduler boundary', async () => {
      let observed: t.FsPkg.Dist.Local.Verify.Args | undefined;
      const deps: StartDependencies = {
        ...D.DEPS,
        verifyLocal(args) {
          observed = args;
          return Promise.resolve({ kind: 'missing' });
        },
      };
      const input = validLocalInput();
      const expected = structuredClone(input);
      const pending = startLocalWith(input, deps);

      input.dir = '/tmp/mutated' as t.StringDir;
      input.limits.entries = 1;
      input.limits.totalBytes = 0;

      const error = await catchStart(() => pending);
      expect(error?.reason).to.eql('missing');
      expect(observed).to.eql({
        dir: Fs.Path.resolve(Fs.cwd(), expected.dir),
        limits: expected.limits,
        until: observed?.until,
      });
      expect(Object.isFrozen(observed?.limits)).to.eql(true);
    });

    it('reuses one absolute local root when the invocation CWD later changes', async () => {
      const fixture = await setup();
      const invocationCwd = Fs.cwd();
      const relativeDir = Fs.Path.relative(invocationCwd, fixture.source) as t.StringDir;
      const expectedDir = Fs.Path.resolve(invocationCwd, relativeDir) as t.StringAbsoluteDir;
      const readDirs: t.StringDir[] = [];
      let verifiedDir: t.StringDir | undefined;
      let server: t.DistServer.Started | undefined;

      try {
        server = await startLocalWith(
          {
            dir: relativeDir,
            limits: fixture.policy.verification,
            silent: true,
          },
          {
            ...D.DEPS,
            verifyLocal(args) {
              verifiedDir = args.dir;
              return D.DEPS.verifyLocal(args);
            },
            readLocalPart(args) {
              readDirs.push(args.dir);
              return D.DEPS.readLocalPart(args);
            },
          },
        );

        {
          using _cwd = WebFixture.Property.mock([{
            target: Deno,
            key: 'cwd',
            descriptor: { value: () => fixture.storeDir },
          }]);

          const manifest = await fetch(`${server.origin}/dist.json`);
          expect(manifest.status).to.eql(200);
          await manifest.body?.cancel();

          const index = await fetch(server.origin);
          expect(index.status).to.eql(200);
          expect(await index.text()).to.eql('<h1>verified</h1>');
        }

        expect(verifiedDir).to.eql(expectedDir);
        expect(readDirs.length).to.eql(2);
        expect(new Set(readDirs)).to.eql(new Set([expectedDir]));
      } finally {
        await server?.close('test.cleanup');
        await teardown(fixture);
      }
    });
  });
});

function validLocalInput(): t.DistServer.Local.Args {
  return {
    dir: '/tmp/dist-generation' as t.StringDir,
    limits: {
      manifestBytes: 1024,
      entries: 10,
      fileBytes: 1024,
      totalBytes: 4096,
    },
    silent: true,
  };
}

async function catchStart(
  fn: () => Promise<unknown>,
): Promise<t.DistServer.StartError | undefined> {
  try {
    await fn();
  } catch (cause) {
    return cause as t.DistServer.StartError;
  }
}
