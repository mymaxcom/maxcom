import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.ts';
import { runCloudLink } from '../src/cli/cloudLink.ts';
import { setBoxMainFeatures } from '../src/sync/agent.ts';
import { relayAad, sealToBox } from '../src/sync/cameraRelayCrypto.ts';
import { issueLinkCode } from '../src/sync/sites.ts';
import { loadSyncKey } from '../src/sync/syncKey.ts';
import { loginAs } from './authHelpers.ts';
import { buildCloud, CLOUD_URL } from './support/fakeCloud.ts';
import type { TestCloud } from './support/fakeCloud.ts';
import { FakeWorker } from './support/fakeWorker.ts';
import { ensureSurau } from './support/surauRow.ts';

/** A phone on the cloud route learns from the box's own sync header whether the box can apply a video source change. */


interface Pair {
  box: FastifyInstance;
  boxDir: string;
  boxId: string;
  cloud: TestCloud;
  worker: FakeWorker;
  sleeps: number[];
}

const pairs: Pair[] = [];

afterEach(async () => {
  vi.useRealTimers();
  for (const p of pairs.splice(0)) {
    p.box.syncAgent?.stop();
    await p.box.close().catch(() => undefined);
    await p.cloud.close();
    rmSync(p.boxDir, { recursive: true, force: true });
  }
});

async function makePair(): Promise<Pair> {
  const boxDir = mkdtempSync(join(tmpdir(), 'surau-camwake-'));
  const hook = { fetch: undefined as unknown as typeof fetch };
  const sleeps: number[] = [];
  const worker: { w: FakeWorker | null } = { w: null };
  const box = buildApp(join(boxDir, 'box.db'), {
    dataDir: boxDir,
    sync: {
      fetchImpl: ((i: Parameters<typeof fetch>[0], n?: RequestInit) => hook.fetch(i, n)) as typeof fetch,
      // the cloud boots while the box waits after its wake
      sleep: async (ms) => {
        sleeps.push(ms);
        if (worker.w !== null) worker.w.vm = 'up';
      },
    },
  });
  const boxId = box.surau.boxId;
  const adminHook = { fetch: undefined as unknown as typeof fetch };
  const cloud = buildCloud(boxId, {
    workerAdmin: { url: 'https://worker.test', token: 'test-admin-token', fetchImpl: ((i: Parameters<typeof fetch>[0], n?: RequestInit) => adminHook.fetch(i, n)) as typeof fetch },
    workerOutbox: { auto: false },
  });
  const w = new FakeWorker(cloud.fetch);
  worker.w = w;
  hook.fetch = w.fetch;
  adminHook.fetch = w.fetch;
  const { code } = issueLinkCode({ db: cloud.app.surau.db, now: () => new Date() }, { boxId, name: 'Surau Contoh', target: { surauId: ensureSurau(cloud.app.surau.db) } });
  const exit = await runCloudLink(['--data', boxDir, '--db', join(boxDir, 'box.db'), 'link', CLOUD_URL, code], { out: () => undefined, err: () => undefined }, w.fetch);
  expect(exit).toBe(0);
  w.setSecret(boxId, loadSyncKey(boxDir)!.wakeSecret);
  // the YouTube handover is settled here: an unsettled one asks the cloud to wake (F1), which these tests count on their own
  box.surau.db.prepare("INSERT INTO sync_state (key, value) VALUES ('youtube_handover', '{\"state\":\"done\"}')").run();
  const pair = { box, boxDir, boxId, cloud, worker: w, sleeps };
  pairs.push(pair);
  await cloud.app.workerOutbox!.drain();
  w.adminCalls.length = 0;
  return pair;
}


const view = async (p: Pair) => {
  const live = await loginAs(p.cloud.app, 'live');
  return (await p.cloud.app.inject({ method: 'GET', url: '/api/live/sources', headers: live.headers })).json() as { boxHasSources: boolean; relay: { boxId: string; key: Record<string, string>; seq: number } | null };
};
const featuresOf = (p: Pair): string => String(p.cloud.app.surau.db.prepare('SELECT box_features AS f FROM sites WHERE box_id = ?').get(p.boxId)?.f);

describe('the cloud knows whether the box of this surau serves video sources', () => {
  it('a real box syncs to a real cloud: the phone sees true; the same box reporting the older header is false and a change is refused', async () => {
    const p = await makePair();
    const agent = p.box.syncAgent!;
    await agent.runOnce();
    expect(featuresOf(p).split(',')).toContain('videoSources');
    expect((await view(p)).boxHasSources).toBe(true);
    // the cloud's own health answer never lists it
    const health = await p.cloud.app.inject({ method: 'GET', url: '/api/health' });
    expect(JSON.stringify(health.json())).not.toContain('videoSources');
    // the longer header is within the shape an older cloud accepts: letters, at most 20 names of 30 letters
    expect(featuresOf(p)).toMatch(/^[A-Za-z]{1,30}(?:,[A-Za-z]{1,30}){0,19}$/);

    // an older box sends the shorter header (nothing else changes)
    setBoxMainFeatures(false);
    try {
      await agent.runOnce();
      expect(featuresOf(p).split(',')).not.toContain('videoSources');
      const v = await view(p);
      expect(v.boxHasSources).toBe(false);
      const live = await loginAs(p.cloud.app, 'live');
      const sealed = sealToBox(v.relay!.key, '{}', relayAad(v.relay!.boxId, v.relay!.seq));
      const sent = await p.cloud.app.inject({ method: 'POST', url: '/api/live/sources', headers: live.headers, payload: { boxId: v.relay!.boxId, seq: v.relay!.seq, sealed } });
      expect(sent.statusCode).toBe(409);
      expect(sent.json().code).toBe('box_old');
      expect(Number(p.cloud.app.surau.db.prepare('SELECT COUNT(*) AS n FROM source_relay').get()!.n)).toBe(0);
    } finally {
      setBoxMainFeatures(true);
    }
  }, 60_000);
});
