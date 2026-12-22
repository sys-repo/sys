import { Browser } from '@sys/testing/server';

if (Deno.args.length) throw new TypeError('HttpCmd browser proof accepts no arguments.');

const proof = await Browser.Proof.run({
  scratch: './.tmp/httpcmd-browser-proof',
  page: './src/http.cmd/-test.external/page.ts',
  test: './src/http.cmd/-test.external/-echo.browser-proof.ts',
});
Deno.exitCode = proof.code;
