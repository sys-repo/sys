import type { DebugSignals } from './-SPEC.Debug.tsx';
import { LayoutButtons } from './-ui.Buttons.Layout.tsx';
import { cursorModifiers } from './-ui.CursorHelp.tsx';
import { swapDividerOwner } from './-u.sample.items.tsx';
import { Dev, Signal, type t } from './common.ts';
import { CursorDebug } from './mod.ts';

type Props = { debug: DebugSignals; theme: t.CommonTheme };
type Controls = DebugSignals['props'];

/** Show only controls that drive the selected specimen. */
export function SampleControls({ debug, theme }: Props) {
  const p = debug.props;
  if (p.sample.value === 'cursor-alignment') return <RenderModeButton controls={p} />;
  if (p.sample.value === 'row-copy') {
    return (
      <>
        <TableButtons controls={p} fixedSize />
        <CursorDebug.ToggleButton enabled={p.cursor} />
        <hr />
        <LayoutButtons debug={debug} theme={theme} fixedRowGap />
      </>
    );
  }

  return (
    <>
      {p.sample.value === 'row-dividers' && <SwapDividerOwner controls={p} />}
      <TableButtons controls={p} />
      {p.sample.value !== 'shared-cursor' && <InteractionControls controls={p} theme={theme} />}
      <hr />
      <LayoutButtons debug={debug} theme={theme} />
    </>
  );
}

function SwapDividerOwner({ controls }: { controls: Controls }) {
  const items = controls.items.value;
  if (!items) return null;
  const next = swapDividerOwner(items);
  return (
    <div onMouseDown={(e) => e.preventDefault()}>
      <Dev.Button
        block
        label='Swap edge owner'
        enabled={next !== items}
        onClick={() => controls.items.value = next}
      />
    </div>
  );
}

function RenderModeButton({ controls }: { controls: Controls }) {
  const { animation, reorder } = controls;
  function mode() {
    if (reorder.value) return 'reorder';
    return animation.value ? 'projection' : 'static';
  }
  function cycle() {
    const current = mode();
    animation.value = current === 'static';
    reorder.value = current === 'projection';
  }
  return <Dev.Button block label={() => `render mode: ${mode()}`} onClick={cycle} />;
}

function TableButtons({ controls, fixedSize }: { controls: Controls; fixedSize?: boolean }) {
  const { size } = controls;
  const cycleSize = () => Signal.cycle(size, ['xs', 'sm', 'md']);
  function toggle(name: 'enabled' | 'mono' | 'truncate' | 'reorder') {
    const state = controls[name];
    const label = `${name}: ${state.value}`;
    return <Dev.Button block label={label} onClick={() => Signal.toggle(state)} />;
  }
  return (
    <>
      {toggle('enabled')}
      {!fixedSize && <Dev.Button block label={`size: ${size.value}`} onClick={cycleSize} />}
      {toggle('mono')}
      {toggle('truncate')}
      {toggle('reorder')}
    </>
  );
}

function InteractionControls({ controls, theme }: { controls: Controls; theme: t.CommonTheme }) {
  const { keySelectable, reorder, cursor, cursorModel, cursorArrival } = controls;
  const extraSteps = cursor.value
    ? [{
      gesture: `${cursorModifiers().option} + Enter`,
      text: 'inserts a divider after this item unless it would touch another divider.',
    }]
    : undefined;
  return (
    <>
      <Dev.Button
        block
        label={`keySelectable: ${keySelectable.value ?? 'omitted'}`}
        onClick={() => Signal.cycle(keySelectable, [undefined, false, true])}
      />
      {reorder.value && <small>Turn reorder off to compare key and value text selection.</small>}
      <CursorDebug.ToggleButton enabled={cursor} model={cursorModel} clearModelOnDisable />
      {cursor.value && <CursorDebug.ArrivalButton arrival={cursorArrival} />}
      {cursor.value && (
        <CursorDebug.Help
          theme={theme}
          items={controls.items.value ?? []}
          current={cursorModel.value.current}
          reorder={controls.enabled.value && reorder.value}
          extraSteps={extraSteps}
        />
      )}
    </>
  );
}
