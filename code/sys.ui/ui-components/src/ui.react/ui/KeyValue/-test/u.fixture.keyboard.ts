import { act, DomMock, UserAgent } from '../../../-test.ts';

export function commandKey(): KeyboardEventInit {
  return UserAgent.current.is.apple ? { metaKey: true } : { ctrlKey: true };
}

export function nonCommandKey(): KeyboardEventInit {
  return UserAgent.current.is.apple ? { ctrlKey: true } : { metaKey: true };
}

export function keydown(el: EventTarget, key: string, init: KeyboardEventInit = {}) {
  const event = DomMock.Keyboard.keydownEvent(key, { bubbles: true, cancelable: true, ...init });
  act(() => el.dispatchEvent(event));
  return event;
}

export function keyup(el: EventTarget, key: string, init: KeyboardEventInit = {}) {
  const event = DomMock.Keyboard.keyupEvent(key, { bubbles: true, cancelable: true, ...init });
  act(() => el.dispatchEvent(event));
  return event;
}

export function globalKeydown(key: string, init: KeyboardEventInit = {}) {
  const event = DomMock.Keyboard.keydownEvent(key, { bubbles: true, cancelable: true, ...init });
  act(() => DomMock.Keyboard.fire(event));
  return event;
}

export function releaseGlobalKey(key: string, init: KeyboardEventInit = {}) {
  const event = DomMock.Keyboard.keyupEvent(key, { bubbles: true, cancelable: true, ...init });
  act(() => DomMock.Keyboard.fire(event));
  return event;
}
