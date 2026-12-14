import { afterAll, beforeAll, describe, DomMock, expect, it, Time } from '../../-test.ts';
import { listen } from '../use.Keyboard.ts';

describe('useKeyboard', () => {
  DomMock.init({ beforeAll, afterAll });

  it('CMD+Enter opens the DevHarness index from root', async () => {
    window.location.href = 'https://example.com/';
    using _keyboard = listen();

    fireCommandEnter();
    await Time.wait(0);

    expect(window.location.href).to.equal('https://example.com/?dev=true');
  });

  it('consumes CMD+Escape before the target and moves one level per press', async () => {
    window.location.href = 'https://example.com/?dev=KeyValue';
    using _keyboard = listen();
    using target = keyboardTarget();
    const cmd = { metaKey: true };

    const initial = target.down('Escape', cmd);
    await Time.wait(0);
    expect(window.location.href).to.equal('https://example.com/?dev=true');
    expect(initial.defaultPrevented).to.eql(true);
    expect(target.received).to.eql([]);

    const repeat = target.down('Escape', { ...cmd, repeat: true });
    const other = target.down('x', cmd);
    await Time.wait(0);
    expect(window.location.href).to.equal('https://example.com/?dev=true');
    expect(target.received).to.eql(['Escape', 'x']);
    expect(repeat.defaultPrevented).to.eql(false);
    expect(other.defaultPrevented).to.eql(false);

    target.up('x', cmd);
    target.up('Escape', cmd);
    const next = target.down('Escape', cmd);
    await Time.wait(0);
    expect(window.location.href).to.equal('https://example.com/');
    expect(next.defaultPrevented).to.eql(true);
    expect(target.received).to.eql(['Escape', 'x']);
  });

  it('CMD+Escape treats ?d as the DevHarness index alias', async () => {
    window.location.href = 'https://example.com/?d';
    using _keyboard = listen();

    pressKey('Escape', { metaKey: true });
    await Time.wait(0);

    expect(window.location.href).to.equal('https://example.com/');
  });

  it('passes CMD+Escape at root to the target control', async () => {
    window.location.href = 'https://example.com/';
    using _keyboard = listen();
    using target = keyboardTarget();
    const event = target.down('Escape', { metaKey: true });
    await Time.wait(0);

    expect(target.received).to.eql(['Escape']);
    expect(event.defaultPrevented).to.eql(false);
    expect(window.location.href).to.equal('https://example.com/');
  });

  it('passes plain Escape and CMD+Shift+Enter inside a spec to the target control', async () => {
    window.location.href = 'https://example.com/?dev=KeyValue';
    using _keyboard = listen();
    using target = keyboardTarget();
    const escape = target.down('Escape');
    target.up('Escape');
    const enter = target.down('Enter', { metaKey: true, shiftKey: true });
    await Time.wait(0);

    expect(target.received).to.eql(['Escape', 'Enter']);
    expect(escape.defaultPrevented).to.eql(false);
    expect(enter.defaultPrevented).to.eql(false);
    expect(window.location.href).to.equal('https://example.com/?dev=KeyValue');
  });
});

/**
 * Helpers:
 */
function fireKeydown(key: string, init?: KeyboardEventInit) {
  DomMock.Keyboard.fire(DomMock.Keyboard.keydownEvent(key, init));
}

function fireKeyup(key: string, init?: KeyboardEventInit) {
  DomMock.Keyboard.fire(DomMock.Keyboard.keyupEvent(key, init));
}

function fireCommandEnter() {
  fireKeydown('Meta', { code: 'MetaLeft', metaKey: true });
  pressKey('Enter', { metaKey: true });
  fireKeyup('Meta', { code: 'MetaLeft' });
}

function pressKey(key: string, init?: KeyboardEventInit) {
  const event = DomMock.Keyboard.keydownEvent(key, { ...init, cancelable: true });
  DomMock.Keyboard.fire(event);
  fireKeyup(key, init);
  return event;
}

function keyboardTarget() {
  const control = document.createElement('button');
  const received: string[] = [];
  const held = new Set<string>();
  control.addEventListener('keydown', (e) => received.push(e.key));
  document.body.appendChild(control);

  function up(key: string, init?: KeyboardEventInit) {
    control.dispatchEvent(DomMock.Keyboard.keyupEvent(key, { ...init, bubbles: true }));
    held.delete(key);
  }

  return {
    received,
    up,
    down(key: string, init?: KeyboardEventInit) {
      const e = DomMock.Keyboard.keydownEvent(key, { ...init, bubbles: true, cancelable: true });
      held.add(key);
      control.dispatchEvent(e);
      return e;
    },
    [Symbol.dispose]() {
      for (const key of held) up(key);
      control.remove();
    },
  };
}
