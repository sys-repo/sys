import { Dom } from '../../mod.ts';

// Use the initial same-origin about:blank document, without navigating the frame.
const frame = document.body.appendChild(document.createElement('iframe'));
const foreign = frame.contentDocument!;
const source = foreign.defaultView!;
const destination = document.defaultView!;
if (source.ShadowRoot === destination.ShadowRoot) throw new Error('Expected distinct realms.');

const host = foreign.createElement('div');
const shadow = host.attachShadow({ mode: 'closed' });
const button = shadow.appendChild(foreign.createElement('button'));
document.body.appendChild(document.adoptNode(host));
button.focus();
if (button.ownerDocument !== document || shadow.ownerDocument !== document) {
  throw new Error('The shadow tree did not move to the destination document.');
}
const root = button.getRootNode();
if (root !== shadow) throw new Error('Adoption replaced the original shadow root.');
if (!(root instanceof source.ShadowRoot) || root instanceof destination.ShadowRoot) {
  throw new Error('The owner-document constructor must reject this adopted root.');
}
if (shadow.activeElement !== button || document.activeElement !== host) {
  throw new Error('Expected native focus inside the adopted tree.');
}
if (Dom.activeElement(button) !== button || Dom.activeElement(host) !== host) {
  throw new Error('Lost scoped focus after adoption.');
}

const form = document.body.appendChild(document.createElement('form'));
for (const name of ['getRootNode', 'ownerDocument', 'isConnected']) {
  const input = form.appendChild(document.createElement('input'));
  input.name = name;
  if (Reflect.get(form, name) !== input) throw new Error(`Expected a named control at ${name}.`);
  input.focus();
  if (document.activeElement !== input || Dom.activeElement(form) !== input) {
    throw new Error(`Lost form focus with a control named ${name}.`);
  }
}

await fetch('/passed', { method: 'POST' });
