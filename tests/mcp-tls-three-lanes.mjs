// Read-only diagnostic; standalone extension of #204's two-lane HTTP/1.1 probe.
// Default: loopback TLS self-test (OpenSSL CLI generates an ephemeral trusted cert).
// For a future explicitly authorized measurement: --live --region EU|US|ASIA|UNKNOWN.
// No live call occurs without --live. No tool calls; no retry; no credentials.
import https from 'node:https';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const live = process.argv.includes('--live');
const args = process.argv.slice(2);
const region = args[args.indexOf('--region') + 1];
if (live) {
  assert.equal(args.length, 3, 'Usage: --live --region EU|US|ASIA|UNKNOWN');
  assert.match(region || '', /^(EU|US|ASIA|UNKNOWN)$/);
  assert(args.includes('--region'));
} else assert.deepEqual(args, [], 'Default is local test; live requires explicit flag and region');
const lanes = ['full', 'resumed', 'reused'];
const sampleCount = live ? 10 : 12;
const nearestRank = (xs, p) => xs.length
  ? +[...xs].sort((a, b) => a - b)[Math.ceil(xs.length * p) - 1].toFixed(3)
  : null;

function classify(x) {
  // isSessionReused() is recorded at secureConnect for *new sockets* only.
  if (x.socketReused) return 'reused';
  if (!Number.isFinite(x.tlsHandshakeMs) || typeof x.sessionReused !== 'boolean') return 'unclassified';
  return x.sessionReused ? 'resumed' : 'full';
}
assert.equal(classify({ socketReused: false, sessionReused: false, tlsHandshakeMs: 1 }), 'full');
assert.equal(classify({ socketReused: false, sessionReused: true, tlsHandshakeMs: 1 }), 'resumed');
assert.equal(classify({ socketReused: true, sessionReused: true, tlsHandshakeMs: null }), 'reused');
assert.equal(classify({ socketReused: false, sessionReused: null, tlsHandshakeMs: null }), 'unclassified');

