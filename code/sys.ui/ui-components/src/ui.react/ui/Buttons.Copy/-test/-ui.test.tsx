import { Button } from '@sys/ui-components/react/button';
import { Buttons } from '@sys/ui-components/react/buttons';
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
import { Color, D, Style } from '../common.ts';

describe('Buttons.Copy', () => {
  DomMock.init({ beforeAll, afterAll });

  it('reports only confirmed completion without changing focus or glyph size', async () => {
    const pending = Promise.withResolvers<void>();
    const calls: string[] = [];
    using view = await TestReact.render(
      <>
        <Buttons.Copy
          tooltip='Copy to clipboard'
          onCopy={(e) => {
            calls.push(e.type);
            return pending.promise;
          }}
        />
        <Buttons.Copy
          aria-label='Disabled copy'
          size={27}
          enabled={false}
          onCopy={() => {
            calls.push('disabled');
            return Promise.resolve();
          }}
        />
      </>,
    );
    const ui = within(view.container);
    const control = ui.getByRole<HTMLElement>('button', { name: 'Copy' });
    const disabled = ui.getByRole<HTMLElement>('button', { name: 'Disabled copy' });
    const status = ui.getAllByRole('status')[0]!;
    const glyph = () => control.querySelector('svg')?.innerHTML;
    const viewport = (el: HTMLElement) => {
      const svg = el.querySelector('svg');
      return [svg?.getAttribute('width'), svg?.getAttribute('height')];
    };
    const basic = glyph();
    expect(basic).not.to.eql(undefined);
    expect(viewport(control)).to.eql(['16', '16']);
    expect(viewport(disabled)).to.eql(['27', '27']);
    expect(control.querySelector('[aria-hidden="true"] svg')).not.to.equal(null);
    expect(ruleText(control)).to.include(`background-color: ${Color.ruby(false)};`);
    expect([control.tabIndex, disabled.tabIndex]).to.eql([0, -1]);
    expect(control.hasAttribute('aria-pressed')).to.eql(false);
    expect(control.textContent).to.eql('');
    expect(control.title).to.eql('Copy to clipboard');
    await act(() => control.focus());
    key(control, 'keydown', ' ');
    key(control, 'keyup', ' ');
    expect(calls).to.eql(['click']);
    await act(() => {
      control.click();
      disabled.click();
    });
    expect(calls).to.eql(['click']);
    expect(status.textContent).to.eql('');
    expect(glyph()).to.eql(basic);
    await act(() => {
      pending.resolve();
      return pending.promise;
    });
    expect(status.textContent).to.eql('Copied');
    expect(glyph()).not.to.eql(basic);
    expect(viewport(control)).to.eql(['16', '16']);
    expect(document.activeElement).to.equal(control);
    await act(async () => await Time.wait(D.feedbackDelay + 100));
    expect(status.textContent).to.eql('');
    expect(glyph()).to.eql(basic);
  });

  it('stays disabled without a write handler, even when explicitly enabled', async () => {
    using view = await TestReact.render(
      <>
        <Buttons.Copy />
        <Buttons.Copy enabled />
      </>,
    );
    const ui = within(view.container);
    for (const control of ui.getAllByRole('button', { name: 'Copy' })) {
      expect(control.getAttribute('aria-disabled')).to.eql('true');
      expect(control.tabIndex).to.eql(-1);
      await act(() => control.click());
      key(control, 'keydown', ' ');
      key(control, 'keyup', ' ');
    }
    expect(ui.getAllByRole('status').map((el) => el.textContent)).to.eql(['', '']);
  });

  it('honors caller focus styles after edge normalization, just like the base Button', async () => {
    const clear = { Padding: 4, ':focus-visible': undefined };
    const replace = { Padding: 4, ':focus-visible': { outline: '3px dashed orange' } };
    using view = await TestReact.render(
      <>
        <Button aria-label='Base' style={clear} focusBounds='control' />
        <Buttons.Copy aria-label='Clear Copy focus' debug style={clear} onCopy={async () => {}} />
        <Buttons.Copy aria-label='Custom Copy focus' style={replace} onCopy={async () => {}} />
        <Buttons.Icons.Close aria-label='Clear Close focus' style={clear} />
      </>,
    );
    const ui = within(view.container);
    const rules = Style.Dom.stylesheet().rules.items;
    for (const name of ['Base', 'Clear Copy focus', 'Clear Close focus']) {
      const root = ui.getByRole('button', { name });
      expect(ruleText(root)).to.include('padding-top: 4px;');
      const focus = rules.find((rule) => rule.selector === `.${root.className}:focus-visible`);
      expect(focus, name).to.eql(undefined);
    }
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
    using view = await TestReact.render(<Buttons.Copy {...input} />);
    const ui = within(view.container);
    const control = ui.getByRole('button', { name: 'Copy' });
    expect(ui.getAllByRole('button')).to.eql([control]);
    expect(ui.queryByRole('link')).to.equal(null);
    expect(control.textContent).to.eql('');
    await act(() => control.click());
    expect(calls).to.eql(1);
  });

  it('recovers from a synchronous throw and a rejected write on the same control', async () => {
    const error = new Error('private fixture');
    let attempts = 0;
    function write() {
      attempts++;
      if (attempts === 1) throw error;
      return attempts === 2 ? Promise.reject(error) : Promise.resolve();
    }
    using view = await TestReact.render(<Buttons.Copy onCopy={write} />);
    const ui = within(view.container);
    const control = ui.getByRole('button', { name: 'Copy' });
    const status = ui.getByRole('status');
    for (const message of ['Copy failed', 'Copy failed', 'Copied']) {
      await act(() => control.click());
      expect(status.textContent).to.eql(message);
      expect(view.container.textContent).not.to.include(error.message);
    }
  });

  it('publishes each synchronous failure in the same live region and allows retry', async () => {
    const error = new Error('private fixture');
    let calls = 0;
    function write() {
      if (++calls <= 2) throw error;
      return Promise.resolve();
    }
    using view = await TestReact.render(<Buttons.Copy onCopy={write} />);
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
        await act(() => control.click());
        expect(calls).to.eql(attempt);
        expect(ui.getByRole('status')).to.equal(status);
        expect(status.textContent).to.eql('Copy failed');
        expect(mutations.length, `failure ${attempt} must update the live region`).to.be.above(0);
        expect(view.container.textContent).not.to.include(error.message);
        expect(glyph()).to.eql(basic);
      }

      await act(() => control.click());
      expect(calls).to.eql(3);
      expect(ui.getByRole('status')).to.equal(status);
      expect(status.textContent).to.eql('Copied');
      expect(glyph()).not.to.eql(basic);
      expect(document.activeElement).to.equal(control);
    } finally {
      observer.disconnect();
    }
  });

  it('ignores an old completion while its replacement is waiting for a write', async () => {
    const a = Promise.withResolvers<void>();
    const b = Promise.withResolvers<void>();
    function Fixture() {
      const [id, replace] = useState('A');
      return (
        <>
          <Buttons.Copy
            key={id}
            aria-label={`Copy ${id}`}
            onCopy={() => (id === 'A' ? a : b).promise}
          />
          <Button onClick={() => replace('B')}>Replace</Button>
        </>
      );
    }
    using view = await TestReact.render(<Fixture />);
    const ui = within(view.container);
    const press = (name: string) => act(() => ui.getByRole('button', { name }).click());
    const status = () => ui.getByRole('status').textContent;
    await press('Copy A');
    await press('Replace');
    await press('Copy B');
    await act(() => {
      a.resolve();
      return a.promise;
    });
    expect(status()).to.eql('');
    await act(() => {
      b.resolve();
      return b.promise;
    });
    expect(status()).to.eql('Copied');
  });
});
