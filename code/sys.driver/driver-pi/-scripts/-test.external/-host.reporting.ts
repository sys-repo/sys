import { Raw } from '../../src/m.cli/m.raw/mod.ts';
import { resolveRun } from '../../src/m.cli/m.profiles/u/u.resolve.run.ts';
import { withInherit } from '../../src/m.cli/u/u.inherit.ts';
import { withInvoke } from '../../src/m.cli/u/u.invoke.ts';
import { PiSandboxReport } from '../../src/m.cli/u/u.report.sandbox.ts';
import { PiArgs } from '../../src/m.cli/u/u.args.ts';
import { resolvePkg } from '../../src/m.cli/u/u.resolve.pkg.ts';
import {
  Cli,
  describe,
  Err,
  expect,
  Fs,
  Is,
  it,
  Json,
  Obj,
  Path,
  Process,
  Str,
  type t,
} from '../common.ts';
import { expectLoaderProbe, prepareLoaderProbe, prepareStartup } from './u.host.startup.ts';
import { prepareSkillReload } from './u.host.skills.ts';
import {
  expectCompleteExit,
  HOST_DENIED,
  isolateHostArgs,
  reportHostOutput,
  requireAdmittedHost,
  selectHost,
} from './u.host.compat.ts';

const PREFIX = 'SYS_REPORT_HOST ';
const SECRET = 'REPORT_HOST_SECRET_SENTINEL';
const SHUTDOWN = 'SYS_REPORT_HOST_SHUTDOWN ';
const TEMP_ENV = ['TMPDIR', 'TMP', 'TEMP'] as const;
const STARTUP = Deno.args.includes('--preload-startup');

