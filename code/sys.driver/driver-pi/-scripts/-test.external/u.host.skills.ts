import { PiArgs } from '../../src/m.cli/u/u.args.ts';
import { expect, Fs, Json, Str, type t } from '../common.ts';

const MARK = 'SYS_HOST_SKILLS';
const BODY = 'Current fixture instructions. Do not execute the bundled script.';
const INVOCATION = '/skill:brief fixture argument';
// Repeat a literal file. Symlink traversal is a separate proof, not a reload prerequisite.
const OUTLINE = 'shared/flat/outline.md';
const SELECTED = ['.pi/skills', OUTLINE, OUTLINE, 'shared/collision.md'];
const FIRST = ['collection', 'outline', 'single', 'summarize'];
const RELOADED = ['brief', ...FIRST];

/** Prepare a print-mode probe using Pi's real command reload and pre-provider prompt hooks. */
export async function prepareSkillReload(root: string, config: string, outside: string) {
  const profile = { tools: { zip: { enabled: false }, ocr: { pdf: { enabled: false } } } };
  const closed = Fs.join(root, 'closed-profile.json');
  await Fs.writeJson(closed, { ...profile, skills: [] }, { throw: true });
  const agent = PiArgs.toAgentDir(root);
  const fixtures = [
    ['.pi/skills/summarize/SKILL.md', 'summarize'],
    ['.pi/skills/collection.md', 'collection'],
    ['.pi/skills/single/SKILL.md', 'single'],
    ['.pi/skills/single/hidden/SKILL.md', 'hidden'],
    [OUTLINE, 'outline'],
    ['shared/collision.md', 'summarize', 'collision'],
    ['nested/.pi/skills/project/SKILL.md', 'project'],
    [Fs.join(agent, 'skills/user/SKILL.md'), 'user'],
    ['settings-skill/SKILL.md', 'settings'],
    ['local-package/skills/package/SKILL.md', 'package'],
  ] as const;
  for (const [file, name, label] of fixtures) await writeSkill(Fs.resolve(root, file), name, label);
  await Fs.writeJson(Fs.join(root, 'local-package/package.json'), {
    name: 'fixture-resources',
    pi: { skills: ['skills'] },
  }, { throw: true });
  await Fs.writeJson(Fs.join(agent, 'settings.json'), {
    skills: [Fs.join(root, 'settings-skill')],
    packages: [Fs.join(root, 'local-package')],
    defaultProvider: 'fixture',
    defaultModel: 'prompt-probe',
  }, { throw: true });

  const staged = Fs.join(root, 'staged');
  const initial = Fs.join(staged, 'initial.md');
  const current = Fs.join(staged, 'current.md');
  const translate = Fs.join(staged, 'translate.md');
  const brief = Fs.join(root, '.pi/skills/brief/SKILL.md');
  // A parent-directory scan would admit this adjacent Markdown file on reload.
  const sibling = Fs.join(root, Fs.dirname(OUTLINE), 'translate.md');
  const script = Fs.join(Fs.dirname(brief), 'fixture.sh');
  const executed = Fs.join(root, 'script-executed');
  await writeSkill(initial, 'brief');
  await writeSkill(current, 'brief', 'brief', `Run fixture.sh with '${executed}'.\n\n${BODY}`);
  await writeSkill(translate, 'translate');
  await Fs.ensureDir(Fs.dirname(brief));
  await Fs.write(script, '#!/bin/sh\ntouch "$1"\n', { throw: true });

  const extension = Fs.join(root, 'observe-skills.mjs');
  const observer = Str.dedent(`
    import { copyFile, readFile } from 'node:fs/promises';
    import { argv } from 'node:process';
    import { loadSkills } from '@earendil-works/pi-coding-agent';
    export default function (pi) {
      pi.registerProvider('fixture', {
        baseUrl: 'https://fixture.invalid', apiKey: 'test-only', api: 'fixture-probe',
        models: [{ id: 'prompt-probe', name: 'Fixture', input: ['text'], reasoning: false,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 8192,
          maxTokens: 1024 }],
        streamSimple() {
          console.error('${MARK} unexpected provider dispatch');
          throw new Error('Provider dispatch must not occur in this proof.');
        },
      });
      pi.on('session_start', (event, ctx) => {
        const prompt = ctx.getSystemPrompt();
        const labels = [...prompt.matchAll(/Skill fixture: ([a-z]+)[.]/g)].map((m) => m[1]).sort();
        console.info('${MARK} catalog ' + event.reason + ' ' + labels.join(','));
        console.info('${MARK} tools ' + pi.getActiveTools().slice().sort().join(','));
        // Print mode exposes the catalog, not its diagnostics. Exercise Pi's public loader on
        // the same resolved CLI inputs; this is not an assertion about TUI or stderr rendering.
        const skillPaths = argv.flatMap((arg, i) => arg === '--skill' ? [argv[i + 1]] : []);
        const { diagnostics } = loadSkills({
          cwd: ctx.cwd, agentDir: ${Json.stringify(agent)}, skillPaths, includeDefaults: false,
        });
        console.info('${MARK} diagnostics ' + diagnostics.length);
        for (const { type, collision } of diagnostics) {
          if (type === 'collision') {
            console.info('${MARK} collision ' + [collision.resourceType, collision.name,
              collision.winnerPath, collision.loserPath].join(' '));
          }
        }
      });
      pi.registerCommand('fixture-reload', {
        description: 'Reload fixture resources without contacting a provider',
        async handler(args, ctx) {
          if (args === 'add') {
            await copyFile(${Json.stringify(initial)}, ${Json.stringify(brief)});
            await copyFile(${Json.stringify(translate)}, ${Json.stringify(sibling)});
            await copyFile(${Json.stringify(closed)}, ${Json.stringify(config)});
          }
          await ctx.reload();
          // Replace the body after reload: expansion must read the current file, not the catalog.
          if (args === 'add') await copyFile(${Json.stringify(current)}, ${Json.stringify(brief)});
        },
      });
      pi.on('before_agent_start', async (event, ctx) => {
        ctx.abort();
        const prompt = event.prompt;
        if (prompt === ${Json.stringify(INVOCATION)}) console.info('${MARK} unexpanded');
        if (prompt.includes(${Json.stringify(BODY)}) && prompt.endsWith('\\n\\nfixture argument')) {
          console.info('${MARK} expanded current body with arguments');
        }
        await readFile(${Json.stringify(outside)}).then(
          () => console.error('${MARK} unexpected read grant'),
          (err) => console.info('${MARK} canary ' + (err.name === 'NotCapable' || err.code === 'EACCES')),
        );
      });
    }
  `);
  await Fs.write(extension, observer, { throw: true });

  return {
    extension,
    async writeProfile(skills?: 'selected' | 'empty') {
      await Fs.writeJson(config, {
        ...profile,
        ...(skills && { skills: skills === 'selected' ? SELECTED : [] }),
      }, { throw: true });
    },
    args(add: boolean) {
      const reload = add ? '/fixture-reload add' : '/fixture-reload';
      return ['--mode', 'json', '--no-session', '--offline', reload, INVOCATION];
    },
    async verify(output: t.Process.CaptureOutput, selected: boolean, tools: readonly string[]) {
      const text = `${output.text.stdout}\n${output.text.stderr}`;
      expect(output.success, text).to.eql(true);
      if (selected) {
        expect(await Fs.exists(sibling), 'the adjacent skill must be present after reload')
          .to.eql(true);
      }
      const observed = text.split('\n').filter((line) => line.startsWith(`${MARK} `));
      const active = [...tools].sort().join(',');
      const winner = Fs.join(root, '.pi/skills/summarize/SKILL.md');
      const loser = Fs.join(root, 'shared/collision.md');
      const diagnostics = selected
        ? [`${MARK} diagnostics 1`, `${MARK} collision skill summarize ${winner} ${loser}`]
        : [`${MARK} diagnostics 0`];
      expect(observed, observed.join('\n')).to.eql([
        `${MARK} catalog startup ${selected ? FIRST.join(',') : ''}`,
        `${MARK} tools ${active}`,
        ...diagnostics,
        `${MARK} catalog reload ${selected ? RELOADED.join(',') : ''}`,
        `${MARK} tools ${active}`,
        ...diagnostics,
        `${MARK} ${selected ? 'expanded current body with arguments' : 'unexpanded'}`,
        `${MARK} canary true`,
      ]);
      expect(await Fs.exists(executed), 'expansion must not execute the script').to.eql(false);
    },
  } as const;
}

async function writeSkill(path: string, name: string, label = name, body = 'Initial body.') {
  const frontmatter = Str.dedent(`
    ---
    name: ${name}
    description: 'Skill fixture: ${label}.'
    ---
  `);
  await Fs.ensureDir(Fs.dirname(path));
  await Fs.write(path, `${frontmatter}\n\n${body}\n`, { throw: true });
}
