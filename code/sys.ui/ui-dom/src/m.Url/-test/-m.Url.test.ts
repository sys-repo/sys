import { Url as UrlBase } from '@sys/immutable/url';
import { Url as UrlBaseBase } from '@sys/std/url';

import {
  afterAll,
  beforeAll,
  describe,
  DomMock,
  expect,
  expectTypeOf,
  it,
  type t,
} from '../../-test.ts';
import { Url } from '../mod.ts';

describe('Url', () => {
  DomMock.init({ beforeAll, afterAll });

  it('API', async () => {
    const m = await import('@sys/ui-dom/url');
    expect(m.Url).to.equal(Url);

    // Ensure all base Url fields are preserved by reference.
    const keysStd = Object.keys(UrlBaseBase) as (keyof typeof UrlBaseBase)[];
    const keysImmutable = Object.keys(UrlBase) as (keyof typeof UrlBase)[];
    keysStd.forEach((key) => expect(Url[key]).to.equal(UrlBase[key]));
    keysImmutable.forEach((key) => expect(Url[key]).to.equal(UrlBase[key]));
  });

  describe('Url.bindToWindow', () => {
    it('has the expected signature', () => {
      type T = (ref: t.Immutable.Url.Ref, options?: t.DomUrlBindOptions) => t.DomUrlBinding;
      expectTypeOf(Url.bindToWindow).toEqualTypeOf<T>();
    });

    it('mirrors immutable URL ref changes into window.location (replace mode, same-origin)', () => {
      const { location } = globalThis.window;
      const href = 'https://example.com/app?foo=1';
      location.href = href;

      const ref = Url.ref(href);
      const binding = Url.bindToWindow(ref, { mode: 'replace' });

      expect(binding.ref).to.equal(ref);
      expect(location.href).to.eql(href);

      ref.change((u) => {
        u.pathname = '/other';
        u.searchParams.set('bar', '2');
      });

      expect(location.origin).to.eql('https://example.com');
      expect(location.pathname).to.eql('/other');
      expect(location.search).to.eql('?foo=1&bar=2');

      binding.dispose();
    });

    it('performs hard navigation for cross-origin URLs', () => {
      const { location } = globalThis.window;
      location.href = 'https://example.com/app';

      const ref = Url.ref('https://other.test/path');
      const binding = Url.bindToWindow(ref);

      expect(location.href).to.eql('https://other.test/path');

      binding.dispose();
    });

    it('stops mirroring after dispose', () => {
      const { location } = globalThis.window;
      location.href = 'https://example.com/app';

      const ref = Url.ref('https://example.com/app');
      const binding = Url.bindToWindow(ref);
      const before = location.href;

      binding.dispose();

      ref.change((u) => {
        u.pathname = '/after-dispose';
      });

      expect(location.href).to.eql(before);
    });

    it('is a no-op when window is not available (SSR-like)', () => {
      const globalAny = globalThis as any;
      const originalWindow = globalAny.window;

      try {
        delete globalAny.window;

        const ref = Url.ref('https://example.com/app');
        const binding = Url.bindToWindow(ref);

        expect(binding.ref).to.equal(ref);
        binding.dispose();
      } finally {
        globalAny.window = originalWindow;
      }
    });
  });
});