/** One real-host capstone; the unit suites own the input and rendering permutations. */
describe('Pi: launcher reporting host', () => {
  it('admitted release → isolated npm CLI assembles inputs, loads tools, and shuts down', async () => {
    const cwd = Fs.resolve(import.meta.dirname ?? '.', '../..');
    const selection = selectHost(
      Deno.args.filter((arg) => arg !== '--preload-startup'),
      await resolvePkg({ cwd }),
    );
    const { pkg, version } = selection;
    const admitted = await requireAdmittedHost(pkg, version);
    console.info(
      Json.stringify({
        pi: admitted.artifact,
        deno: Deno.version,
        platform: Obj.pick(Deno.build, 'target', 'os', 'arch', 'vendor'),
      }),
    );
    await using fixture = await createHostFixture(STARTUP);
    const { root } = fixture;
    const invoked = STARTUP ? root : Fs.join(root, 'nested');
    if (STARTUP) {
      await Fs.writeJson(Fs.join(root, 'artifact.json'), admitted.artifact, { throw: true });
    }
    await copyAdmittedHost(admitted.paths, root);
    const startup = STARTUP ? await prepareStartup(root, admitted.paths.cache, version) : undefined;
    const probe = await prepareLoaderProbe(root, STARTUP);
    const config = Fs.join(root, 'profile.yaml');
    const extension = Fs.join(root, 'observe.ts');

    // Only fixture-owned inputs enter this host; no user prompt or RPC request is submitted.
    const profile = {
      tools: { zip: { enabled: false }, ocr: { pdf: { enabled: false } } },
      sandbox: { context: { append: ['./extra.md'] } },
    };
    const skills = ['.pi/skills', './shared/outline/SKILL.md'];
    // The directory entry wins over a later namesake; an exact repeat appears only once.
    if (!STARTUP) skills.push('./.pi/skills/summarize/SKILL.md', './shared/collision.md');
    await Fs.writeJson(config, { ...profile, skills }, { throw: true });
    for (const name of ['SYSTEM', 'AGENTS', 'extra']) {
      await Fs.write(Fs.join(root, `${name}.md`), `${SECRET}_${name}`, { throw: true });
    }
    const skillFixtures = [
      ['.pi/skills/summarize/SKILL.md', 'summarize', 'summarize'],
      ['shared/outline/SKILL.md', 'outline', 'outline'],
      ['shared/translate/SKILL.md', 'translate', 'translate'],
      ['.pi/agent/skills/ambient/SKILL.md', 'ambient', 'ambient'],
      ['nested/.pi/skills/competing/SKILL.md', 'competing', 'competing'],
      ['shared/collision.md', 'summarize', 'collision'],
    ] as const;
    for (const [file, name, label] of skillFixtures) {
      const path = Fs.join(root, file);
      await Fs.ensureDir(Fs.dirname(path));
      const skill = Str.dedent(`
        ---
        name: ${name}
        description: Fixture skill ${label}.
        ---

        ${SECRET}_SKILL_BODY
      `);
      await Fs.write(path, skill, { throw: true });
    }
    const outside = [
      Fs.join(Fs.dirname(root), `${Fs.basename(root)}.canary`),
      admitted.paths.root,
      admitted.paths.receipt,
    ];
    await Fs.write(extension, observerSource(config, outside, probe), { throw: true });

    const resolveInput = {
      cwd: { invoked, root },
      config,
      ...(selection.explicit ? { pkg } : {}),
      args: ['--mode', 'rpc', '--no-session', '--offline'],
      env: { TMPDIR: fixture.tmp, TMP: fixture.tmp, TEMP: fixture.tmp, PI_OFFLINE: '1' },
    };
    const resolved = await resolveRun(resolveInput);
    expect(resolved.pkg).to.eql(pkg);
    for (const scope of [resolved.sandbox.read, resolved.sandbox.write]) {
      expect(scope?.detail, 'profile resolution uses the owned temp root').to.include(fixture.tmp);
      expect(scope?.detail, 'profile resolution excludes shared temporary state').not.to.include(
        Fs.dirname(root),
      );
    }
    expect(resolved.sandbox.launch?.contributions).to.eql([
      'system prompt: default',
      `system file: ${Fs.join(root, 'SYSTEM.md')}`,
      `context file: ${Fs.join(root, 'AGENTS.md')}`,
      `context file: ${Fs.join(root, 'extra.md')}`,
      'filesystem tool contract',
      'runtime metadata',
      'final provenance safety',
    ]);

    const reportPath = await PiSandboxReport.write({ cwd: root, sandbox: resolved.sandbox });
    const report = await Fs.readText(reportPath);
    expect(report.ok, 'persisted report is readable').to.eql(true);
    expect(report.data).not.to.contain(SECRET);
    expect(report.data).to.contain('- observation: launch-input');
    expect(report.data).to.contain(`- upstream selection: ${pkg}`);

    const input = { ...resolved, args: [...resolved.args, '--extension', extension] };
    if (startup) {
      const baseline = await fixture.capture(input);
      if (baseline.success) {
        throw Err.std('Unmodified host works; reassess rather than install a shim.');
      }
      expect(Cli.stripAnsi(baseline.text.stderr)).to.include(
        "SyntaxError: The requested module 'node:module' does not provide an export named 'enableCompileCache'",
      );
      expect(baseline.code).to.eql(1);
      expect(baseline.text.stdout).to.eql('');
    }
    const output = await fixture.capture(input, startup?.preload);
    const extensions = resolved.args.flatMap((arg, i) =>
      arg === '--extension' ? [resolved.args[i + 1]] : []
    );
    expect(extensions, 'only the generated filesystem extension is enabled').to.have.length(1);
    expectHostAssembly(output, invoked, config, extensions[0], outside, true);
    await startup?.verify(output);

    if (!STARTUP) {
      await Fs.writeJson(config, {
        ...profile, tools: { ...profile.tools, ocr: { pdf: { enabled: true } } },
      }, { throw: true });
      // Real profile resolution and Pi registration. Only dependency observations are fixtures;
      // the reporting host's subprocess denial is unchanged and no page is rendered here.
      const bin = Fs.join(root, 'bin');
      await Fs.ensureDir(bin);
      for (const name of ['brew', 'pdfinfo', 'pdftoppm', 'tesseract']) {
        await Fs.write(Fs.join(bin, name), '', { throw: true });
      }
      const closed = await withInvoke(async (request) => {
        const prefix = request.args?.[0] === '--prefix';
        if (!prefix) {
          expect(request.cmd).to.eql(Fs.join(bin, 'tesseract'));
          expect(request.args).to.eql(['--list-langs']);
        }
        const stdout = prefix ? root : 'deu'; // Default eng is absent → Poppler only.
        return {
          code: 0, success: true, signal: null, text: { stdout, stderr: '' },
          stdout: new TextEncoder().encode(stdout), stderr: new Uint8Array(), toString: () => stdout,
        };
      }, () => resolveRun({ ...resolveInput, env: { ...resolveInput.env, PATH: bin } }));
      expect(closed.scope).to.eql(resolved.scope);
      const closedOutput = await fixture.capture({
        ...closed,
        args: [...closed.args, '--extension', extension],
      });
      const inspector = Fs.join(root, '.pi/@sys/extensions/ocr/mod.ts');
      expectHostAssembly(closedOutput, invoked, config, extensions[0], outside, false, inspector);
    }
  });

  if (!STARTUP) {
    it('admitted release → reloads skill sources and expands the current body in one session', async () => {
      const cwd = Fs.resolve(import.meta.dirname ?? '.', '../..');
      const { pkg, version, explicit } = selectHost(Deno.args, await resolvePkg({ cwd }));
      const admitted = await requireAdmittedHost(pkg, version);
      await using fixture = await createHostFixture();
      const { root, tmp } = fixture;
      const invoked = Fs.join(root, 'nested');
      const config = Fs.join(root, 'profile.yaml');
      await copyAdmittedHost(admitted.paths, root);
      const probe = await prepareSkillReload(root, config, admitted.paths.receipt);
      const input = {
        cwd: { invoked, root },
        config,
        ...(explicit ? { pkg } : {}),
        env: { TMPDIR: tmp, TMP: tmp, TEMP: tmp, PI_OFFLINE: '1' },
      };
      const resolve = (add: boolean) => resolveRun({ ...input, args: probe.args(add) });
      const capture = (input: Awaited<ReturnType<typeof resolve>>) =>
        fixture.capture({ ...input, args: [...input.args, '--extension', probe.extension] });

      await probe.writeProfile('selected');
      const selected = await resolve(true);
      const selectedOutput = await capture(selected);
      const tools = selected.tools ?? ['read', 'bash', 'edit', 'write', 'remove', 'move', 'copy'];
      await probe.verify(selectedOutput, true, tools);

      // The selected child changed YAML before reload. A fresh launch now applies that change.
      const empty = await resolve(false);
      expect(empty.scope).to.eql(selected.scope);
      expect(empty.tools).to.eql(selected.tools);
      await probe.verify(await capture(empty), false, tools);

      await probe.writeProfile();
      const omitted = await resolve(false);
      expect(omitted.scope).to.eql(selected.scope);
      expect(omitted.tools).to.eql(selected.tools);
      await probe.verify(await capture(omitted), false, tools);
    });
  }

  it('fixture scope → restores the parent temp environment after success and failure', async () => {
    const before = TEMP_ENV.map((key) => Deno.env.get(key));
    const failure = new Error('fixture body failed');
    const run = async (fail: boolean) => {
      await using fixture = await createHostFixture();
      expect(TEMP_ENV.map((key) => Deno.env.get(key))).to.eql(TEMP_ENV.map(() => fixture.tmp));
      if (fail) throw failure;
    };
    await run(false);
    expect(TEMP_ENV.map((key) => Deno.env.get(key))).to.eql(before);
    let thrown: unknown;
    try {
      await run(true);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).to.equal(failure);
    expect(TEMP_ENV.map((key) => Deno.env.get(key))).to.eql(before);
  });
});

