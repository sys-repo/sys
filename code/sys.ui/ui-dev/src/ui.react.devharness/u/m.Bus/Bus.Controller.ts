import { initContext } from '../m.Ctx/Context.ts';
import { BusEvents } from './Bus.Events.ts';
import { BusMemoryState } from './Bus.MemoryState.ts';
import { DEFAULTS, Id, Is, Obj, Rx, RxBus, type t, Test } from './common.ts';

/**
 * Start the controller and return an event API.
 */
export function BusController(args: ControllerArgs): t.DevEvents {
  return startController(args).events;
}

type ControllerArgs = {
  instance: t.DevInstance;
  env?: t.DevEnvVars;
  filter?: (e: t.DevEvent) => boolean;
  until?: t.UntilInput;
};

/** The mounted harness alone receives the measurement writer, not public event clients. */
export function startController(args: ControllerArgs) {
  const { env } = args;
  const bus = RxBus.asType<t.DevEvent>(args.instance.bus);
  const instance = args.instance.id;

  const events = BusEvents({
    instance: args.instance,
    filter: args.filter,
    until: args.until,
  });
  const { dispose$ } = events;
  let resetting = false;
  let replacements = 0;
  const isAttachable = () => !events.disposed && !resetting && replacements === 0;

  const state = BusMemoryState({
    instance: args.instance,
    env,
    onChanged(e) {
      const { message, info } = e;
      bus.fire({
        type: 'sys.dev/info:changed',
        payload: { instance, message, info },
      });
    },
  });

  const Ctx = {
    _: undefined as t.DevContext | undefined,
    async current() {
      return Ctx._ || (Ctx._ = await Ctx.init());
    },
    async init() {
      const context = await initContext(args.instance, { env, until: dispose$ }, isAttachable);
      await state.change('context:init', (draft) => Ctx.resetInfo(draft));
      return context;
    },
    resetInfo(draft: t.DevInfo) {
      draft.render.props = undefined;
      draft.render.state = undefined;
      draft.render.revision = { props: 0, state: 0 };
      draft.run = { count: 0 };
    },
  };

  /**
   * Info (Module)
   */
  events.info.req$.subscribe((e) => {
    const { tx } = e;
    const info = state.current;
    bus.fire({
      type: 'sys.dev/info:res',
      payload: { tx, instance, info },
    });
  });

  /**
   * Context: {ctx}
   */
  events.ctx.req$.subscribe(async (e) => {
    const { tx } = e;
    const { ctx } = await Ctx.current();
    bus.fire({
      type: 'sys.dev/ctx:res',
      payload: { tx, instance, ctx },
    });
  });

  /**
   * Load root spec
   */
  events.load.req$.subscribe(async (e) => {
    const { tx } = e;
    let replacing = false;
    let error: string | undefined;

    try {
      try {
        const spec = e.bundle ? await Test.bundle(e.bundle) : undefined;
        if (events.disposed) return;
        // Hold across reset response → load continuation; overlapping loads own separate holds.
        replacements++;
        replacing = true;
        const reset = await events.reset.fire();
        if (reset.error) throw new Error(reset.error);
        if (events.disposed) return;
        await state.change('spec:load', (draft) => (draft.spec = spec));
      } catch (err) {
        error = Is.error(err) ? err.message : String(err);
      }

      if (events.disposed) return;
      const info = state.current;
      bus.fire({
        type: 'sys.dev/load:res',
        payload: { tx, instance, info, error },
      });
    } finally {
      if (replacing) replacements--;
    }
  });

  /**
   * Context: Reset. Serialize requests so reentrant reset cannot overtake retirement observers.
   */
  const resetQueue: t.DevResetReq[] = [];
  dispose$.subscribe(() => (resetQueue.length = 0));
  events.reset.req$.subscribe((e) => {
    resetQueue.push(e);
    if (!resetting) void drainResets();
  });

  async function drainResets() {
    resetting = true;
    try {
      while (resetQueue.length > 0 && !events.disposed) {
        const { tx } = resetQueue.shift()!;
        let error: string | undefined;
        try {
          bus.fire({ type: 'sys.dev/reset:before', payload: { tx, instance } });
          if (events.disposed) return;

          await state.change('reset', (draft) => {
            draft.instance.session = Id.ctx.create();
            Ctx.resetInfo(draft);
          });
          if (events.disposed) return;
          await Ctx.current();
        } catch (err) {
          error = Is.error(err) ? err.message : String(err);
        }

        if (events.disposed) return;
        bus.fire({
          type: 'sys.dev/reset:res',
          payload: { tx, instance, info: state.current, error },
        });
      }
    } finally {
      resetQueue.length = 0;
      resetting = false;
    }
  }

  /**
   * Run the test suite.
   */
  events.run.req$.subscribe(async (e) => {
    const { tx, only } = e;
    const spec = state.current.spec;
    let error: string | undefined;
    try {
      if (spec) {
        const context = await Ctx.current();
        await context.refresh();

        const ctx = context.ctx;
        const results = await spec.run({ ctx, only });
        await context.flush(); // Flush the results from the {ctx} into the state tree: {render.props}.

        results.tests
          .filter((test) => Boolean(test.error))
          .forEach((test) => console.error(test.error));

        /**
         * Update the state tree with the run results.
         */
        const message: t.DevInfoChangeMessage = only ? 'run:subset' : 'run:all';
        await state.change(message, (draft) => {
          draft.run.count++;
          draft.run.results = results;
        });
      }
    } catch (err: any) {
      error = err.message;
    }

    bus.fire({
      type: 'sys.dev/run:res',
      payload: { tx, instance, info: state.current, error },
    });
  });

  /**
   * State: Write.
   */
  events.state.change.req$.subscribe(async (e) => {
    const { tx } = e;
    let error: string | undefined;

    await state.change('state:write', async (draft) => {
      const state = draft.render.state || (draft.render.state = { ...e.initial });

      if (typeof e.mutate === 'function') {
        const res = e.mutate(state);
        if (Is.promise(res)) await res;
      }

      if (typeof e.mutate === 'object') {
        draft.render.state = Obj.clone(e.mutate); // 🐷 TEMP | SLOW (potentially too slow). Not needed when using immutability plugin.
      }

      draft.render.revision.state += 1;
    });

    bus.fire({
      type: 'sys.dev/state/change:res',
      payload: { tx, instance, info: state.current, error },
    });
  });

  /**
   * Props: Write.
   */
  events.props.change.req$.subscribe((e) => {
    const { tx } = e;
    let error: string | undefined;

    state.change('props:write', async (draft) => {
      const props = draft.render.props || (draft.render.props = DEFAULTS.props);
      const res = e.mutate(props);
      if (Is.promise(res)) await res;
      draft.render.revision.props += 1;
    });

    bus.fire({
      type: 'sys.dev/props/change:res',
      payload: { tx, instance, info: state.current, error },
    });
  });

  /**
   * Props: Ensure props changes flushed.
   */
  events.props.flush.pending$
    .pipe(Rx.debounceTime(10), Rx.takeUntil(dispose$))
    .subscribe(async () => {
      await (await Ctx.current()).flush();
    });

  function measure(session: string, size: t.DevRenderedSize) {
    if (!isAttachable()) return;
    const prev = state.measure(session, size);
    if (!prev) return;
    const redraw = !Obj.eql(prev.harness, size.harness) || !Obj.eql(prev.host, size.host) ||
      !Obj.eql(prev.subject, size.subject);
    if (!redraw) return;

    // A synchronous props observer may already have reset or disposed this controller.
    const current = state.current;
    if (!isAttachable() || current.instance.session !== session) return;
    const id = current.render.props?.subject.renderer?.id;
    events.redraw.fire({ target: 'subject', renderers: id ? [id] : [] });
  }

  return { events, measure } as const;
}
