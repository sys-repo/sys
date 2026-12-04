import type React from 'react';
import { Spec } from '../../-test.ui.ts';
import { Color, css, D, Dev, LocalStorage, Signal, type t } from './common.ts';

type Storage = Pick<t.BulletProps, 'theme' | 'size' | 'selected' | 'filled' | 'filledColor'>;
type DebugProps = { debug: DebugSignals; style?: t.Style.Input };
type DebugSignals = ReturnType<typeof createDebugSignals>;

// Unset overrides let the specimen exercise the renderer's defaults.
const defaults: Storage = { theme: 'Dark' };
const samples = ['Outline', 'Filled', 'Selected', 'Solid white'] as const;

/**
 * Signals:
 */
export function createDebugSignals() {
  const s = Signal.create;
  const store = LocalStorage.immutable<Storage>(`dev:${D.displayName}`, defaults);
  const snap = store.current;
  const props = {
    theme: s(snap.theme ?? defaults.theme),
    size: s(snap.size),
    selected: s(snap.selected),
    filled: s(snap.filled),
    filledColor: s(snap.filledColor),
  };
  const p = props;
  const { attach } = Spec.attachments({
    shared() {
      store.change((d) => {
        d.theme = p.theme.value;
        d.size = p.size.value;
        d.selected = p.selected.value;
        d.filled = p.filled.value;
        d.filledColor = p.filledColor.value;
      });
    },
  });

  function listen() {
    Signal.listen(p);
  }

  function reset() {
    Signal.batch(() => {
      p.theme.value = defaults.theme;
      p.size.value = defaults.size;
      p.selected.value = defaults.selected;
      p.filled.value = defaults.filled;
      p.filledColor.value = defaults.filledColor;
    });
  }

  return { props, listen, reset, attach };
}

/**
 * Component:
 */
export const Debug: React.FC<DebugProps> = (props) => {
  const { debug } = props;
  const p = debug.props;
  const v = Signal.toObject(p);
  Signal.useRedrawEffect(debug.listen);

  const selected = v.selected ?? D.selected;
  const filled = v.filled ?? D.filled;
  const fillSample = v.filledColor === Color.WHITE ? 'Solid white' : 'Filled';
  const sample = selected ? 'Selected' : filled ? fillSample : 'Outline';
  const theme = Color.theme();
  const styles = {
    base: css({ color: theme.fg }),
    title: css({ fontWeight: 'bold', marginBottom: 4 }),
  };

  return (
    <div className={css(styles.base, props.style).class}>
      <div className={styles.title.class}>{D.name}</div>

      <Dev.Button
        block
        label={() => `theme: ${v.theme ?? '(undefined)'}`}
        onClick={() => Signal.cycle(p.theme, ['Light', 'Dark'])}
      />
      <Dev.Button
        block
        label={() => `size: ${v.size ?? `(undefined) ← default: ${D.size}`}`}
        onClick={() => Signal.cycle(p.size, [16, 22, 64, undefined])}
      />
      <Dev.Button
        block
        label={() => `selected: ${v.selected ?? `(undefined) ← default: ${D.selected}`}`}
        onClick={() => Signal.toggle(p.selected)}
      />
      <Dev.Button
        block
        label={() => `filled: ${v.filled ?? `(undefined) ← default: ${D.filled}`}`}
        onClick={() => Signal.toggle(p.filled)}
      />

      <hr />
      <div className={styles.title.class}>Samples</div>
      <Dev.List
        theme={theme.name}
        selected={sample}
        items={samples.map((id) => ({
          id,
          label: id,
          onActivate() {
            const solidWhite = id === 'Solid white';
            Signal.batch(() => {
              p.selected.value = id === 'Selected';
              p.filled.value = id === 'Filled' || solidWhite;
              p.filledColor.value = solidWhite ? Color.WHITE : undefined;
            });
          },
        }))}
      />

      <hr />
      <div className={styles.title.class}>Debug</div>
      <Dev.Button block label='(reset)' onClick={debug.reset} />
      <Dev.ObjectView name='debug' data={v} expand={0} style={{ marginTop: 20 }} />
    </div>
  );
};
