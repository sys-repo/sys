import {
  act,
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  Is,
  it,
  Schedule,
  TestReact,
} from '../../../-test.ts';
import { SAMPLE, type SampleKind } from '../-spec/-samples.tsx';
import { Root } from '../-spec/-ui.Root.tsx';
import { Samples } from '../-spec/-ui.Samples.tsx';
import { Signal } from '../common.ts';
import { toReorderModel } from '../u/u.reorder.ts';
import { currentBoundary, currentSelector, cursorRoot, selectElement } from './u.fixture.cursor.ts';
import { keydown } from './u.fixture.keyboard.ts';

describe('KeyValue', () => {
  describe('spec samples', () => {
    it('single-table presets → nonempty, repeatable reorder IDs', () => {
      const samples: SampleKind[] = [
        'simple',
        'comprehensive',
        'action-buttons',
        'opacity',
        'links',
        'recursive',
        'reorder',
      ];

      samples.forEach((sample) => {
        const ids = () => toReorderModel(SAMPLE.items(sample) ?? [])?.ids;
        const first = ids();
        expect(first, sample).to.be.an('array').that.is.not.empty;
        expect(ids(), sample).to.eql(first);
      });
    });
  });

  describe('shared-cursor specimen', () => {
    DomMock.init({ beforeEach, afterEach });

    it('shared cursor in A → host reset selects B without a table request', async () => {
      const { createDebugSignals } = await import('../-spec/-SPEC.Debug.tsx');
      const debug = createDebugSignals();
      debug.reset();
      const Fixture = () => {
        Signal.useRedrawEffect(debug.listen);
        return (
          <>
            <Samples debug={debug} />
            <Root debug={debug} />
          </>
        );
      };
      const res = await TestReact.render(<Fixture />, { strict: false });
      try {
        const sample = [...res.container.querySelectorAll<HTMLElement>('[role="button"]')]
          .find((el) => el.textContent === 'Shared cursor');
        if (Is.nil(sample)) throw new Error('Shared cursor sample missing from Samples.');
        await act(async () => {
          sample.click();
          await Schedule.micro();
        });
        const first = cursorRoot(selectElement(res.container, '[aria-label="Table A"]'));
        const second = cursorRoot(selectElement(res.container, '[aria-label="Table B"]'));
        const save = selectElement(first, '[role="button"]');
        const expectCounts = (requests: number, presses: number) => {
          expect(res.container.textContent).to.include(`Cursor requests: ${requests}`);
          expect(res.container.textContent).to.include(`Save presses: ${presses}`);
        };
        act(() => save.focus());
        keydown(save, 'Enter');
        expectCounts(0, 1);
        act(() => second.focus());
        keydown(second, 'Escape');
        act(() => first.focus());
        keydown(first, 'Enter');
        expect(currentBoundary(first).textContent).to.include('name');
        expectCounts(2, 1);

        act(() => selectElement(res.container, 'button').click());
        expect(first.querySelector(currentSelector)).to.eql(null);
        expect(currentBoundary(second).textContent).to.include('status');
        expectCounts(0, 0);
      } finally {
        act(() => res.dispose());
        await Schedule.micro();
      }
    });
  });
});
