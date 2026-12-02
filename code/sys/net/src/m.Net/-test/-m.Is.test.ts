import { describe, expect, it, Json } from '../../-test.ts';
import { Net } from '../../mod.ts';

describe('Net.Is.privateIPv4', () => {
  it('classifies the edges of all three RFC 1918 blocks', () => {
    const ranges = [
      {
        before: '9.255.255.255',
        first: '10.0.0.0',
        last: '10.255.255.255',
        after: '11.0.0.0',
      },
      {
        before: '172.15.255.255',
        first: '172.16.0.0',
        last: '172.31.255.255',
        after: '172.32.0.0',
      },
      {
        before: '192.167.255.255',
        first: '192.168.0.0',
        last: '192.168.255.255',
        after: '192.169.0.0',
      },
    ];
    for (const { before, first, last, after } of ranges) {
      for (const address of [first, last]) {
        expect(Net.Is.privateIPv4(address), address).to.eql(true);
      }
      for (const address of [before, after]) {
        expect(Net.Is.privateIPv4(address), address).to.eql(false);
      }
    }
  });

  it('does not treat loopback, link-local or carrier-grade NAT as RFC 1918', () => {
    for (const address of ['127.0.0.1', '169.254.1.1', '100.64.0.1']) {
      expect(Net.Is.privateIPv4(address), address).to.eql(false);
    }
  });

  it('rejects noncanonical literals and non-string values without coercing them', () => {
    const invalid = [
      '',
      '10.1',
      '10.0.0.256',
      '10.00.0.1',
      '10.0.0.+1',
      '10.0.0.1\n',
      ' 10.0.0.1',
      '10.0.0.1:1234',
      'http://10.0.0.1/',
      '::ffff:10.0.0.1',
      null,
      10,
      ['10.0.0.1'],
    ];
    for (const input of invalid) {
      expect(Net.Is.privateIPv4(input), Json.stringify(input, 0)).to.eql(false);
    }
  });
});
