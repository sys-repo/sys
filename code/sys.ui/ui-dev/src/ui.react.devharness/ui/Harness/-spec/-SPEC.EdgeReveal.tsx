import { useLayoutEffect, useRef, useState } from 'react';
import { measurementStatus } from '../../../u/m.Bus/Bus.MemoryState.ts';
import {
  Color,
  css,
  D,
  DevBus,
  Harness,
  Rx,
  Signal,
  Spec,
  type t,
  Theme,
  useSizeObserver,
} from './common.ts';

export default Spec.describe(`${D.name} DEBUG edge reveal`, (e) => {
  const { attach } = Spec.attachments();
  e.it('init', (e) => {
    const ctx = Spec.ctx(e);
    if (!ctx.is.initial) return;
    const debug = createDebugSignals();
    const spec = nestedSpec(debug);
    attach(ctx, {
      subject: { display: 'grid', render: () => <Harness spec={spec} /> },
      effects: [() => void ctx.subject.size([debug.width.value, 320])],
    });
    ctx.debug.row(() => <Debug debug={debug} />);
  });
});

type DebugSignals = ReturnType<typeof createDebugSignals>;

function createDebugSignals() {
  return {
    width: Signal.create(D.dockWidth - 1),
    layout: Signal.create<'Center' | 'Fill'>('Center'),
    panel: Signal.create<number | null>(400),
    theme: Signal.create<t.CommonTheme>('Light'),
    size: Signal.create<t.DevRenderedSize>(),
    changes: Signal.create(0),
    redraws: Signal.create(0),
    renders: Signal.create(0),
    deliveries: Signal.create<number>(),
    offset: Signal.create<number>(),
  } as const;
}

/** Only the outer harness owns the knobs: the inner DEBUG panel can be unmounted. */
function nestedSpec(debug: DebugSignals) {
  return Spec.describe('Edge reveal specimen', (e) => {
    const { attach } = Spec.attachments();
    e.it('init', (e) => {
      const ctx = Spec.ctx(e);
      attach(ctx, {
        subject: {
          display: 'grid',
          render() {
            debug.renders.value++;
            return <Subject debug={debug} />;
          },
        },
        effects: [
          () => void Theme.background(ctx, debug.theme.value),
          () => void ctx.debug.width(debug.panel.value),
          () => {
            if (debug.layout.value === 'Center') ctx.subject.size([320, null]);
            else ctx.subject.size('fill');
          },
          () => observe(ctx, debug),
        ],
      });
      ctx.debug.row(<input aria-label='DEBUG draft' defaultValue='Keep this draft' />);
      ctx.debug.row(() => <DebugContent debug={debug} />);
      ctx.debug.row(<button type='button'>End of DEBUG</button>);
    });
  });
}

/** Observe commits, not request responses or ordinary React renders. */
function observe(ctx: t.DevCtx, debug: DebugSignals) {
  const events = DevBus.events(ctx);
  events.props.changed$.pipe(Rx.takeUntil(events.dispose$)).subscribe(({ info }) => {
    const size = info.render.props?.size;
    if (!size || !measurementStatus(info)) return;
    debug.size.value = size;
    debug.changes.value++;
  });
  events.redraw.$.pipe(Rx.takeUntil(events.dispose$)).subscribe(({ target }) => {
    if (target === 'subject') debug.redraws.value++;
  });
  return events.dispose;
}

function Debug({ debug }: { debug: DebugSignals }) {
  const style = css({ display: 'grid', gap: 16, alignContent: 'start', fontSize: 13 });
  return (
    <div className={style.class}>
      <strong>Edge Reveal</strong>
      <Choices
        label='Harness width'
        signal={debug.width}
        values={[D.dockWidth, D.dockWidth - 1, 320]}
      />
      <Choices label='Subject layout' signal={debug.layout} values={['Center', 'Fill']} />
      <Choices label='DEBUG width' signal={debug.panel} values={[400, 250, 0, null]} />
      <Choices label='Theme' signal={debug.theme} values={['Light', 'Dark']} />
      <Measurements debug={debug} />
    </div>
  );
}

