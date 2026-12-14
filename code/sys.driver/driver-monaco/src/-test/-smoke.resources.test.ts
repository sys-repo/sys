import { describe, expect, it } from '../-test.ts';
import { runtimeResourceCount } from './u.smoke.resources.ts';

const page = new URL('https://app.test/tools/monaco/?monaco-smoke');
const loader = './vs/loader.js?v=1';
const editor = ['./vs/editor/editor.main.js', './vs/editor/editor.main.css'];

describe('Monaco browser smoke: runtime resources', () => {
  it('counts assets under the mounted runtime root, ignoring the query string', () => {
    const names = [loader, ...editor, './vs/language/json.js', '/app.js'];
    expect(runtimeResourceCount(names, page, page.href)).to.equal(4);
  });

  it('a loader in the wrong directory cannot stand in for vs/loader.js', () => {
    const names = ['./vs/old/loader.js', ...editor];
    const inspect = () => runtimeResourceCount(names, page, page.href);
    expect(inspect).to.throw('Missing Monaco runtime resource: loader.js');
  });

  it('local Monaco assets do not excuse an unrelated third-party request', () => {
    const external = 'https://cdn.test/extra.js';
    const names = [loader, ...editor, external];
    const inspect = () => runtimeResourceCount(names, page, page.href);
    expect(inspect).to.throw(`Third-party browser resources: ${external}`);
  });
});
