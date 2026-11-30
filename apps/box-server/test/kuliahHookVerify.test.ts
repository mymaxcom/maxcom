import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { HOOK_MAX_BYTES, HOOK_TOLERANCE_MS, verifyStandardWebhook } from '../src/kuliahImport/hookVerify.ts';
import { FakeReader } from '../src/kuliahImport/reader.ts';

const KEY = Buffer.from('0123456789abcdef0123456789abcdef');
const SECRET = `whsec_${KEY.toString('base64')}`;
const NOW = new Date('2026-11-27T10:00:00Z');
const ts = (d: Date) => String(Math.floor(d.getTime() / 1000));

function sign(id: string, timestamp: string, body: Buffer, key: Buffer = KEY): string {
  const mac = createHmac('sha256', key).update(Buffer.concat([Buffer.from(`${id}.${timestamp}.`), body])).digest('base64');
  return `v1,${mac}`;
}

function headersFor(body: Buffer, o: { id?: string; at?: Date; key?: Buffer; sigs?: string[] } = {}) {
  const id = o.id ?? 'msg_abc123';
  const timestamp = ts(o.at ?? NOW);
  return {
    'webhook-id': id,
    'webhook-timestamp': timestamp,
    'webhook-signature': (o.sigs ?? [sign(id, timestamp, body, o.key)]).join(' '),
  };
}

const BODY = Buffer.from(JSON.stringify({ type: 'run.completed', data: { run_id: 'run_12345' } }));

describe('verifyStandardWebhook', () => {
  it('accepts a correct v1 signature', () => {
    const out = verifyStandardWebhook(BODY, headersFor(BODY), SECRET, NOW);
    expect(out).not.toBeNull();
    expect(out?.id).toBe('msg_abc123');
    expect(out?.body).toEqual({ type: 'run.completed', data: { run_id: 'run_12345' } });
  });

  it('accepts when one of two listed signatures matches', () => {
    const t = ts(NOW);
    const wrong = sign('msg_abc123', t, BODY, Buffer.from('another key another key another k'));
    const right = sign('msg_abc123', t, BODY);
    expect(verifyStandardWebhook(BODY, headersFor(BODY, { sigs: [wrong, right] }), SECRET, NOW)).not.toBeNull();
    expect(verifyStandardWebhook(BODY, headersFor(BODY, { sigs: [right, wrong] }), SECRET, NOW)).not.toBeNull();
  });

  it('refuses a changed body byte', () => {
    const h = headersFor(BODY);
    const tampered = Buffer.from(BODY);
    tampered.writeUInt8((tampered.readUInt8(tampered.length - 3) ^ 1) & 0xff, tampered.length - 3);
    expect(verifyStandardWebhook(tampered, h, SECRET, NOW)).toBeNull();
  });

  it('refuses a timestamp 6 minutes old and 6 minutes ahead', () => {
    const old = new Date(NOW.getTime() - 6 * 60_000);
    const ahead = new Date(NOW.getTime() + 6 * 60_000);
    expect(verifyStandardWebhook(BODY, headersFor(BODY, { at: old }), SECRET, NOW)).toBeNull();
    expect(verifyStandardWebhook(BODY, headersFor(BODY, { at: ahead }), SECRET, NOW)).toBeNull();
    expect(HOOK_TOLERANCE_MS).toBe(300_000);
    const edge = new Date(NOW.getTime() - 4 * 60_000);
    expect(verifyStandardWebhook(BODY, headersFor(BODY, { at: edge }), SECRET, NOW)).not.toBeNull();
  });

  it('refuses a missing id, a wrong secret and a body over 64 KiB', () => {
    const h = headersFor(BODY);
    const { 'webhook-id': _id, ...noId } = h;
    expect(verifyStandardWebhook(BODY, noId, SECRET, NOW)).toBeNull();
    const other = `whsec_${Buffer.from('a totally different secret value!').toString('base64')}`;
    expect(verifyStandardWebhook(BODY, h, other, NOW)).toBeNull();
    const big = Buffer.from(JSON.stringify({ pad: 'x'.repeat(HOOK_MAX_BYTES) }));
    expect(big.length).toBeGreaterThan(HOOK_MAX_BYTES);
    expect(verifyStandardWebhook(big, headersFor(big), SECRET, NOW)).toBeNull();
  });

  it('refuses a repeated header, a bad id and bad base64', () => {
    const h = headersFor(BODY);
    expect(verifyStandardWebhook(BODY, { ...h, 'webhook-id': ['msg_abc123', 'msg_abc123'] }, SECRET, NOW)).toBeNull();
    expect(verifyStandardWebhook(BODY, { ...h, 'webhook-signature': 'v1,!!!not-base64!!!' }, SECRET, NOW)).toBeNull();
    expect(verifyStandardWebhook(BODY, headersFor(BODY, { id: 'bad id/with space' }), SECRET, NOW)).toBeNull();
    expect(verifyStandardWebhook(BODY, h, 'whsec_***', NOW)).toBeNull();
    expect(verifyStandardWebhook(BODY, { ...h, 'webhook-timestamp': '12.5' }, SECRET, NOW)).toBeNull();
  });

  it('refuses a valid signature over a body that is not JSON', () => {
    const raw = Buffer.from('not json at all');
    expect(verifyStandardWebhook(raw, headersFor(raw), SECRET, NOW)).toBeNull();
  });

  it('ignores a signature version other than v1', () => {
    const t = ts(NOW);
    const v1 = sign('msg_abc123', t, BODY).replace('v1,', 'v2,');
    expect(verifyStandardWebhook(BODY, headersFor(BODY, { sigs: [v1] }), SECRET, NOW)).toBeNull();
  });
});

describe('FakeReader', () => {
  it('replays its script', async () => {
    const r = new FakeReader({ result: { month: 1 }, pollStates: [{ state: 'running' }, { state: 'done' }] });
    const { runId } = await r.start({ jobId: 'a'.repeat(20), attempt: 0, pages: [], textLayer: null });
    expect(await r.poll(runId)).toEqual({ state: 'running' });
    expect(await r.poll(runId)).toEqual({ state: 'done' });
    expect(await r.poll(runId)).toEqual({ state: 'done' });
    expect(await r.fetchResult('a'.repeat(20))).toEqual({ month: 1 });
    await r.stop(runId);
    await r.cleanup('a'.repeat(20), 1);
    expect(r.calls.map((c) => c.split(':')[0])).toEqual(['start', 'poll', 'poll', 'poll', 'fetchResult', 'stop', 'cleanup']);
    const bad = new FakeReader({ startError: new (await import('../src/kuliahImport/reader.ts')).ReaderError('reader_credit') });
    await expect(bad.start({ jobId: 'a'.repeat(20), attempt: 0, pages: [], textLayer: null })).rejects.toMatchObject({ code: 'reader_credit' });
    const off = new FakeReader({ hookSecretOk: false });
    expect(off.verifyHook(BODY, headersFor(BODY), NOW)).toBeNull();
    const on = new FakeReader({ hookSecretOk: true });
    expect(on.verifyHook(BODY, headersFor(BODY), NOW)).toEqual({ id: 'msg_abc123', type: 'completed', runId: 'run_12345' });
  });
});