function Choices<T extends string | number | null>(props: {
  label: string;
  signal: t.Signal<T>;
  values: readonly T[];
}) {
  const { label, signal, values } = props;
  Signal.useRedrawEffect(() => void signal.value);
  const group = css({ display: 'grid', gridAutoFlow: 'column', gridAutoColumns: '1fr', gap: 4 });
  return (
    <div role='group' aria-label={label}>
      <div>{label}</div>
      <div className={group.class}>
        {values.map((value) => {
          const selected = value === signal.value;
          const button = css({
            border: 0,
            borderRadius: 4,
            padding: 6,
            font: 'inherit',
            cursor: 'pointer',
            color: selected ? Color.WHITE : Color.DARK,
            backgroundColor: selected ? Color.DARK : Color.alpha(Color.DARK, 0.06),
            ':hover': { backgroundColor: selected ? Color.DARK : Color.alpha(Color.DARK, 0.12) },
          });
          return (
            <button
              key={String(value)}
              type='button'
              aria-pressed={selected}
              className={button.class}
              onClick={() => (signal.value = value)}
            >
              {String(value)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Measurements({ debug }: { debug: DebugSignals }) {
  const { size, offset, changes, redraws, renders, deliveries } = debug;
  Signal.useRedrawEffect(() => {
    for (const signal of [size, offset, changes, redraws, renders, deliveries]) void signal.value;
  });
  const dimensions = (box?: t.DevRenderedSize['debug']) =>
    box ? `${box.width} × ${box.height}` : '—';
  const row = css({
    display: 'flex',
    justifyContent: 'space-between',
    fontVariantNumeric: 'tabular-nums',
  });
  const rows = {
    Harness: dimensions(size.value?.harness),
    Host: dimensions(size.value?.host),
    Subject: dimensions(size.value?.subject),
    DEBUG: dimensions(size.value?.debug),
    'Vertical center offset': offset.value === undefined ? '—' : `${offset.value.toFixed(1)}px`,
    'Measurement commits': changes.value,
    'Subject redraws': redraws.value,
    'Subject renderer calls': renders.value,
    'DEBUG content resizes': deliveries.value ?? '—',
  };
  return (
    <div>
      <hr />
      <strong>Measurements</strong>
      {Object.entries(rows).map(([label, value]) => (
        <div key={label} className={row.class}>
          <span>{label}</span>
          <span>{value}</span>
        </div>
      ))}
    </div>
  );
}

function DebugContent({ debug }: { debug: DebugSignals }) {
  const ref = useRef<HTMLDivElement>(null);
  const { count } = useSizeObserver([ref]);
  useLayoutEffect(() => {
    debug.deliveries.value = count;
    return () => void (debug.deliveries.value = undefined);
  }, [debug, count]);
  return (
    <div ref={ref} className={css({ height: 440, paddingTop: 12, fontSize: 13 }).class}>
      Edit the draft, scroll down, then close and reopen this panel. Both should stay put.
    </div>
  );
}

function Subject({ debug }: { debug: DebugSignals }) {
  const [clicks, setClicks] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const subject = ref.current;
    const root = subject?.closest(`[data-component="${D.displayName}"]`);
    if (!subject || !root) return;
    // Compare against the harness, not a host that might itself have grown too tall.
    const a = subject.getBoundingClientRect();
    const b = root.getBoundingClientRect();
    debug.offset.value = (a.top + a.bottom - b.top - b.bottom) / 2;
  });
  const style = css({ position: 'relative', zIndex: 10, padding: 8 });
  return (
    <div ref={ref} className={style.class}>
      <button type='button' onClick={() => setClicks(clicks + 1)}>Subject clicks: {clicks}</button>
    </div>
  );
}
