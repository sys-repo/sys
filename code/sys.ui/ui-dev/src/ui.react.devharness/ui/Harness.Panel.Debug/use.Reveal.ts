import {
  type FocusEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { D as HarnessDefaults } from '../Harness/common.ts';

type Placement = 'disabled' | 'docked' | 'detached';

/** Own the ephemeral input and focus behavior of the detached DEBUG panel. */
export function useReveal(harness: HTMLDivElement, placement: Placement) {
  const [open, setOpen] = useState(false);
  const region = useRef<HTMLDivElement>(null);
  const grip = useRef<HTMLButtonElement>(null);
  const keyboard = useRef(false);
  const pressing = useRef(false);
  const focusPart = useRef<'grip' | 'panel'>(undefined);
  const heldEscape = useRef(false);
  const revealed = placement === 'detached' && open;

  useLayoutEffect(() => {
    pressing.current = false;
    const doc = harness.ownerDocument;
    const active = doc.activeElement;
    const restore = focusPart.current && (region.current?.contains(active) || active === doc.body);
    if (restore) {
      if (placement === 'detached') grip.current?.focus({ preventScroll: true });
      if (placement === 'disabled' || (placement === 'docked' && focusPart.current === 'grip')) {
        harness.focus({ preventScroll: true });
        focusPart.current = undefined;
      }
    }
    if (placement !== 'detached') {
      keyboard.current = false;
      setOpen(false);
    }
  }, [harness, placement]);

  function dismiss() {
    keyboard.current = false;
    setOpen(false);
    if (region.current?.contains(harness.ownerDocument.activeElement)) {
      grip.current?.focus({ preventScroll: true });
    }
  }

  // Touch and pen have no reliable mouse roll-off. Leave the outside press unclaimed.
  const outsidePress = useEffectEvent((event: PointerEvent) => {
    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
    if (region.current && !event.composedPath().includes(region.current)) dismiss();
  });

  useLayoutEffect(() => {
    if (!revealed) return;
    const doc = harness.ownerDocument;
    doc.addEventListener('pointerdown', outsidePress, true);
    return () => doc.removeEventListener('pointerdown', outsidePress, true);
  }, [harness, revealed]);

  // Window capture precedes the SPEC's document listener. Finish claimed presses even after close.
  const escape = useEffectEvent((event: KeyboardEvent) => {
    if (event.code !== 'Escape' && event.key !== 'Escape') return;
    if (heldEscape.current) {
      consume(event);
      if (event.type === 'keyup') heldEscape.current = false;
      return;
    }
    if (!revealed || event.type !== 'keydown' || event.repeat || event.isComposing) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const path = event.composedPath();
    const view = harness.ownerDocument.defaultView;
    if (!view || !region.current || !path.includes(region.current)) return;
    const selector = `[data-component="${HarnessDefaults.displayName}"]`;
    const owner = path.find((node) => node instanceof view.Element && node.matches(selector));
    if (owner !== harness) return;

    heldEscape.current = true;
    consume(event);
    dismiss();
  });

  useLayoutEffect(() => {
    const view = harness.ownerDocument.defaultView;
    if (!view) return;
    const clear = () => {
      heldEscape.current = false;
      pressing.current = false;
    };

    view.addEventListener('keydown', escape, true);
    view.addEventListener('keyup', escape, true);
    view.addEventListener('blur', clear);
    return () => {
      view.removeEventListener('keydown', escape, true);
      view.removeEventListener('keyup', escape, true);
      view.removeEventListener('blur', clear);
      clear();
    };
  }, [harness]);

  function release() {
    pressing.current = false;
  }

  return {
    revealed,
    region,
    grip,
    onReveal(event: MouseEvent<HTMLButtonElement>) {
      keyboard.current = event.detail === 0;
      setOpen(true);
    },
    handlers: {
      onPointerDownCapture(event: ReactPointerEvent<HTMLDivElement>) {
        pressing.current = revealed;
        if (revealed && event.pointerType === 'mouse') keyboard.current = false;
      },
      onPointerUpCapture: release,
      onPointerCancelCapture: release,
      onPointerLeave(event: ReactPointerEvent<HTMLDivElement>) {
        release();
        if (!revealed || event.pointerType !== 'mouse' || keyboard.current) return;
        const active = harness.ownerDocument.activeElement;
        if (event.currentTarget.contains(active) && isEditing(harness, active)) return;
        dismiss();
      },
      onKeyDownCapture() {
        if (revealed) keyboard.current = true;
      },
      onFocus(event: FocusEvent<HTMLDivElement>) {
        focusPart.current = grip.current?.contains(event.target) ? 'grip' : 'panel';
      },
      onBlur(event: FocusEvent<HTMLDivElement>) {
        const next = event.relatedTarget;
        if (event.currentTarget.contains(next)) return;
        focusPart.current = undefined;
        // A non-focusable action can blur the editor before its click. Keep it operable.
        if (!next && pressing.current) {
          keyboard.current = false;
          return;
        }
        if (revealed && (keyboard.current || isEditing(harness, event.target))) {
          keyboard.current = false;
          setOpen(false);
        }
      },
    },
  } as const;
}

function consume(event: KeyboardEvent) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

function isEditing(harness: HTMLDivElement, element: Element | null) {
  const view = harness.ownerDocument.defaultView;
  if (!view || !(element instanceof view.HTMLElement)) return false;
  if (element.isContentEditable) return true;
  if (element instanceof view.HTMLTextAreaElement) return !element.readOnly;
  if (!(element instanceof view.HTMLInputElement) || element.readOnly) return false;
  return ['text', 'search', 'tel', 'url', 'email', 'password', 'number'].includes(element.type);
}
