import { frameData, frameSteps } from 'motion/react';
import { act } from '../../../-test.ts';

/** Dispatch a primary mouse pointer in the target's own window. */
export function pointer(type: string, el: Element, init: PointerEventInit = {}) {
  const win = el.ownerDocument.defaultView!;
  const event = new win.PointerEvent(type, {
    pointerType: 'mouse',
    pointerId: 1,
    isPrimary: true,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  // DomMock supplies client coordinates only. Motion measures page displacement.
  Object.defineProperties(event, {
    pageX: { value: event.clientX },
    pageY: { value: event.clientY },
  });

  motionAct(() => el.dispatchEvent(event));
  return event;
}

/** Drive Motion's scheduled pointer handlers in DomMock, without simulating layout. */
export function dragFrame() {
  motionAct(() => {
    frameSteps.update.process(frameData);
    frameSteps.postRender.process(frameData);
  });
}

/** Motion reads the global at press and again on drag frames. Never patch across an await. */
function motionAct(run: () => void) {
  const win = document.defaultView!;
  const shim = !('getComputedStyle' in globalThis);
  if (shim) Object.assign(globalThis, { getComputedStyle: win.getComputedStyle.bind(win) });
  try {
    act(run);
  } finally {
    if (shim) Reflect.deleteProperty(globalThis, 'getComputedStyle');
  }
}
