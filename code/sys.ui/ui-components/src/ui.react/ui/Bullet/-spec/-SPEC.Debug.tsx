import type React from 'react';
import { Spec } from '../../-test.ui.ts';
import { Color, css, D, Dev, LocalStorage, Signal, type t } from './common.ts';
import {
  activeSampleId,
  type Center,
  plainSelected,
  referenceDiameter,
  referenceSamples,
  samples,
} from './-samples.ts';

type Storage = Center & {
  theme?: t.CommonTheme;
  size?: t.Pixels;
  halo?: t.Bullet.Halo.Props['mode'];
};
type DebugProps = { debug: DebugSignals; style?: t.Style.Input };
type DebugSignals = ReturnType<typeof createDebugSignals>;

// Unset overrides let the specimen exercise the renderer's defaults.
const initialStorage: Storage = { theme: 'Dark' };

/**
 * Signals:
 */
export function createDebugSignals() {
  const s = Signal.create;
  const store = LocalStorage.immutable<Storage>(`dev:${D.displayName}`, initialStorage);
  const snap = store.current;
  const props = {
    theme: s(snap.theme ?? initialStorage.theme),
    size: s(snap.size),
    halo: s(snap.halo),
    selected: s(snap.selected),
    filled: s(snap.filled),
    filledColor: s(snap.filledColor),
    selectedColor: s(snap.selectedColor),
  };
  const p = props;
  const { attach } = Spec.attachments({
    shared() {
      store.change((d) => {
        d.theme = p.theme.value;
        d.size = p.size.value;
        d.halo = p.halo.value;
        d.selected = p.selected.value;
        d.filled = p.filled.value;
        d.filledColor = p.filledColor.value;
        d.selectedColor = p.selectedColor.value;
      });
    },
  });

  function listen() {
    Signal.listen(p);
  }

  function applyCenter(center: Center) {
    p.selected.value = center.selected;
    p.filled.value = center.filled;
    p.filledColor.value = center.filledColor;
    p.selectedColor.value = center.selectedColor;
  }

  function selectSample(center: Center) {
    Signal.batch(() => applyCenter(center));
  }

  function selectReference(center: Center) {
    Signal.batch(() => {
      p.size.value = referenceDiameter;
      p.halo.value = 'ring';
      applyCenter(center);
    });
  }

  function reset() {
    Signal.batch(() => {
      p.theme.value = initialStorage.theme;
      p.size.value = undefined;
      p.halo.value = undefined;
      applyCenter(plainSelected);
    });
  }

  return { props, listen, reset, attach, selectSample, selectReference };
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
        label={() => `diameter: ${v.size ?? `(undefined) ← default: ${D.diameter}`}`}
        onClick={() => Signal.cycle(p.size, [referenceDiameter, 16, 22, 64, undefined])}
      />
      <Dev.Button
        block
        label={() => `halo: ${v.halo ?? '(undefined) ← default: off'}`}
        onClick={() => Signal.cycle(p.halo, ['ring', 'spin', undefined])}
      />
      <Dev.Button
        block
        label={() => `selected: ${v.selected ?? '(undefined) ← default: false'}`}
        onClick={() => Signal.toggle(p.selected)}
      />
      <Dev.Button
        block
        label={() => `filled: ${v.filled ?? '(undefined) ← default: false'}`}
        onClick={() => Signal.toggle(p.filled)}
      />

      <hr />
      <div className={styles.title.class}>Samples</div>
      <Dev.List
        theme={theme.name}
        selected={activeSampleId(v)}
        items={samples.map((recipe) => ({
          id: recipe.id,
          label: recipe.id,
          onActivate: () => debug.selectSample(recipe),
        }))}
      />

      <Dev.DebugPanel.Caption>Reference size · 10px dot / 28px ring</Dev.DebugPanel.Caption>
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
