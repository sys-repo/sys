import type React from 'react';
import { Spec } from '../../-test.ui.ts';
import { Color, css, D, Dev, LocalStorage, Signal, type t } from './common.ts';
import { type Paint, type ReferenceSample, referenceSamples, samples } from './-samples.ts';

type Storage = {
  theme?: t.CommonTheme;
  diameter?: t.Pixels;
  halo?: ReferenceSample['halo'];
  haloLayout?: t.Bullet.Halo.Props['layout'];
  paint?: Paint;
};

/** Old snapshots used `size` and separate selected/filled paints. */
type SavedStorage = Storage & {
  size?: t.Pixels;
  selected?: boolean;
  filled?: boolean;
  selectedColor?: t.Color.AlphaInput;
  filledColor?: t.Color.AlphaInput;
};

function legacyPaint(snap: SavedStorage): Paint {
  if (snap.selected) return snap.selectedColor ?? Color.BLUE;
  if (snap.filled) return snap.filledColor ?? 'muted';
  return undefined;
}

type DebugProps = { debug: DebugSignals; style?: t.Style.Input };
type DebugSignals = ReturnType<typeof createDebugSignals>;

// Unset overrides let the specimen exercise the renderer's defaults.
const initialStorage: Storage = { theme: 'Dark' };

/**
 * Signals:
 */
export function createDebugSignals() {
  const s = Signal.create;
  const store = LocalStorage.immutable<SavedStorage>(`dev:${D.displayName}`, initialStorage);
  const snap = store.current;
  const props = {
    theme: s(snap.theme ?? initialStorage.theme),
    diameter: s(snap.diameter ?? snap.size),
    halo: s(snap.halo),
    haloLayout: s(snap.haloLayout),
    paint: s(snap.paint ?? legacyPaint(snap)),
  };
  const p = props;
  const { attach } = Spec.attachments({
    shared() {
      store.change((d) => {
        d.theme = p.theme.value;
        d.diameter = p.diameter.value;
        d.halo = p.halo.value;
        d.haloLayout = p.haloLayout.value;
        d.paint = p.paint.value;
        delete d.size;
        delete d.selected;
        delete d.filled;
        delete d.selectedColor;
        delete d.filledColor;
      });
    },
  });

  function listen() {
    Signal.listen(p);
  }

  function selectReference(sample: ReferenceSample) {
    Signal.batch(() => {
      p.diameter.value = undefined;
      p.halo.value = sample.halo;
      p.paint.value = sample.paint;
    });
  }

  function reset() {
    Signal.batch(() => {
      p.theme.value = initialStorage.theme;
      p.diameter.value = undefined;
      p.halo.value = undefined;
      p.haloLayout.value = undefined;
      p.paint.value = Color.BLUE;
    });
  }

  return { props, listen, reset, attach, selectReference };
}

/**
 * Component:
 */
export const Debug: React.FC<DebugProps> = (props) => {
  const { debug } = props;
  const p = debug.props;
  const v = Signal.toObject(p);
  Signal.useRedrawEffect(debug.listen);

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
        label={() => `diameter: ${v.diameter ?? `(undefined) ← default: ${D.diameter}`}`}
        onClick={() => Signal.cycle(p.diameter, [6, 7, undefined, 10, 16, 22, 64])}
      />
      <Dev.Button
        block
        label={() => `halo: ${v.halo ?? '(undefined) ← default: off'}`}
        onClick={() => Signal.cycle(p.halo, ['ring', 'solid', 'spin', 'pulse', undefined])}
      />
      <Dev.Button
        block
        label={() => `halo.layout: ${v.haloLayout ?? '(undefined) ← default: reserve'}`}
        onClick={() => Signal.cycle(p.haloLayout, ['overlay', undefined])}
      />

      <hr />
      <Dev.DebugPanel.Title>Samples</Dev.DebugPanel.Title>
      <Dev.List
        theme={theme.name}
        selected={samples.find(({ paint }) => paint === v.paint)?.id ?? []}
        items={samples.map((recipe) => ({
          id: recipe.id,
          label: recipe.id,
          onActivate: () => p.paint.value = recipe.paint,
        }))}
      />

      <Dev.DebugPanel.Caption>Default size · {D.diameter}px dot</Dev.DebugPanel.Caption>
      <Dev.List
        theme={theme.name}
        items={referenceSamples.map((recipe) => ({
          id: recipe.id,
          label: recipe.id,
          onActivate: () => debug.selectReference(recipe),
        }))}
      />

      <hr />
      <div className={styles.title.class}>Debug</div>
      <Dev.Button block label='(reset)' onClick={debug.reset} />
      <Dev.ObjectView name='debug' data={v} expand={0} style={{ marginTop: 20 }} />
    </div>
  );
};