async function copyAdmittedHost(
  paths: Awaited<ReturnType<typeof requireAdmittedHost>>['paths'],
  root: string,
) {
  await Fs.copy(paths.cache, PiArgs.toDenoDir(root), { throw: true });
  await Fs.copyFile(paths.config, Fs.join(root, 'deno.json'), { throw: true });
  await Fs.copyFile(paths.lock, Fs.join(root, 'deno.lock'), { throw: true });
}

/** Own the child and its files together: uncertain settlement must retain the fixture. */
async function createHostFixture(retain = false) {
  const packageRoot = Fs.resolve(import.meta.dirname ?? '.', '../..');
  const parent = Fs.join(packageRoot, '.tmp');
  await Fs.ensureDir(parent);
  const root = (await Fs.makeTempDir({ dir: parent, prefix: 'report-host.' })).absolute;
  const tmp = Fs.join(root, 'tmp');
  await Fs.ensureDir(tmp);
  let unsettled = false;
  let baselineArgs: readonly string[] | undefined;
  let baselineEnv: t.Process.Env | undefined;
  if (retain) console.info(`STARTUP evidence retained: ${root}`);

  // Both resolveRun and Raw.run read parent temp variables while assembling authority.
  // This single-host test owns that process-local scope for the fixture's entire lifetime.
  const previous = TEMP_ENV.map((key) => ({ key, value: Deno.env.get(key) }));
  for (const { key } of previous) Deno.env.set(key, tmp);

  return {
    root,
    tmp,
    async capture(input: t.PiCli.RunArgs, preload?: string): Promise<t.Process.CaptureOutput> {
      const captures: t.Process.CaptureOutput[] = [];
      let productionDir: string | undefined;
      await withInherit(async (request) => {
        expect(request.cmd, 'preserve the Deno subprocess boundary').to.eql('deno');
        for (const key of ['DENO_DIR', 'HOME', 'PI_CODING_AGENT_DIR', ...TEMP_ENV]) {
          expect(Path.Is.within(root, request.env?.[key]), `${key} must be fixture-owned`).to.eql(
            true,
          );
        }
        for (const name of ['read', 'write']) {
          const prefix = `--allow-${name}=`;
          const flags = request.args.filter((arg) => arg.startsWith(prefix));
          expect(flags, `one scoped ${name} grant`).to.have.length(1);
          const paths = flags[0].slice(prefix.length).split(',');
          expect(paths, `${name} includes owned temp state`).to.include(tmp);
          expect(paths, `${name} excludes the shared temp root`).not.to.include(parent);
          if (name === 'write') {
            expect(paths.every((path) => Path.Is.within(root, path))).to.eql(true);
          }
        }
        const launchArgs = [...request.args];
        const main = launchArgs.indexOf(input.pkg!);
        expect(main, 'official npm executable boundary').to.be.greaterThan(0);
        const flags = launchArgs.slice(0, main).filter((arg) => arg.startsWith('--preload'));
        expect(flags, 'exactly one production preload in the Deno prefix').to.have.length(1);
        const path = flags[0].slice('--preload='.length);
        productionDir = Fs.dirname(path);
        expect(Fs.dirname(productionDir)).to.eql(PiArgs.toTmpDir(root));
        expect(Fs.basename(productionDir)).to.match(/^pi-preload\./);
        expect(path).to.eql(Fs.join(productionDir, 'preload.mjs'));
        expect(launchArgs[main - 1]).to.eql(`--preload=${path}`);
        // Substitute only the asserted owned Deno flag; never filter Pi's passthrough argv.
        if (STARTUP) launchArgs.splice(main - 1, 1);
        const args = isolateHostArgs(launchArgs, input.pkg!, root);
        if (preload) {
          expect(args, 'only the preload flag may differ from baseline').to.eql(baselineArgs);
          expect(request.env, 'same isolated environment').to.eql(baselineEnv);
          expect(Path.Is.within(root, preload), 'owned adapter only').to.eql(true);
          args.splice(args.indexOf(input.pkg!), 0, `--preload=${preload}`);
        } else {
          baselineArgs = [...args];
          baselineEnv = { ...request.env };
        }
        const argv = args.slice(args.indexOf(input.pkg!) + 1);
        const expected = Fs.join(root, 'loader-argv.json');
        await Fs.writeJson(expected, argv, { throw: true });
        expect((await Fs.readJson(expected)).data, 'checked observer input before spawn').to.eql(
          argv,
        );
        unsettled = true;
        const output = await Process.capture({
          ...request,
          cmd: Deno.execPath(),
          args,
          // No ambient keys/proxies/Pi markers; no native run/FFI network escape lanes.
          clearEnv: true,
          executionTimeout: 120_000,
          maxStdoutBytes: 65_536,
          maxStderrBytes: 262_144,
        });
        captures.push(output);
        unsettled = output.outcome === 'failed' ||
          (output.outcome !== 'failed-to-start' && output.status === null);
        if (retain) {
          await Fs.write(
            Fs.join(root, preload ? 'startup.json' : 'baseline.json'),
            Json.stringify({
              deno: Deno.version,
              platform: Deno.build,
              executable: Deno.execPath(),
              args,
              env: request.env,
              ...('error' in output ? { error: Err.std(output.error) } : {}),
              ...Obj.pick(
                output,
                'outcome',
                'code',
                'signal',
                'termination',
                'stdoutTruncated',
                'stderrTruncated',
                'text',
              ),
            }),
            { throw: true },
          );
        }
        reportHostOutput(output);
        expectCompleteExit(output);
        expect(output.signal).to.eql(null);
        expect(output.termination).to.eql({ reason: null, actions: [] });
        expect(Cli.stripAnsi(output.text.stderr), 'permission denial stops the proof').not.to.match(
          /NotCapable|PermissionDenied|Requires .+ access/,
        );
        if (output.outcome !== 'exited') throw Err.std(`Host did not exit: ${output.outcome}`);
        return { code: output.code, success: output.success, signal: output.signal };
      }, () => Raw.run(input));
      if (productionDir) {
        expect(await Fs.exists(productionDir), 'production cleanup after confirmed exit').to.eql(
          false,
        );
      }
      expect(captures, 'exactly one selected CLI child').to.have.length(1);
      return captures[0];
    },
    async [Symbol.asyncDispose]() {
      // Restore even when uncertain child settlement requires retaining its files.
      for (const { key, value } of previous) {
        if (value === undefined) Deno.env.delete(key);
        else Deno.env.set(key, value);
      }
      if (unsettled) {
        throw Err.std(`Host settlement unconfirmed; fixture retained at ${root}`);
      }
      if (!retain) await Fs.remove(root);
    },
  };
}

