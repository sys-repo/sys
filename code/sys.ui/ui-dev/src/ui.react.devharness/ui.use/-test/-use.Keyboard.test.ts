import { afterAll, beforeAll, describe, DomMock, expect, it, Time } from '../../-test.ts';
import { listen } from '../use.Keyboard.ts';

describe('useKeyboard', () => {
  DomMock.init({ beforeAll, afterAll });

  it('CMD+Enter opens the DevHarness index from root', async () => {
    const { location } = document.defaultView!;
    location.href = 'https://example.com/';
    using _keyboard = listen();

    fireCommandEnter();
    await Time.wait(0);

    expect(location.href).to.equal('https://example.com/?dev=true');
  });

  it('consumes CMD+Shift+Enter before the target and moves one level per press', async () => {
    const { location } = document.defaultView!;
    location.href = 'https://example.com/demo?tab=one&dev=KeyValue#row';
    using _keyboard = listen();
    using target = keyboardTarget();

    const initial = target.down('Enter', upChord);
    await Time.wait(0);
    expect(location.href).to.equal('https://example.com/demo?tab=one&dev=true#row');
    expect(initial.defaultPrevented).to.eql(true);
    expect(target.received).to.eql([]);

    const repeat = target.down('Enter', { ...upChord, repeat: true });
    const other = target.down('x', upChord);
    await Time.wait(0);
    expect(location.href).to.equal('https://example.com/demo?tab=one&dev=true#row');
    expect(target.received).to.eql(['Enter', 'x']);
    expect(repeat.defaultPrevented).to.eql(false);
    expect(other.defaultPrevented).to.eql(false);

    target.up('x', upChord);
    target.up('Enter', upChord);
    const next = target.down('Enter', upChord);
    await Time.wait(0);
    expect(location.href).to.equal('https://example.com/demo?tab=one#row');
    expect(next.defaultPrevented).to.eql(true);
    expect(target.received).to.eql(['Enter', 'x']);
  });

  it('CMD+Shift+Enter recognizes the ?d alias for both a spec and the index', async () => {
    const { location } = document.defaultView!;
    location.href = 'https://example.com/?d=KeyValue';
    using _keyboard = listen();

    pressKey('Enter', upChord);
    await Time.wait(0);
    expect(location.href).to.equal('https://example.com/?dev=true');

    location.href = 'https://example.com/?d';
    pressKey('Enter', upChord);
    await Time.wait(0);
    expect(location.href).to.equal('https://example.com/');
  });

  it('passes CMD+Shift+Enter at root to the target control', async () => {
    const { location } = document.defaultView!;
    location.href = 'https://example.com/';
    using _keyboard = listen();
    using target = keyboardTarget();
    const event = target.down('Enter', upChord);
    await Time.wait(0);

    expect(target.received).to.eql(['Enter']);
    expect(event.defaultPrevented).to.eql(false);
    expect(location.href).to.equal('https://example.com/');
  });

  it('passes plain Escape and CMD+Escape inside a spec to the target control', async () => {
    const { location } = document.defaultView!;
    location.href = 'https://example.com/?dev=KeyValue';
    using _keyboard = listen();
    using target = keyboardTarget();
    const escape = target.down('Escape');
    target.up('Escape');
    const cmdEscape = target.down('Escape', { metaKey: true });
    await Time.wait(0);

    expect(target.received).to.eql(['Escape', 'Escape']);
    expect(escape.defaultPrevented).to.eql(false);
    expect(cmdEscape.defaultPrevented).to.eql(false);
    expect(location.href).to.equal('https://example.com/?dev=KeyValue');
  });

  it('does not reopen the index when Shift releases before Enter', async () => {
    const { location } = document.defaultView!;
    location.href = 'https://example.com/?dev';
    using _keyboard = listen();
    using target = keyboardTarget();
    const cmd = { metaKey: true };
    target.down('Meta', { ...cmd, code: 'MetaLeft' });
    target.down('Shift', { ...upChord, code: 'ShiftLeft' });
    target.down('Enter', upChord);
    await Time.wait(0);
    expect(location.href).to.equal('https://example.com/');

    target.up('Shift', { ...cmd, code: 'ShiftLeft' });
    const other = target.down('x', cmd);
    const repeat = target.down('Enter', { ...cmd, repeat: true });
    await Time.wait(0);
    expect(location.href).to.equal('https://example.com/');
    expect(other.defaultPrevented).to.eql(false);
    expect(repeat.defaultPrevented).to.eql(false);

    target.up('x', cmd);
    target.up('Enter', cmd);
    const fresh = target.down('Enter', cmd);
    await Time.wait(0);
    expect(location.href).to.equal('https://example.com/?dev=true');
    expect(fresh.defaultPrevented).to.eql(true);
    target.up('Enter', cmd);
    target.up('Meta', { code: 'MetaLeft' });
  });
});

/**
 * Helpers:
 */
const upChord = { metaKey: true, shiftKey: true } as const;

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
  control.focus();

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
