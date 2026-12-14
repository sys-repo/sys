import React from 'react';
import { afterAll, beforeAll, describe, DomMock, expect, it, TestReact } from '../../../-test.ts';
import type { t } from '../common.ts';
import { KeyValue } from '../mod.ts';
import { firstChild, row, selectElement, target } from './u.fixture.cursor.ts';
import { keydown, keyup } from './u.fixture.keyboard.ts';

describe('KeyValue.ActionButton: shared Button integration', () => {
  // Generated stylesheet rules share the document's lifetime.
  DomMock.init({ beforeAll, afterAll });

  it('table and compact action share settled focus ink, with clearance sized to each', async () => {
    const items = [{ id: 'action', k: 'Action', v: <KeyValue.ActionButton label='Save' /> }];
    const res = await TestReact.render(<KeyValue.UI items={items} cursor={{ onChange() {} }} />);
    try {
      const root = firstChild(res.container);
      const action = selectElement(root, '[role="button"]');
      const view = root.ownerDocument.defaultView!;
      const table = view.getComputedStyle(root);
      const button = view.getComputedStyle(action);
      const rest = button.getPropertyValue('--sys-button-focus-rest').trim();
      expect(rest).not.to.eql('');
      expect(table.getPropertyValue('--sys-keyvalue-focus-rest').trim()).to.eql(rest);
      expect(table.getPropertyValue('--sys-keyvalue-focus-offset').trim()).to.eql('3px');
      expect(button.getPropertyValue('--sys-button-focus-offset').trim()).to.eql('1px');
    } finally {
      React.act(() => res.dispose());
    }
  });

  it('description IDs update and clear on the same focused action', async () => {
    let describeBy: (ids?: string) => void;
    const Probe = () => {
      const [ids, setIds] = React.useState<string | undefined>('run-help run-limit');
      describeBy = setIds;
      return (
        <>
          <p id='run-help'>Runs the selected job.</p>
          <p id='run-limit'>Only one job can run at a time.</p>
          <KeyValue.ActionButton label='Run' tooltip='Start job' aria-describedby={ids} />
        </>
      );
    };
    const res = await TestReact.render(<Probe />);
    try {
      const action = selectElement(res.container, '[role="button"]');
      React.act(() => action.focus());
      expect(action.getAttribute('aria-describedby')).to.eql('run-help run-limit');
      for (const ids of ['run-limit', undefined]) {
        React.act(() => describeBy(ids));
        expect(document.activeElement).to.equal(action);
        expect(action.getAttribute('aria-describedby')).to.eql(ids ?? null);
      }
    } finally {
      React.act(() => res.dispose());
    }
  });

  for (const reorder of [false, true]) {
    const layout = reorder ? 'reorder' : 'static';
    it(`${layout}: activation stays with the focused action → navigation stays with the root`, async () => {
      let actions = 0;
      const changes: t.KeyValue.Cursor.Change[] = [];
      const value = <KeyValue.ActionButton label='Run' onClick={() => actions++} />;
      const items = [{ id: 'alpha', k: 'Action', v: value }, row('bravo')];
      const res = await TestReact.render(
        <KeyValue.UI
          items={items}
          reorder={reorder ? { onChange() {} } : undefined}
          cursor={{ model: { current: target('alpha') }, onChange: (e) => changes.push(e) }}
        />,
      );
      try {
        const root = firstChild(res.container);
        const action = selectElement(res.container, '[role="button"]');
        expect(action.tabIndex).to.eql(0);
        React.act(() => action.focus());
        expect(document.activeElement).to.equal(action);

        for (const input of ['Enter', ' ']) {
          const before = actions;
          keydown(action, input);
          keyup(action, input);
          expect(actions).to.eql(before + 1);
        }

        const arrow = keydown(action, 'ArrowDown');
        expect(arrow.defaultPrevented).to.eql(false);
        expect(changes).to.eql([]);
        expect(document.activeElement).to.equal(action);

        React.act(() => root.focus());
        const navigation = keydown(root, 'ArrowDown');
        const paths = changes.map((e) => e.next.current?.path);
        expect(navigation.defaultPrevented).to.eql(true);
        expect(paths).to.eql([['bravo']]);
        expect(actions).to.eql(2);
      } finally {
        React.act(() => res.dispose());
      }
    });
  }

  it('disabled action → removed from tab order and unable to activate', async () => {
    let actions = 0;
    const onClick = () => actions++;
    const value = <KeyValue.ActionButton label='Run' enabled={false} onClick={onClick} />;
    const items = [{ id: 'action', k: 'Action', v: value }];
    const res = await TestReact.render(<KeyValue.UI items={items} />);
    try {
      const action = selectElement(res.container, '[role="button"]');
      expect(action.tabIndex).to.eql(-1);
      expect(action.getAttribute('aria-disabled')).to.eql('true');

      React.act(() => action.focus());
      expect(document.activeElement).to.equal(action);
      for (const input of ['Enter', ' ']) {
        keydown(action, input);
        keyup(action, input);
      }
      expect(actions).to.eql(0);

      React.act(() => {
        DomMock.Mouse.activate(action);
        action.click();
      });
      expect(actions).to.eql(0);
    } finally {
      React.act(() => res.dispose());
    }
  });
});