let temp, fixture, agents, url, n = 0;
const rows = [], primers = [], errors = [];
try {
  let ca;
  if (live) {
    url = new URL('https://voce.life/mcp');
  } else {
    temp = await mkdtemp(join(tmpdir(), 'voce-tls-three-lanes-'));
    // Local IIS/browser trust settings are untouched: only these agents trust this cert.
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes',
      '-keyout', join(temp, 'key.pem'), '-out', join(temp, 'cert.pem'), '-days', '1',
      '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1'],
      { stdio: 'ignore', timeout: 10000 });
    ca = await readFile(join(temp, 'cert.pem'));
    fixture = https.createServer({
      key: await readFile(join(temp, 'key.pem')), cert: ca,
      minVersion: 'TLSv1.3', maxVersion: 'TLSv1.3', ALPNProtocols: ['http/1.1']
    }, (req, res) => {
      let data = '';
      req.on('data', c => { data += c; if (data.length > 1024) req.destroy(); });
      req.on('end', () => {
        const m = JSON.parse(data);
        assert.equal(m.method, 'ping');
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        res.end(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: {} }));
      });
    });
    await new Promise((resolve, reject) => {
      fixture.once('error', reject);
      fixture.listen(0, '127.0.0.1', resolve);
    });
    url = new URL('https://127.0.0.1:' + fixture.address().port + '/mcp');
  }
  const common = {
    ca, minVersion: 'TLSv1.3', maxVersion: 'TLSv1.3', ALPNProtocols: ['http/1.1'],
    maxSockets: 1, maxFreeSockets: 1, rejectUnauthorized: true
  };
  agents = {
    full: new https.Agent({ ...common, keepAlive: false, maxCachedSessions: 0 }),
    resumed: new https.Agent({ ...common, keepAlive: false, maxCachedSessions: 10 }),
    reused: new https.Agent({ ...common, keepAlive: true, maxCachedSessions: 0 }),
  };

  // Repeated identical method, stable protocol/version, rotating lane order controls drift.
  function ping(lane) {
    const id = ++n;
    const payload = JSON.stringify({ jsonrpc: '2.0', id, method: 'ping', params: {} });
    const start = performance.now(), startedAtUtc = new Date().toISOString();
    return new Promise((resolve, reject) => {
      let dns = null, tcp = null, secure = null, socket, tlsProtocol = null, alpn = null,
        sessionReused = null, ttfb = null;
      const req = https.request(url, {
        agent: agents[lane], method: 'POST',
        headers: {
          'content-type': 'application/json', accept: 'application/json, text/event-stream',
          'mcp-protocol-version': '2025-11-25', 'content-length': Buffer.byteLength(payload)
        }
      }, res => {
        ttfb = performance.now() - start;
        let size = 0, chunks = [];
        res.on('data', c => {
          size += c.length;
          if (size > 131072) return req.destroy(Error('response exceeded bound'));
          chunks.push(c);
        });
        res.once('error', reject);
        res.once('aborted', () => reject(Error('response aborted')));
        res.once('end', () => {
          try {
            assert.equal(res.statusCode, 200);
            assert.equal(res.headers['cache-control'], 'no-store');
            assert.deepEqual(JSON.parse(Buffer.concat(chunks)), { jsonrpc: '2.0', id, result: {} });
            const socketReused = Boolean(req.reusedSocket);
            // No TLS handshake timings on reused connections (missing is not zero).
            const row = {
              requestedLane: lane, startedAtUtc, socketReused, sessionReused,
              tlsProtocol: tlsProtocol ?? socket?.getProtocol(),
              alpn: alpn ?? socket?.alpnProtocol ?? null,
              dnsSinceStartMs: dns, tcpSinceStartMs: tcp, tlsSinceStartMs: secure,
              tlsHandshakeMs: secure !== null && tcp !== null ? secure - tcp : null,
              ttfbMs: ttfb, totalMs: performance.now() - start, bytes: size,
              ray: /^[0-9a-f]{16,32}-[A-Z]{3}$/i.test(String(res.headers['cf-ray'] || ''))
                ? res.headers['cf-ray'] : null
            };
            row.actualLane = classify(row);
            assert.equal(row.tlsProtocol, 'TLSv1.3');
            assert.equal(row.alpn, 'http/1.1');
            assert.notEqual(row.actualLane, 'unclassified');
            resolve(row);
          } catch (err) { reject(err); }
        });
      });
      req.on('socket', s => {
        socket = s;
        if (!req.reusedSocket) {
          s.once('lookup', () => { dns = performance.now() - start; });
          s.once('connect', () => { tcp = performance.now() - start; });
          s.once('secureConnect', () => {
            secure = performance.now() - start;
            sessionReused = s.isSessionReused();
            tlsProtocol = s.getProtocol();
            alpn = s.alpnProtocol;
          });
        }
      });
      const timer = setTimeout(() => req.destroy(Error('absolute request timeout')), 10000);
      timer.unref();
      req.once('close', () => clearTimeout(timer));
      req.once('error', reject);
      req.end(payload);
    });
  }
  // Establish server-issued TLS 1.3 ticket and pooled socket; never mix priming in measured rows.
  for (const lane of ['resumed', 'reused']) primers.push(await ping(lane));
  // Give TLS 1.3 NewSessionTicket a chance to arrive; server may still decline resumption.
  await sleep(100);
  for (let i = 0; i < sampleCount; i++) {
    for (const lane of [...lanes.slice(i % lanes.length), ...lanes.slice(0, i % lanes.length)]) {
      rows.push(await ping(lane));
    }
    if (live) await sleep(250);
  }
} catch (e) {
  errors.push(e.message);
  process.exitCode = 1;
} finally {
  for (const a of Object.values(agents ?? {})) a.destroy();
  if (fixture) await new Promise(r => fixture.close(r));
  if (temp) await rm(temp, { recursive: true, force: true });
}
const matrix = {};
for (const lane of lanes) {
  matrix[lane] = Object.fromEntries([...lanes, 'unclassified'].map(actual =>
    [actual, rows.filter(r => r.requestedLane === lane && r.actualLane === actual).length]));
}
const summary = Object.fromEntries(lanes.map(lane => {
  const group = rows.filter(r => r.actualLane === lane && r.requestedLane === lane);
  const quantiles = key => {
    const a = group.map(r => r[key]).filter(Number.isFinite);
    return { n: a.length, p50: nearestRank(a, .5), p95: nearestRank(a, .95), p99: nearestRank(a, .99) };
  };
  return [lane, { n: group.length, tlsHandshakeMs: quantiles('tlsHandshakeMs'),
    ttfbMs: quantiles('ttfbMs'), totalMs: quantiles('totalMs') }];
}));
const validComparison = !errors.length && rows.length === sampleCount * lanes.length &&
  lanes.every(lane => matrix[lane][lane] >= sampleCount * .8);
console.log(JSON.stringify({
  scope: live ? 'public HTTP/1.1 TLS 1.3 pings; not a cold isolate test or rank'
    : 'local TLS 1.3 fixture only; not Cloudflare/network performance',
  node: process.version, openssl: process.versions.openssl, region: live ? region : 'loopback',
  planned: sampleCount * lanes.length, completed: rows.length, primers, errors, matrix,
  validComparison, summary, rows
}, null, 2));
if (!live && !errors.length) {
  assert.equal(rows.length, sampleCount * lanes.length);
  assert.equal(primers.length, 2);
  for (const lane of lanes) assert.equal(matrix[lane][lane], sampleCount, lane);
  assert(rows.filter(r => r.actualLane === 'reused').every(r => r.tlsHandshakeMs === null));
  assert(rows.filter(r => r.actualLane !== 'reused').every(r => r.tlsHandshakeMs >= 0));
}
if (!validComparison) process.exitCode = 1;
