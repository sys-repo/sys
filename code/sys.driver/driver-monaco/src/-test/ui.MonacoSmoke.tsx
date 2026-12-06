import React from 'react';
import { Monaco } from '../mod.ts';
import { Err, Is, type t, Time } from './common.ts';
import { runtimeResourceCount } from './u.smoke.resources.ts';

// Each invalid input must produce a diagnostic from its own language worker.
const samples = [
  { language: 'typescript', text: 'const value: string = 42;' },
  { language: 'json', text: '{ "value": }' },
] as const;
type Language = (typeof samples)[number]['language'];
type Editors = Partial<Record<Language, t.MonacoEditorReady>>;
type Status = 'pending' | 'running' | 'passed' | 'failed';

/** Browser-only runtime proof for local Monaco assets and language workers. */
export const MonacoSmoke: React.FC = () => {
  const editors = React.useRef<Editors>({});
  const [status, setStatus] = React.useState<Status>('pending');

  React.useEffect(() => {
    const lifetime = new AbortController();
    const { signal } = lifetime;
    const data = document.body.dataset;
    delete data.monacoSmokeError;
    delete data.monacoSmokeResources;
    report('pending');
    void run();
    return () => lifetime.abort();

    function report(next: Status) {
      data.monacoSmoke = next;
      setStatus(next);
    }

    async function run() {
      try {
        await waitForWorkers(editors.current, signal, () => report('running'));
        if (signal.aborted) return;

        const names = performance.getEntriesByType('resource').map((entry) => entry.name);
        const count = runtimeResourceCount(names, new URL(location.href), document.baseURI);
        data.monacoSmokeResources = String(count);
        report('passed');
      } catch (error) {
        if (signal.aborted) return;
        const message = Err.normalize(error).message;
        data.monacoSmokeError = message;
        console.error(`Monaco browser smoke failed: ${message}`);
        report('failed');
      }
    }
  }, []);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', height: '100vh' }}>
      {samples.map(({ language, text }) => {
        return (
          <Monaco.Editor
            key={language}
            language={language}
            defaultValue={text}
            onMounted={(ready) => {
              editors.current[language] = ready;
            }}
          />
        );
      })}
      <output data-testid='monaco-smoke'>{status}</output>
    </div>
  );
};

/** One deadline covers editor startup and both workers; never give the second worker a fresh budget. */
async function waitForWorkers(editors: Editors, signal: AbortSignal, onMounted: () => void) {
  let mounted = false;
  let waitingFor = 'editor mounts';
  try {
    await Time.waitFor(probe, { interval: 100, timeout: 6_000, signal });
  } catch (cause) {
    if (signal.aborted) throw cause;
    throw new Error(`Waiting for ${waitingFor}: ${Err.normalize(cause).message}`, { cause });
  }

  function probe() {
    const { typescript, json } = editors;
    if (Is.nil(typescript) || Is.nil(json)) return false;
    if (!mounted) {
      mounted = true;
      onMounted();
    }
    const ready = { typescript, json };
    const missing = samples.filter(({ language }) => !hasMarker(ready[language], language));
    if (missing.length === 0) return true;
    waitingFor = `diagnostic markers from ${missing.map((sample) => sample.language).join(', ')}`;
    return false;
  }
}

function hasMarker(ready: t.MonacoEditorReady, owner: Language) {
  const model = ready.editor.getModel();
  if (Is.nil(model)) throw new Error(`${owner} editor has no model.`);
  return ready.monaco.editor.getModelMarkers({ owner, resource: model.uri }).length > 0;
}
