import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
} from '../../-test.ts';
import { Dom } from '../mod.ts';

describe('Dom.activeElement', () => {
  DomMock.init({ beforeAll, afterAll });

  let fixture: HTMLElement;
  beforeEach(() => {
    fixture = document.body.appendChild(document.createElement('div'));
  });
  afterEach(() => fixture.remove());

  it('reads document focus without requiring it to be inside the element', () => {
    const probe = fixture.appendChild(document.createElement('div'));
    const button = fixture.appendChild(document.createElement('button'));
    button.focus();
    expect(Dom.activeElement(probe)).to.equal(button);
  });

  it('reads focus in the shadow tree rather than returning the host', () => {
    const shadow = fixture.attachShadow({ mode: 'closed' });
    const button = shadow.appendChild(document.createElement('button'));
    const probe = shadow.appendChild(document.createElement('div'));
    expect(Dom.activeElement(probe)).to.equal(null);
    button.focus();
    expect(Dom.activeElement(probe)).to.equal(button);
    expect(Dom.activeElement(fixture)).to.equal(fixture);
  });

  it('reports the host visible at each enclosing shadow boundary', () => {
    const outer = fixture.attachShadow({ mode: 'open' });
    const host = outer.appendChild(document.createElement('div'));
    const inner = host.attachShadow({ mode: 'closed' });
    const button = inner.appendChild(document.createElement('button'));
    button.focus();

    expect(Dom.activeElement(fixture)).to.equal(fixture);
    expect(Dom.activeElement(host)).to.equal(host);
    expect(Dom.activeElement(button)).to.equal(button);
  });

  it('reads focus when named form controls mask DOM members', () => {
    const form = fixture.appendChild(document.createElement('form'));
    const input = form.appendChild(document.createElement('input'));
    input.name = 'getRootNode';
    input.focus();

    // Happy DOM gives inherited members priority. Model the browser's named lookup.
    Object.defineProperty(form, input.name, { value: input, configurable: true });
    expect(Dom.activeElement(form)).to.equal(input);
  });

  it('reads document and shadow focus in a same-origin iframe', () => {
    const frame = document.createElement('iframe');
    frame.srcdoc = '<div></div>';
    fixture.appendChild(frame);
    const doc = frame.contentDocument!;
    expect(doc.defaultView).not.to.equal(window);
    const host = doc.body.appendChild(doc.createElement('div'));
    const button = doc.body.appendChild(doc.createElement('button'));
    button.focus();
    expect(Dom.activeElement(host)).to.equal(button);

    const shadow = host.attachShadow({ mode: 'open' });
    const inner = shadow.appendChild(doc.createElement('button'));
    inner.focus();
    expect(Dom.activeElement(inner)).to.equal(inner);
    expect(Dom.activeElement(host)).to.equal(host);
  });

  it('reads shadow focus even when the document has a different root constructor', () => {
    const frame = fixture.appendChild(document.createElement('iframe'));
    const doc = frame.contentDocument!;
    const view = doc.defaultView!;
    const host = doc.body.appendChild(doc.createElement('div'));
    const shadow = host.attachShadow({ mode: 'closed' });
    const button = shadow.appendChild(doc.createElement('button'));
    button.focus();

    // Happy DOM shares constructors. Model the mismatch after cross-document adoption.
    class OtherShadowRoot extends view.ShadowRoot {}
    Object.defineProperty(view, 'ShadowRoot', { value: OtherShadowRoot, configurable: true });
    expect(shadow instanceof view.ShadowRoot).to.equal(false);
    expect(shadow.activeElement).to.equal(button);
    expect(Dom.activeElement(button)).to.equal(button);
  });

  it('returns null for a detached tree even when its owner document has focus', () => {
    const button = fixture.appendChild(document.createElement('button'));
    button.focus();
    expect(Dom.activeElement(fixture)).to.equal(button);
    const fragment = document.createDocumentFragment();
    const detached = document.createElement('div');
    expect(Dom.activeElement(detached)).to.equal(null);
    fragment.appendChild(detached);
    expect(Dom.activeElement(detached)).to.equal(null);
  });
});
