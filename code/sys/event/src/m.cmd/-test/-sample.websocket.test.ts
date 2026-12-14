import { Net } from '@sys/net';
import { describe, expect, it, Json, type t } from '../../-test.ts';
import { Cmd } from '../mod.ts';
import { fromWebSocket } from '../m.transport/mod.ts';
import { WebSocketFixture } from './u.fixture.websocket.ts';

describe('Cmd over WebSocket', () => {
  it('invalid payload → no socket frame; shared children → complete frame', () => {
    const frames: string[] = [];
    const ws = { send: (frame: string) => frames.push(frame) } as unknown as WebSocket;
    const endpoint = fromWebSocket(ws);
    expect(() => endpoint.postMessage({ nested: undefined })).to.throw();
    expect(frames).to.eql([]);
    const child = { text: '[Circular]' };
    endpoint.postMessage([child, child]);
    expect(frames).to.eql(['[{"text":"[Circular]"},{"text":"[Circular]"}]']);
  });

  it('unencodable result → one effect and a correlated error; next command succeeds', async () => {
    type Payload = { ping: { n: number } };
    type Result = { ping: { nested: number | undefined } };
    const cmd = Cmd.make<'ping', Payload, Result>({ ns: 'test' });
    const clientWire = socketWire();
    const hostWire = socketWire();
    let calls = 0;
    using _host = cmd.host(fromWebSocket(hostWire.socket), {
      ping: ({ n }) => {
        calls++;
        return { nested: n === 0 ? undefined : n };
      },
    });
    using client = cmd.client(fromWebSocket(clientWire.socket));

    const invalid = await client.send('ping', { n: undefined } as unknown as Payload['ping'])
      .catch((error) => error);
    expect(invalid).to.be.instanceOf(TypeError);
    expect(clientWire.frames).to.eql([]);
    expect(calls).to.eql(0);

    const first = client.send('ping', { n: 0 }).catch((error) => error);
    const request = Json.parse<t.Cmd.Wire.Request>(clientWire.frames[0]);
    hostWire.receive(clientWire.frames[0]);
    await Promise.resolve();
    expect(calls).to.eql(1);
    expect(hostWire.frames.map((frame) => Json.parse(frame))).to.eql([{
      kind: 'cmd:result',
      id: request?.id,
      name: 'ping',
      ns: 'test',
      error: 'Command result is not JSON data.',
    }]);
    clientWire.receive(hostWire.frames[0]);
    const error = await first;
    expect(error.name).to.eql('CmdError.Remote');
    expect(error.message).to.eql('Command result is not JSON data.');

    const next = client.send('ping', { n: 42 });
    hostWire.receive(clientWire.frames[1]);
    await Promise.resolve();
    expect(calls).to.eql(2);
    expect(hostWire.frames).to.have.length(2);
    clientWire.receive(hostWire.frames[1]);
    expect(await next).to.eql({ nested: 42 });
  });

  const result = { kind: 'cmd:result', id: 'req-ping', name: 'ping' };
  const malformed = [
    { label: 'array with result fields', value: Object.assign([], result) },
    { label: 'non-string error', value: { ...result, error: false, payload: 1n } },
    { label: 'custom prototype', value: Object.assign(Object.create({}), result) },
  ];
  for (const { label, value } of malformed) {
    it(`${label} → encoding error and no frame`, () => {
      const wire = socketWire();
      const endpoint = fromWebSocket(wire.socket);
      expect(() => endpoint.postMessage(value)).to.throw(TypeError);
      expect(wire.frames).to.eql([]);
    });
  }

  it('result metadata accessor → refusal without a getter call or frame', () => {
    const wire = socketWire();
    const endpoint = fromWebSocket(wire.socket);
    let reads = 0;
    const value = {
      ...result,
      get error() {
        reads++;
        return 'private error';
      },
    };
    expect(() => endpoint.postMessage(value)).to.throw(TypeError);
    expect(reads).to.eql(0);
    expect(wire.frames).to.eql([]);
  });

  it('unencodable result payload → one error frame, no getter calls or diagnostics on the wire', () => {
    const wire = socketWire();
    const endpoint = fromWebSocket(wire.socket);
    let reads = 0;
    endpoint.postMessage({
      ...result,
      payload: {
        get secret() {
          reads++;
          return 'private payload';
        },
      },
      error: 'private error',
      errorCause: { message: 'private cause' },
    });
    expect(reads).to.eql(0);
    expect(wire.frames.map((frame) => Json.parse(frame))).to.eql([{
      kind: 'cmd:result',
      id: 'req-ping',
      name: 'ping',
      error: 'Command result is not JSON data.',
    }]);
  });

  it('socket send failure → no fallback frame or retry', () => {
    let sends = 0;
    const failure = new Error('socket closed during send');
    const ws = {
      send() {
        sends++;
        throw failure;
      },
    } as unknown as WebSocket;
    const endpoint = fromWebSocket(ws);
    const result = { kind: 'cmd:result', id: 'req-ping', name: 'ping', payload: 42 };
    expect(() => endpoint.postMessage(result)).to.throw(failure);
    expect(sends).to.eql(1);
  });

  describe('vanilla WebSocket networking baseline', () => {
    it('ping/pong roundtrip over localhost WebSocket', async () => {
      const port = Net.port();
      const ac = new AbortController();

      // Server: upgrade to WebSocket and echo "ping" → "pong", then close.
      Deno.serve({ hostname: '127.0.0.1', port, signal: ac.signal }, (req) => {
        const { socket, response } = Deno.upgradeWebSocket(req);
        const serverPort = WebSocketFixture.portFromWebSocket(socket);

        serverPort.addEventListener('message', (event) => {
          const msg = event.data as { id: string; type: 'ping' | 'pong' };
          if (msg.type === 'ping') {
            serverPort.postMessage({ id: msg.id, type: 'pong' });
            serverPort.close?.(); // close server side once we’re done
          }
        });

        return response;
      });

      // Client: connect, send "ping", await "pong".
      const ws = new WebSocket(`ws://127.0.0.1:${port}`);
      const closed = new Promise<void>((resolve) => {
        // Track close so we can wait for it (avoids leak warnings).
        ws.onclose = () => resolve();
      });

      await WebSocketFixture.waitForOpen(ws);

      const clientPort = WebSocketFixture.portFromWebSocket(ws);
      const id = '1';

      const result = await new Promise<{ id: string; type: string }>((resolve) => {
        clientPort.addEventListener('message', (event) => {
          const msg = event.data as { id: string; type: string };
          if (msg.id === id) resolve(msg);
        });

        clientPort.postMessage({ id, type: 'ping' });
      });

      expect(result.type).to.equal('pong');

      // Close client side and wait for both ends to tear down.
      clientPort.close?.();
      await closed;

      // Now stop the HTTP server.
      ac.abort();
    });
  });

  describe('Cmd → WebSocket (host/client)', () => {
    it('roundtrip', async () => {
      /**
       * Sequence:
       * 1. Setup dynamic port (Net.port()).
       * 2. Start Deno.serve() with WebSocket upgrade.
       * 3. Inside upgrade handler → adapt the WebSocket with fromWebSocket() and create Cmd.host.
       * 4. Connect client WebSocket.
       * 5. Adapt client WebSocket with fromWebSocket() and create Cmd.client.
       * 6. Send one or more commands.
       * 7. Assert results.
       * 8. Close client & server sockets.
       * 9. Abort server.
       * 10. Await all closure promises.
       */
      type Name = 'ping';
      type Payload = { ping: { count: number } };
      type Result = { ping: { count: number; ok: boolean } };

      const port = Net.port();
      const ac = new AbortController();
      const cmd = Cmd.make<Name, Payload, Result>();

      let serverEndpoint: t.Cmd.Endpoint | undefined;

      Deno.serve({ hostname: '127.0.0.1', port, signal: ac.signal }, (req) => {
        const { socket, response } = Deno.upgradeWebSocket(req);
        const endpoint = fromWebSocket(socket);
        serverEndpoint = endpoint;

        const host = cmd.host(endpoint, { ping: (e) => ({ ok: true, count: e.count + 1 }) });
        socket.onclose = () => host.dispose();

        return response;
      });

      const ws = new WebSocket(`ws://127.0.0.1:${port}`);
      const clientClosed = new Promise<void>((resolve) => (ws.onclose = () => resolve()));
      await WebSocketFixture.waitForOpen(ws);

      const clientEndpoint = fromWebSocket(ws);
      const client = cmd.client(clientEndpoint);

      const result = await client.send('ping', { count: 41 });

      expect(result.ok).to.equal(true);
      expect(result.count).to.equal(42);

      // Cleanup:
      client.dispose();
      clientEndpoint.close?.();
      serverEndpoint?.close?.();
      await clientClosed;
      ac.abort();
    });
  });
});

function socketWire() {
  const frames: string[] = [];
  const socket = { send: (frame: string) => frames.push(frame) } as unknown as WebSocket;
  const receive = (frame: string) =>
    socket.onmessage?.(new MessageEvent('message', { data: frame }));
  return { socket, frames, receive };
}