/** Admit complete child evidence before interpreting any assembly positions. */
function expectHostAssembly(
  output: t.Process.CaptureOutput,
  invoked: string,
  profile: string,
  extension: string,
  outside: readonly string[],
  admitsSkills: boolean,
  inspector?: t.StringPath,
) {
  expect(output.success, output.text.stderr).to.eql(true);
  const text = `${output.text.stdout}\n${output.text.stderr}`;
  expect(text, 'extension errors cannot hide behind a zero exit').not.to.include(
    '"type":"extension_error"',
  );
  const lines = text.split('\n').filter((line) => line.startsWith(PREFIX));
  expect(lines, text).to.have.length(1);
  const observed: unknown = Json.parse(lines[0].slice(PREFIX.length));
  if (!Is.record(observed) || !Is.record(observed.positions)) {
    throw Err.std('Missing named host assembly evidence.');
  }

  const order = ['base', 'system', 'agents', 'context', 'filesystem', 'metadata', 'safety'];
  expect(Obj.keys(observed.positions)).to.have.members(order);
  let previous = -1;
  for (const name of order) {
    const position = observed.positions[name];
    if (!Is.num(position)) throw Err.std(`Missing host position: ${name}`);
    expect(position, `${name} must be present and follow its predecessor`).to.be.greaterThan(
      previous,
    );
    previous = position;
  }
  expect(observed.profile, 'selected profile reaches runtime metadata').to.eql(true);
  expect(observed.web, 'default public-web policy remains assembled').to.eql(true);
  expect(observed.skills, 'native skill advertisement applies only to selected paths').to.eql({
    directory: admitsSkills ? 1 : 0,
    file: admitsSkills,
    sibling: false,
    ambient: false,
    competing: false,
    collision: false,
    body: false,
  });
  expect(observed.fixture, 'fresh observer from this fixture').to.eql(profile);
  expect(observed.deno, 'actual child runtime').to.eql(Deno.version.deno);
  expect(observed.permissions, 'native lanes are denied as well as network/imports').to.eql(
    HOST_DENIED,
  );
  expect(observed.filesystem, 'sibling and admitted state are outside child authority').to.eql(
    outside.map((path) => ({ path, readGranted: false, writeGranted: false })),
  );
  if (!Is.array(observed.tools)) throw Err.std('Missing registered tools.');
  const pageTool = observed.tools.find((tool) => Is.record(tool) && tool.name === 'inspect_pdf_page');
  expect(Is.record(pageTool) ? pageTool.path : undefined).to.eql(inspector);
  expect(observed.pdfContracts).to.eql({ inspect: !!inspector, ocr: false });
  expect(observed.active).not.to.include('ocr_pdf');
  if (inspector) expect(observed.active).to.include('inspect_pdf_page');
  else expect(observed.active).not.to.include('inspect_pdf_page');
  for (const name of ['remove', 'move', 'copy']) {
    const tool = observed.tools.find((tool) => Is.record(tool) && tool.name === name);
    expect(Is.record(tool) ? tool.path : undefined, `generated extension owns ${name}`).to.eql(
      extension,
    );
    expect(observed.active, `filesystem tool ${name} is active`).to.include(name);
  }
  expectLoaderProbe(observed.loader, output, invoked, STARTUP);
  const shutdown = text.split('\n').filter((line) => line.startsWith(SHUTDOWN));
  // The event proves shutdown was observed, not whether the request or EOF caused it.
  expect(shutdown, 'one session_shutdown event with null stdin').to.have.length(1);
  expect(Json.parse(shutdown[0].slice(SHUTDOWN.length))).to.eql({ profile });
}

