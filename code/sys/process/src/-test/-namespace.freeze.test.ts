import { describe, expect, it } from '../-test/mod.ts';
import { Open } from '../m.open/mod.ts';
import { Process } from '../m.process/mod.ts';
import { Process as RootProcess } from '../mod.ts';

describe('process namespace freeze contract', () => {
  it('the package root and process subpath share the same Process object', () => {
    expect(RootProcess).to.equal(Process);
  });

  it('freezes every exported namespace API and capability namespace', () => {
    const namespaces = [
      Open,
      Process,
      Process.Signal,
      Process.Script,
      Process.stdout,
      Process.Port,
      Process.Terminate,
    ];
    for (const namespace of namespaces) expect(Object.isFrozen(namespace)).to.eql(true);
  });
});
