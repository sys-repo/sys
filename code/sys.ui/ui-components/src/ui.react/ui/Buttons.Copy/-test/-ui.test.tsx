import { Button, Buttons } from '@sys/ui-components/react/button';
import { useState } from 'react';
import {
  act,
  afterAll,
  beforeAll,
  describe,
  DomMock,
  expect,
  it,
  TestReact,
  Time,
  within,
} from '../../../-test.ts';
import { ruleText } from '../../Button/-test/u.fixture.focus.ts';
import { key } from '../../Button/-test/u.fixture.ts';
import { Color, D, Icons, Style, type t } from '../common.ts';

describe('Buttons.Copy', () => {
  DomMock.init({ beforeAll, afterAll });

  it('the public Glyph renders status without adding a control or live region', async () => {
    const statuses: (t.CopyButton.Status | undefined)[] = [
      undefined,
      { kind: 'idle' },
      { kind: 'failed', id: 1 },
      { kind: 'copied', id: 2 },
    ];
    using view = await TestReact.render(
      <div style={{ color: Color.BLUE }}>
        {statuses.map((status, i) => <Buttons.Copy.Glyph key={i} status={status} />)}
      </div>,
    );
    using reference = await TestReact.render(
      <>
        <Icons.Copy.Basic as='span' size={16} />
        <Icons.Copy.Tick as='span' size={16} />
      </>,
    );
    const ui = within(view.container);
    const icons = [...view.container.querySelectorAll('[aria-hidden="true"] svg')];
    const [basic, tick] = [...reference.container.querySelectorAll('svg')];
    const win = view.container.ownerDocument.defaultView!;
    const restColor = win.getComputedStyle(view.container.firstElementChild!).color;
    const successColor = Color.darken(Color.GREEN, 6);
    expect(icons.map((svg) => svg.innerHTML)).to.eql([
      basic.innerHTML,
      basic.innerHTML,
      basic.innerHTML,
      tick.innerHTML,
    ]);
    for (const svg of icons) {
      expect([svg.getAttribute('width'), svg.getAttribute('height')]).to.eql(['16', '16']);
    }
    const colors = icons.map((svg) => win.getComputedStyle(svg).color);
    expect(colors).to.eql([restColor, restColor, restColor, successColor]);
    expect(ui.queryByRole('button', { hidden: true })).to.equal(null);
    expect(ui.queryByRole('status', { hidden: true })).to.equal(null);
    expect(view.container.querySelector('[tabindex], [aria-live]')).to.equal(null);
  });

  it('plain Copy leaves reporting to the host and allows another press during a write', async () => {
    const thrown = new Error('sync write failure');
    const rejected = new Error('async write failure');
    const pending = Promise.withResolvers<void>();
    const calls: unknown[][] = [];
    const reported: unknown[] = [];
    function write() {
      if (calls.length === 1) throw thrown;
      return calls.length === 2 ? pending.promise : Promise.resolve();
    }
    async function copy(...args: unknown[]) {
      calls.push(args);
      try {
        await write();
      } catch (error) {
        reported.push(error);
      }
    }

    using view = await TestReact.render(<Buttons.Copy.UI onCopy={copy} />);
    const ui = within(view.container);
    const control = ui.getByRole('button', { name: 'Copy' });
    const press = () => act(async () => control.click());
    const status = () => ui.queryByRole('status');
    const glyph = () => control.querySelector('svg')?.innerHTML;
    const basic = glyph();
    const svg = control.querySelector('svg');
    expect([svg?.getAttribute('width'), svg?.getAttribute('height')]).to.eql(['16', '16']);
    expect(status()).to.equal(null);

    await press();
    expect(reported).to.eql([thrown]);
    await press();
    expect(status()).to.equal(null);
    await press();
    expect(calls).to.eql([[], [], []]);
    expect(reported).to.eql([thrown]);

    await act(async () => pending.reject(rejected));
    expect(reported).to.eql([thrown, rejected]);
    expect(glyph()).to.eql(basic);
    expect(status()).to.equal(null);
  });

  it('reports only confirmed completion without changing focus or glyph size', async () => {
    const pending = Promise.withResolvers<void>();
    let writes = 0;
    using view = await TestReact.render(
      <Buttons.Copy.Confirmed
        tooltip='Copy to clipboard'
        size={27}
        onCopy={() => {
          writes++;
          return pending.promise;
        }}
      />,
    );
    const ui = within(view.container);
    const control = ui.getByRole<HTMLElement>('button', { name: 'Copy' });
    const status = ui.getByRole('status');
    const glyph = () => control.querySelector('svg')?.innerHTML;
    const viewport = () => {
      const svg = control.querySelector('svg');
      return [svg?.getAttribute('width'), svg?.getAttribute('height')];
    };
    const basic = glyph();
    expect(viewport()).to.eql(['27', '27']);
    expect(control.querySelector('[aria-hidden="true"] svg')).not.to.equal(null);
    expect(control.tabIndex).to.eql(0);
    expect(control.hasAttribute('aria-pressed')).to.eql(false);
    expect(control.textContent).to.eql('');
    expect(control.title).to.eql('Copy to clipboard');
    await act(() => control.focus());
    key(control, 'keydown', ' ');
    key(control, 'keyup', ' ');
    expect(writes).to.eql(1);
    await act(() => control.click());
    expect(writes).to.eql(1);
    expect(status.textContent).to.eql('');
    expect(glyph()).to.eql(basic);
    await act(() => {
      pending.resolve();
      return pending.promise;
    });
    expect(status.textContent).to.eql('Copied');
    expect(glyph()).not.to.eql(basic);
    expect(viewport()).to.eql(['27', '27']);
    expect(document.activeElement).to.equal(control);
    await act(async () => await Time.wait(D.statusDelay + 100));
    expect(status.textContent).to.eql('');
    expect(glyph()).to.eql(basic);
  });

  it('requires both a write handler and an enabled button', async () => {
    let writes = 0;
    using view = await TestReact.render(
      <>
        <Buttons.Copy.UI enabled aria-label='Plain' />
        <Buttons.Copy.Confirmed enabled aria-label='Confirmed' />
        <Buttons.Copy.Confirmed
          enabled={false}
          aria-label='Unavailable'
          onCopy={async () => {
            writes++;
          }}
        />
      </>,
    );
    const ui = within(view.container);
    for (const name of ['Plain', 'Confirmed', 'Unavailable']) {
      const control = ui.getByRole('button', { name });
      expect(control.getAttribute('aria-disabled')).to.eql('true');
      expect(control.tabIndex).to.eql(-1);
      await act(() => control.click());
    }
    expect(writes).to.eql(0);
  });

  it('preserves cleared and custom focus styles alongside padding', async () => {
    const clear = { Padding: 4, ':focus-visible': undefined };
    const replace = { Padding: 4, ':focus-visible': { outline: '3px dashed orange' } };
    using view = await TestReact.render(
      <>
        <Buttons.Copy.UI aria-label='Clear Copy focus' style={clear} onCopy={async () => {}} />
        <Buttons.Copy.Confirmed
          aria-label='Custom Copy focus'
          style={replace}
          onCopy={async () => {}}
        />
      </>,
    );
    const ui = within(view.container);
    const rules = Style.Dom.stylesheet().rules.items;
    const root = ui.getByRole('button', { name: 'Clear Copy focus' });
    expect(ruleText(root)).to.include('padding-top: 4px;');
    const focus = rules.find((rule) => rule.selector === `.${root.className}:focus-visible`);
    expect(focus).to.eql(undefined);
    const custom = ui.getByRole('button', { name: 'Custom Copy focus' });
    expect(ruleText(custom, ':focus-visible')).to.include('outline: 3px dashed orange;');
  });

  it('does not forward a linked label from a structurally typed spread', async () => {
    let calls = 0;
    const input = {
      label: <a href='#leaked'>Leaked caption</a>,
      onCopy() {
        calls++;
        return Promise.resolve();
      },
    };
    using view = await TestReact.render(<Buttons.Copy.UI {...input} />);
    const ui = within(view.container);
    const control = ui.getByRole('button', { name: 'Copy' });
    expect(ui.getAllByRole('button')).to.eql([control]);
    expect(ui.queryByRole('link')).to.equal(null);
    expect(control.textContent).to.eql('');
    await act(() => control.click());
    expect(calls).to.eql(1);
  });

  it('throw → rejection → success: each result updates the same live region', async () => {
    const error = new Error('private fixture');
    let calls = 0;
    function write() {
      if (++calls === 1) throw error;
      return calls === 2 ? Promise.reject(error) : Promise.resolve();
    }
    using view = await TestReact.render(<Buttons.Copy.Confirmed onCopy={write} />);
    const ui = within(view.container);
    const control = ui.getByRole('button', { name: 'Copy' });
    const status = ui.getByRole('status');
    const glyph = () => control.querySelector('svg')?.innerHTML;
    const basic = glyph();
    const mutations: MutationRecord[] = [];
    const { MutationObserver } = status.ownerDocument.defaultView!;
    const observer = new MutationObserver((records) => mutations.push(...records));
    observer.observe(status, { childList: true, characterData: true, subtree: true });

    try {
      await act(() => control.focus());
      for (const attempt of [1, 2]) {
        mutations.length = 0;
        await act(async () => control.click());
        expect(calls).to.eql(attempt);
        expect(ui.getByRole('status')).to.equal(status);
        expect(status.textContent).to.eql('Copy failed');
        expect(mutations.length, `failure ${attempt} must update the live region`).to.be.above(0);
        expect(view.container.textContent).not.to.include(error.message);
        expect(glyph()).to.eql(basic);
      }

      await act(async () => control.click());
      expect(calls).to.eql(3);
      expect(ui.getByRole('status')).to.equal(status);
      expect(status.textContent).to.eql('Copied');
      expect(glyph()).not.to.eql(basic);
      expect(document.activeElement).to.equal(control);
    } finally {
      observer.disconnect();
    }
  });

  it('joins one pending attempt through two triggers and reports a single outcome', async () => {
    const write = Promise.withResolvers<void>();
    const attempts: Promise<void>[] = [];
    let writes = 0;
    let handled = 0;
    function Fixture() {
      const { activate, status } = Buttons.Copy.useAction(() => {
        return ++writes === 1 ? write.promise : Promise.resolve();
      });
      function trigger() {
        const attempt = activate();
        async function observe() {
          await attempt;
          handled++;
        }
        attempts.push(observe());
        return attempt;
      }
      return (
        <>
          <Buttons.Copy.UI onCopy={trigger} status={status} />
          <Button onClick={trigger}>Copy elsewhere</Button>
        </>
      );
    }
    using view = await TestReact.render(<Fixture />);
    const ui = within(view.container);
    const copy = ui.getByRole('button', { name: 'Copy' });
    const elsewhere = ui.getByRole('button', { name: 'Copy elsewhere' });
    const region = ui.getByRole('status');
    const glyph = () => copy.querySelector('svg')?.innerHTML;
    const basic = glyph();
    await act(async () => {
      elsewhere.click();
      expect(writes).to.eql(1); // The writer runs during activation, not in a later task.
    });
    await act(async () => copy.click());
    expect(attempts.length).to.eql(2);
    expect(handled).to.eql(0);
    expect(writes).to.eql(1);
    expect(region.textContent).to.eql('');
    await act(async () => {
      write.reject(new Error('private fixture'));
      await Promise.all(attempts);
    });
    expect(handled).to.eql(2);
    expect(ui.getByRole('status')).to.equal(region);
    expect(region.textContent).to.eql('Copy failed');
    expect(glyph()).to.eql(basic);
    await act(async () => copy.click());
    expect(writes).to.eql(2);
    expect(region.textContent).to.eql('Copied');
    expect(glyph()).not.to.eql(basic);
  });

  it('ignores an old completion while its replacement is waiting for a write', async () => {
    const a = Promise.withResolvers<void>();
    const b = Promise.withResolvers<void>();
    const calls: string[] = [];
    function Fixture() {
      const [id, replace] = useState('A');
      return (
        <>
          <Buttons.Copy.Confirmed
            key={id}
            aria-label={`Copy ${id}`}
            onCopy={() => {
              calls.push(id);
              return (id === 'A' ? a : b).promise;
            }}
          />
          <Button onClick={() => replace('B')}>Replace</Button>
        </>
      );
    }
    using view = await TestReact.render(<Fixture />);
    const ui = within(view.container);
    const press = (name: string) => act(async () => ui.getByRole('button', { name }).click());
    const status = () => ui.getByRole('status').textContent;
    await press('Copy A');
    await press('Replace');
    await press('Copy B');
    await act(() => {
      a.resolve();
      return a.promise;
    });
    expect(status()).to.eql('');
    await press('Copy B');
    expect(calls).to.eql(['A', 'B']);
    await act(() => {
      b.resolve();
      return b.promise;
    });
    expect(status()).to.eql('Copied');
  });
});
