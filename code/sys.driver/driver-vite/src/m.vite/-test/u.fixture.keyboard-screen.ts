import { FakeSpinner } from '@sys/cli/testing';
import { Rx, stripAnsi, WebFixture } from '../../-test.ts';
import { Is, type t } from '../common.ts';
import { devWithDeps } from '../u.dev/mod.ts';
import { DevScreen } from '../u.dev/u.screen.ts';
import { paths, pkg, processEvent } from './u.fixture.dev.ts';
import type { KeyboardFixtureLaunch } from './u.fixture.keyboard.ts';

/** Capture real startup and ready frames while the test controls the child log and viewport. */
export function readyScreenFixture(args: { port: number; local: string; network: string }) {
  const spinner = FakeSpinner.create();
  let width = 100;
  let startup = '';
  let frame = '';
  let stdout: ((text: string) => void) | undefined;
  const terminal: t.ViteDev.Screen.Runtime.Terminal = {
    cursorRows: 1,
    isTerminal: () => true,
    size: () => ({ width, height: 24 }),
    events() {
      const resize$ = Rx.subject<t.Cli.Screen.SizeChanged>().asObservable();
      return Rx.toLifecycle<t.Cli.Screen.Events>(Rx.lifecycle(), { $: resize$, resize$ });
    },
    repaint: (text) => frame = stripAnsi(text),
    spinner: () => spinner,
  };
  const launch: KeyboardFixtureLaunch = async (deps) => {
    // Port availability is deterministic only for startup; restore the listener before dispatch.
    using _listen = WebFixture.Property.mock([{
      target: Deno,
      key: 'listen',
      descriptor: { value: () => ({ close() {} }) },
    }]);
    const input = { pkg: pkg(), paths: paths(), port: args.port, reporter: 'screen' } as const;
    const initial = `Local: ${args.local}\nNetwork: ${args.network}\n`;
    return await devWithDeps(input, {
      ...deps,
      spawn({ readySignal }) {
        if (!Is.func(readySignal)) throw new Error('Missing child readiness filter');
        const child = deps.spawn();
        stdout = attachChildOutput(child, readySignal, initial);
        return child;
      },
      createScreen(config) {
        const reporter = DevScreen.create({ ...config, deps: { terminal } });
        startup = stripAnsi(spinner.text);
        return reporter;
      },
    });
  };
  return {
    launch,
    get startup() {
      return startup;
    },
    get frame() {
      return frame;
    },
    setWidth: (next: number) => width = next,
    log(text: string) {
      if (!stdout) throw new Error('Child not started');
      stdout(`${text}\n`);
    },
  };
}

/** Match Process.spawn: deliver stdout first, then check readiness until the first match. */
function attachChildOutput(
  child: t.Process.Handle,
  filter: t.Process.ReadySignalFilter,
  initial: string,
) {
  let ready = false;
  let receive: Parameters<typeof child.onStdOut>[0] | undefined;
  function emit(text: string) {
    if (!receive) throw new Error('Child output not subscribed');
    const event = processEvent('stdout', text);
    receive(event);
    if (!ready) ready = Boolean(filter(event));
  }
  child.onStdOut = (callback) => {
    receive = callback;
    return child;
  };
  child.whenReady = () => {
    emit(initial);
    if (!ready) throw new Error('Child readiness was not established');
    return Promise.resolve(child);
  };
  return emit;
}
