import {
  act,
  afterAll,
  describe,
  DomMock,
  expect,
  it,
  storageFixture,
  TestReact,
  within,
} from '../../../-test.ts';
import { createDebugSignals } from '../-spec/-SPEC.Debug.tsx';
import { Root } from '../-spec/-ui.Root.tsx';
import { Schedule, Signal } from '../common.ts';
import { cursorRoot } from './u.fixture.cursor.ts';
import { commandKey, keydown } from './u.fixture.keyboard.ts';

describe('KeyValue spec UI: row Copy', () => {
  afterAll(DomMock.unpolyfill);

  it('confirms each row independently and counts successful writes across sizes', async () => {
    using _storage = storageFixture();
    const url = 'https://example.com/sample/documents/sample-001';
    const ref = 'sample-reference-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789';
    const writes: string[] = [];
    const first = Promise.withResolvers<void>();
    let write = () => first.promise;
    using _clipboard = mockClipboard((text) => {
      writes.push(text);
      return write();
    });

    const debug = createDebugSignals();
    debug.props.sample.value = 'row-copy';
    function Sample() {
      Signal.useRedrawEffect(debug.listen);
      return <Root debug={debug} />;
    }
    using view = await TestReact.render(<Sample />);
    const ui = within(view.container);
    const density = (name: string) => within(ui.getByRole('region', { name }));
    const copyDocument = (name: string) =>
      density(name).getByRole('button', { name: 'Copy document URL' });
    const medium = density('Medium (md)');
    const reference = medium.getByRole('button', { name: 'Copy sample reference' });
    const footer = ui.getByLabelText('Clipboard verification');
    const link = medium.getByRole('link', { name: 'SAMPLE-001' });
    await update(() => link.focus());
    expect(document.activeElement).to.equal(link);
    expect(footer.textContent).to.include('current: document');
    const root = cursorRoot(ui.getByRole('region', { name: 'Medium (md)' }));
    await update(() => keydown(link, 'ArrowDown'));
    expect(footer.textContent).to.include('current: reference');
    expect(document.activeElement).to.equal(root);
    expect(writes).to.be.empty;
    await update(() => {
      reference.click();
      reference.click();
    });
    expect(footer.textContent).to.include('No copy yet');
    expect(writes).to.eql([ref]);
    await update(first.resolve);
    expect(medium.getAllByRole('status').map((el) => el.textContent)).to.eql(['', 'Copied']);
    expect(footer.textContent).to.include('Medium · Sample reference copied (1)');

    const input = ui.getByRole<HTMLInputElement>('textbox', { name: 'Verification' });
    await update(() => enterText(input, ref));
    write = () => Promise.reject(new Error('Write failed'));
    await update(() => copyDocument('Medium (md)').click());
    expect(footer.textContent).to.include('Medium · Document URL: copy failed');
    expect(input.value).to.eql(ref);
    write = () => Promise.resolve();
    await update(() => link.focus());
    expect(keydown(link, 'Escape').defaultPrevented).to.be.true;
    expect(document.activeElement).to.equal(root);
    expect(writes).to.eql([ref, url]);
    await update(() => keydown(root, 'c', commandKey()));
    expect(writes).to.eql([ref, url, url]);
    expect(footer.textContent).to.include('Medium · Document URL copied (2)');
    expect(input.value).to.eql('');
    await update(() => copyDocument('Compact (xs)').click());
    expect(footer.textContent).to.include('Compact · Document URL copied (3)');

    const pendingAtReset = Promise.withResolvers<void>();
    write = () => pendingAtReset.promise;
    await update(() => reference.click());
    expect(writes).to.eql([ref, url, url, url, ref]);
    await update(debug.reset);
    await update(() => debug.props.sample.value = 'row-copy');
    await update(pendingAtReset.resolve);
    const reset = ui.getByLabelText('Clipboard verification');
    expect(reset.textContent).to.include('No copy yet');
    await update(() => copyDocument('Medium (md)').click());
    expect(reset.textContent).to.include('Medium · Document URL copied (1)');
  });
});

function update(fn: () => void) {
  return act(() => {
    fn();
    return Schedule.micro();
  });
}

function mockClipboard(writeText: (text: string) => Promise<void>): Disposable {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  return {
    [Symbol.dispose]() {
      if (original) Object.defineProperty(navigator, 'clipboard', original);
      else Reflect.deleteProperty(navigator, 'clipboard');
    },
  };
}

function enterText(input: HTMLInputElement, text: string) {
  const win = input.ownerDocument.defaultView!;
  // Use the native setter so React observes the input event as an edit.
  const value = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value');
  value!.set!.call(input, text);
  input.dispatchEvent(new win.Event('input', { bubbles: true }));
}
