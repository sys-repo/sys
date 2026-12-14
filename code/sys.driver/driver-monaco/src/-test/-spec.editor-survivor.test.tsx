import type { TestSuiteModel } from '@sys/testing/t';
import { act, afterAll, beforeAll, describe, expect, Is, it, Schedule } from '../-test.ts';
import { Specs } from './-specs.ts';
import { mountHost, offlineEditors, rendered } from './u.fixture.editor-survivor.tsx';

type EditorFixture = Awaited<ReturnType<typeof offlineEditors>>;
type RevealEditor = (fixture: EditorFixture, container: HTMLElement) => Promise<void>;
type MountOrder = 'first' | 'second';

describe('Monaco specimens: two editors share one document', () => {
  let fixture: EditorFixture;
  beforeAll(async () => void (fixture = await offlineEditors()));
  afterAll(() => fixture?.[Symbol.asyncDispose]());

  describe('CRDT binding', () => {
    let suite: TestSuiteModel;
    beforeAll(async () => {
      suite = await loadSuite(fixture, 'driver.monaco: m.Crdt ← (editor binding)');
    });

    it('first mount leaves → second stays bound', () => {
      return verifySurvivor(fixture, suite, 'first', openCrdtEditor);
    });
    it('second mount leaves → first stays bound', () => {
      return verifySurvivor(fixture, suite, 'second', openCrdtEditor);
    });
  });

  describe('YamlEditor', () => {
    let suite: TestSuiteModel;
    beforeAll(async () => {
      suite = await loadSuite(fixture, 'driver.monaco: ui.YamlEditor');
    });

    it('first mount leaves → second stays bound', () => verifySurvivor(fixture, suite, 'first'));
    it('second mount leaves → first stays bound', () => verifySurvivor(fixture, suite, 'second'));
  });
});

async function loadSuite(fixture: EditorFixture, key: string) {
  const { default: suite } = await Specs[key]();
  fixture.storage.setItem(`dev:${suite.description}`, '{"path":["source"],"render":true}');
  return await suite.init();
}

async function verifySurvivor(
  fixture: EditorFixture,
  suite: TestSuiteModel,
  leaving: MountOrder,
  reveal?: RevealEditor,
) {
  const result = await fixture.repo.create({ source: 'seed' });
  if (!result.ok) throw result.error;
  const doc = result.doc;
  fixture.url.searchParams.set('doc', doc.id);

  using first = await mountHost(suite);
  using second = await mountHost(suite);
  await reveal?.(fixture, first.container);
  const firstModel = await rendered(() => fixture.model(first.container));
  const secondModel = await rendered(() => fixture.model(second.container));

  function expectSharedText(text: string) {
    expect(doc.current.source, 'document source').to.equal(text);
    expect(firstModel.getValue(), 'first editor').to.equal(text);
    expect(secondModel.getValue(), 'second editor').to.equal(text);
  }

  expect(firstModel).not.to.equal(secondModel);
  expectSharedText('seed');
  await applyTextChange(() => firstModel.setValue('seedA'));
  expectSharedText('seedA');
  await applyTextChange(() => secondModel.setValue('seedAB'));
  expectSharedText('seedAB');

  const [departing, remaining] = leaving === 'first' ? [first, second] : [second, first];
  await act(() => departing.reset());
  departing.dispose();

  // Look up the editor in the remaining host: a detached model could still have a binding.
  const survivor = await rendered(() => fixture.model(remaining.container));
  await applyTextChange(() => survivor.setValue('seedABC'));
  expect(doc.current.source).to.equal('seedABC');
  await applyTextChange(() => doc.change((draft) => void (draft.source = 'remote')));
  expect(fixture.model(remaining.container)?.getValue()).to.equal('remote');
}

/** Only the CRDT specimen starts behind a load button; it may already be open on the next run. */
async function openCrdtEditor(fixture: EditorFixture, container: HTMLElement) {
  const target = await rendered(() => {
    const editor = fixture.model(container);
    if (!Is.nil(editor)) return editor;
    const buttons = container.querySelectorAll<HTMLElement>('[role=button]');
    return [...buttons].find((button) => button.textContent?.includes('load:'));
  });
  if ('click' in target) await act(() => target.click());
}

/** Flush the text change and its asynchronous delivery before comparing text. */
async function applyTextChange(change: () => void) {
  await act(async () => {
    change();
    await Schedule.macro();
  });
  await act(() => Schedule.macro());
}