/**
 * Emit positions/booleans, never prompt bodies. session_start is not provider-payload evidence.
 * No generation request is submitted. Offline flags and child-side denials forbid startup traffic.
 */
function observerSource(profile: t.StringPath, outside: readonly string[], probe: string) {
  return Str.dedent(`
    import { createRequire } from 'node:module';
    export default function (pi) {
      const profile = ${Json.stringify(profile)};
      pi.on('session_shutdown', () => {
        console.info(${Json.stringify(SHUTDOWN)} + JSON.stringify({ profile }));
      });
      pi.on('session_start', async (_event, ctx) => {
        const text = ctx.getSystemPrompt();
        const permissions = {};
        for (const name of ${Json.stringify(Obj.keys(HOST_DENIED))}) {
          permissions[name] = (await Deno.permissions.query({ name })).state;
        }
        const filesystem = [];
        for (const path of ${Json.stringify(outside)}) {
          const read = await Deno.permissions.query({ name: 'read', path });
          const write = await Deno.permissions.query({ name: 'write', path });
          filesystem.push({ path, readGranted: read.state === 'granted', writeGranted: write.state === 'granted' });
        }
        // Native require → ESM keeps these files outside jiti's import transforms/VM.
        const loadProbe = createRequire(${Json.stringify(probe)});
        const loader = await loadProbe('./loader-probe.mjs').observe();
        console.info(${Json.stringify(PREFIX)} + JSON.stringify({
          loader,
          positions: {
            base: text.indexOf('You are an expert coding assistant.'),
            system: text.indexOf('${SECRET}_SYSTEM'),
            agents: text.indexOf('${SECRET}_AGENTS'),
            context: text.indexOf('${SECRET}_extra'),
            filesystem: text.indexOf('# Runtime Tool Contract: remove'),
            metadata: text.indexOf('# Runtime Metadata'),
            safety: text.lastIndexOf('Provenance/security gates are hard stops:'),
          },
          profile: text.includes(profile),
          web: text.includes('A human request to research, verify, check, or consult external web sources'),
          skills: {
            directory: text.split('Fixture skill summarize.').length - 1,
            file: text.includes('Fixture skill outline.'),
            sibling: text.includes('Fixture skill translate.'),
            ambient: text.includes('Fixture skill ambient.'),
            competing: text.includes('Fixture skill competing.'),
            collision: text.includes('Fixture skill collision.'),
            body: text.includes('${SECRET}_SKILL_BODY'),
          },
          pdfContracts: {
            inspect: text.includes('# Runtime Tool Contract: inspect_pdf_page'),
            ocr: text.includes('# Runtime Tool Contract: ocr_pdf'),
          },
          fixture: profile,
          deno: Deno.version.deno,
          permissions,
          filesystem,
          tools: pi.getAllTools().map((tool) => ({ name: tool.name, path: tool.sourceInfo.path })),
          active: pi.getActiveTools(),
        }));
        // Request shutdown; null-stdin EOF can independently cause the observed exit.
        ctx.shutdown();
      });
    }
  `);
}
