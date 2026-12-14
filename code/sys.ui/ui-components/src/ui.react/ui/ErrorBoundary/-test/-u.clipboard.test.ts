import { describe, expect, it } from '../../../-test.ts';
import { formatErrorForClipboard } from '../u.clipboard.ts';

const error = () => ({
  name: 'Error',
  message: 'Save failed',
  stack: 'Error: Save failed\n  at save',
});

describe('ErrorBoundary: clipboard diagnostics', () => {
  it('cycle and unreadable property → preserve the title, stack and readable siblings', () => {
    const cyclic: Record<string, unknown> = { label: 'draft' };
    cyclic.self = cyclic;
    let getterCalls = 0;
    const text = formatErrorForClipboard({
      ...error(),
      cyclic,
      get secret() {
        getterCalls++;
        throw new Error('unreadable');
      },
      status: 503,
    });
    expect(text.startsWith('Error: Save failed\n\n  at save\n')).to.eql(true);
    expect(text).to.include('[Circular]');
    expect(text).to.include('[unreadable]');
    expect(text).to.include('draft');
    expect(text).to.include('503');
    expect(getterCalls).to.eql(0);
  });

  it('extras enumeration fails → preserves the title and cause', () => {
    const value = new Proxy({ ...error(), cause: 'Disk full' }, {
      ownKeys() {
        throw new Error('cannot enumerate');
      },
    });
    const text = formatErrorForClipboard(value);
    expect(text.startsWith('Error: Save failed\n')).to.eql(true);
    expect(text).to.include('Disk full');
    expect(text).to.include('props:\n  [unreadable]');
  });

  it('nested enumeration fails → only the unreadable member is replaced', () => {
    const bad = new Proxy({}, {
      ownKeys() {
        throw new Error('cannot enumerate child');
      },
    });
    const text = formatErrorForClipboard({ ...error(), status: 507, bad, requestId: 'R17' });
    expect(text).to.include('"status": 507');
    expect(text).to.include('"bad": "[unreadable]"');
    expect(text).to.include('"requestId": "R17"');
  });

  it('oversized key → omits the value without mislabeling it', () => {
    const prefix = 'k'.repeat(500);
    const literal = `${prefix} [truncated]`;
    const overlong = prefix + 'x'.repeat(20);
    const text = formatErrorForClipboard({ ...error(), [literal]: 'first', [overlong]: 'second' });
    expect(text).to.include(`"${literal}": "first"`);
    expect(text).not.to.include('"second"');
    expect(text.endsWith('\n  }\n  [truncated]\n')).to.eql(true);
  });

  it('member budget exhausted → omission notice does not overwrite a real ellipsis key', () => {
    const extras = Object.fromEntries(Array.from({ length: 64 }, (_, index) => [`p${index}`, 0]));
    const text = formatErrorForClipboard({ ...error(), '…': 'keep me', ...extras });
    expect(text).to.include('"…": "keep me"');
    expect(text).not.to.include('"p63"');
    expect(text.endsWith('\n  }\n  [truncated]\n')).to.eql(true);
  });

  it('long message → one clipped heading leaves room for the exact stack frame', () => {
    const message = 'm'.repeat(3_000);
    const header = `Error: ${message}`;
    const frame = '    at save (editor.ts:7:9)';
    for (const stack of [`${header}\n${frame}`, [header, frame]]) {
      const text = formatErrorForClipboard({ message, stack });
      expect(text.split('Error: ')).to.have.lengthOf(2);
      expect(text.endsWith(` [truncated]\n\n${frame}\n`)).to.eql(true);
    }
  });

  it('non-string message → renders a number and marks an object without coercion', () => {
    expect(formatErrorForClipboard({ message: 503 })).to.eql('Error: 503\n');
    let calls = 0;
    const message = {
      toString() {
        calls++;
        throw new Error('cannot coerce');
      },
    };
    expect(formatErrorForClipboard({ message })).to.eql('Error: [unreadable]\n');
    expect(calls).to.eql(0);
  });

  it('oversized and deeply nested details → visibly incomplete clipboard text', () => {
    let deep: unknown = 'too deep';
    for (const _ of Array(50).fill(null)) deep = { deep };
    const text = formatErrorForClipboard({
      ...error(),
      cause: deep,
      huge: 'é'.repeat(100_000),
    });
    expect(text.startsWith('Error: Save failed\n')).to.eql(true);
    expect(text).to.include('[depth limit]');
    expect(text).to.include('[truncated]');
    expect(text).not.to.include('too deep');
    expect(text.length).to.be.lessThan(10_000);
  });

  it('wide array → stops reading members before formatting the preview', () => {
    let reads = 0;
    const cause = new Proxy(Array(1_000).fill('entry'), {
      getOwnPropertyDescriptor(target, key) {
        if (key !== 'length') reads++;
        return Reflect.getOwnPropertyDescriptor(target, key);
      },
      get() {
        throw new Error('cannot read array by property access');
      },
    });
    const text = formatErrorForClipboard({ ...error(), cause });
    expect(text).to.include('entry');
    expect(text).to.include('[truncated]');
    expect(reads).to.eql(64);
  });

  it('non-Error with a formatting hook → renders diagnostics without invoking the hook', () => {
    let calls = 0;
    const value = {
      detail: 'draft',
      toJSON() {
        calls++;
        throw new Error('cannot encode');
      },
    };
    const text = formatErrorForClipboard(value);
    expect(text.startsWith('Non-Error value thrown\n')).to.eql(true);
    expect(text).to.include('value:');
    expect(text).to.include('draft');
    expect(calls).to.eql(0);
  });
});
