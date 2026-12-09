import { Is } from './common.ts';

const row = '[data-keyvalue-item-boundary]';
const current = '[data-keyvalue-cursor-current]';
const value = '[data-cursor-alignment-value]';
const sample = '[aria-label="Cursor alignment sample"] [data-component$=":KeyValue"]';
const moves = [
  ['Enter', 0],
  ['ArrowDown', 1],
  ['ArrowDown', 2],
  ['ArrowDown', 3],
  ['ArrowUp', 2],
] as const;

type Options = { readonly requireOutline?: boolean };

/**
 * Run in the live KeyValue Cursor alignment specimen:
 * `await (await import('/ui.react/ui/KeyValue/-spec/-u.checkCursorAlignment.ts')).checkCursorAlignment()`
 * For the outline check, Tab to the table first and pass `(undefined, { requireOutline: true })`.
 * This checks layout and computed paint; check visible paint separately in the foreground.
 */
export async function checkCursorAlignment(
  root = document.querySelector<HTMLElement>(sample),
  { requireOutline = false }: Options = {},
) {
  const rows = root?.querySelectorAll<HTMLElement>(row);
  if (!root || rows?.length !== 4) throw new Error('Select the four-row Cursor alignment sample.');
  const cells = Array.from(rows, (item) => {
    const markers = item.querySelectorAll(value);
    const cell = markers[0]?.parentElement;
    if (
      markers.length !== 1 || !cell?.isConnected || getComputedStyle(cell).gridColumnStart !== '2'
    ) {
      throw new Error('Each row needs one marked value in column 2.');
    }
    return cell;
  });
  const positions = () => {
    const left = root.getBoundingClientRect().left;
    return cells.map((cell) => {
      if (!root.contains(cell)) throw new Error('A value cell was replaced during navigation.');
      return cell.getBoundingClientRect().left - left;
    });
  };
  const outline = () => {
    const { outlineColor, outlineStyle, outlineWidth } = getComputedStyle(root);
    return outlineStyle !== 'none' && Number.parseFloat(outlineWidth) > 0 && hasColor(outlineColor);
  };
  const focusPaint = () => !!getComputedStyle(root).getPropertyValue('--sys-keyvalue-focus-offset');

  root.focus({ preventScroll: true });
  await frame();
  if (!focusPaint() || root.querySelector(current)) throw new Error('Start with an empty cursor.');
  const outlineChecked = requireOutline || root.matches(':focus-visible');
  if (outlineChecked && !outline()) throw new Error('Before Enter: missing root outline.');

  const baseline = positions();
  const checks: { phase: string; starts: number[] }[] = [];
  const errors: string[] = [];
  if (baseline.some((x) => Math.abs(x - baseline[0]) > 0.1)) {
    errors.push(`The value column is misaligned before entry: [${baseline}]`);
  }
  const check = (phase: string) => {
    const starts = positions();
    checks.push({ phase, starts });
    if (starts.some((x, i) => Math.abs(x - baseline[i]) > 0.1)) {
      errors.push(`${phase}: value starts [${starts}] differ from [${baseline}]`);
    }
    if (root.ownerDocument.activeElement !== root) errors.push(`${phase}: root lost focus`);
  };

  for (const [key, index] of moves) {
    const item = rows[index];
    const phase = `${key} row ${index + 1}`;
    const animation = await captureArrival(item, phase, () => tap(root, key));
    const samples = sampleFlash(item, animation, (progress) => {
      check(`${phase} ${progress === 0 ? 'flash' : 'fade'}`);
    });
    if (
      !samples.every(({ color, image }) =>
        hasColor(color) && image.startsWith('linear-gradient(') && image.includes(color)
      )
    ) {
      errors.push(`${phase}: expected a colored row gradient at start and midpoint`);
    }
    if (samples[0].color === samples[1].color) errors.push(`${phase}: the tint did not fade`);

    await animation.finished;
    await frame();
    check(`${phase} settled`);
    const style = getComputedStyle(item);
    if (hasColor(tint(style))) errors.push(`${phase}: arrival tint did not clear`);
    if (
      root.querySelector(current) !== item || !hasColor(style.backgroundColor) || focusPaint() ||
      outline()
    ) {
      errors.push(`${phase}: missing settled row highlight or root outline still shown`);
    }
    for (const other of rows) {
      if (other !== item && hasColor(getComputedStyle(other).backgroundColor)) {
        errors.push(`${phase}: a previously visited row kept its fill`);
      }
    }
  }

  tap(root, 'Escape');
  await until(() => !root.querySelector(current) && focusPaint() ? true : undefined, 'Escape');
  check('Escape');
  if (outlineChecked && !outline()) errors.push('Escape: the root outline did not return');
  if (errors.length > 0) throw new Error(errors.join('\n'));
  return { baseline, checks, outlineChecked };
}

function tint(style: CSSStyleDeclaration) {
  return style.getPropertyValue('--sys-keyvalue-cursor-arrival-tint').trim();
}

function hasColor(color: string) {
  // CSSOM serializes zero alpha either as legacy rgba() or with slash alpha.
  return !!color && color !== 'transparent' &&
    !/^(?:rgba\(.*?,\s*|.*\/\s*)0(?:\.0+)?%?\)$/.test(color);
}

async function captureArrival(item: HTMLElement, phase: string, activate: () => void) {
  let animation: Animation | undefined;
  const observer = new MutationObserver(() => {
    if (animation) return;
    animation = item.getAnimations().find((candidate) =>
      'animationName' in candidate && Is.string(candidate.animationName) &&
      candidate.animationName.startsWith('keyvalue-cursor-arrival')
    );
    // Capture at the DOM update, not the next frame, which may arrive after a short flash ends.
    animation?.pause();
  });
  observer.observe(item, { attributeFilter: ['data-keyvalue-cursor-arrival-cue'] });
  try {
    activate();
    return await until(() => animation, phase);
  } finally {
    observer.disconnect();
  }
}

function sampleFlash(
  item: HTMLElement,
  animation: Animation,
  check: (progress: number) => void,
) {
  try {
    const duration = animation.effect?.getComputedTiming().activeDuration;
    if (!Is.num(duration) || duration <= 0) {
      throw new Error('The arrival animation needs a positive duration.');
    }
    return [0, 0.5].map((progress) => {
      animation.currentTime = duration * progress;
      check(progress);
      const style = getComputedStyle(item);
      return { color: tint(style), image: style.backgroundImage };
    });
  } finally {
    animation.play();
  }
}

function tap(root: HTMLElement, key: string) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  root.dispatchEvent(event);
  if (!event.defaultPrevented) throw new Error(`${key} was not handled by KeyValue.`);
}

async function until<T>(sample: () => T | undefined, phase: string): Promise<T> {
  const deadline = performance.now() + 1_500;
  while (performance.now() < deadline) {
    const value = sample();
    if (!Is.nil(value)) return value;
    await frame();
  }
  throw new Error(`${phase}: expected cursor state did not appear`);
}

function frame() {
  return new Promise(requestAnimationFrame);
}
