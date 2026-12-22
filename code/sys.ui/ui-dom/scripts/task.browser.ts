import { Browser } from '@sys/testing/server';

const proof = await Browser.Proof.run({
  scratch: './.tmp/dom-browser',
  page: './src/m.Dom/-test.browser/page.ts',
  test: './src/m.Dom/-test.browser/-activeElement.ts',
});
if (proof.code !== 0) throw new Error(`DOM browser proof failed (${proof.code}).`);
