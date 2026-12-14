import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { expect } from 'vitest';
import { buildApp } from '../../src/app.ts';
import { runCloudLink } from '../../src/cli/cloudLink.ts';
import { issueLinkCode } from '../../src/sync/sites.ts';
import { loadSyncKey } from '../../src/sync/syncKey.ts';
import { ensureSurau } from './surauRow.ts';
import { buildCloud, CLOUD_URL } from './fakeCloud.ts';
import type { TestCloud } from './fakeCloud.ts';
import { FakeWorker } from './fakeWorker.ts';

export interface Pair {
  box: FastifyInstance;
  boxDir: string;
  boxId: string;
  cloud: TestCloud;
  worker: FakeWorker;
  /** Replaces the fetch the box agent uses (to inject a failure); the default is the worker. */
  hook: { fetch: typeof fetch };
}

const pairs: Pair[] = [];

/** A box linked to a fake cloud through a fake Worker, as the sync agent tests build one. */
export async function makePair(o: { assetsCap?: number } = {}): Promise<Pair> {
  const boxDir = mkdtempSync(join(tmpdir(), 'surau-pair-'));
  const hook = { fetch: (undefined as unknown) as typeof fetch };
  const box = buildApp(join(boxDir, 'box.db'), {
    dataDir: boxDir,
    sync: {
      ...(o.assetsCap !== undefined ? { limits: { assets: o.assetsCap } as { push?: number } } : {}),
      fetchImpl: ((i: Parameters<typeof fetch>[0], n?: RequestInit) => hook.fetch(i, n)) as typeof fetch,
      sleep: async () => undefined,
    },
  });
  const boxId = box.surau.boxId;
  const cloud = buildCloud(boxId);
  const worker = new FakeWorker(cloud.fetch);
  hook.fetch = worker.fetch;
  const pair: Pair = { box, boxDir, boxId, cloud, worker, hook };
  pairs.push(pair);
  const { code } = issueLinkCode({ db: cloud.app.surau.db, now: () => new Date() }, { boxId, name: 'Surau Contoh', target: { surauId: ensureSurau(cloud.app.surau.db) } });
  const lines: string[] = [];
  const exit = await runCloudLink(['--data', boxDir, '--db', join(boxDir, 'box.db'), 'link', CLOUD_URL, code], { out: (l) => lines.push(l), err: (l) => lines.push(l) }, worker.fetch);
  expect(exit).toBe(0);
  worker.setSecret(boxId, loadSyncKey(boxDir)!.wakeSecret);
  box.surau.db.prepare("INSERT INTO sync_state (key, value) VALUES ('youtube_handover', '{\"state\":\"done\"}')").run();
  return pair;
}

export async function closePairs(): Promise<void> {
  for (const p of pairs.splice(0)) {
    await p.box.close().catch(() => undefined);
    await p.cloud.close();
    rmSync(p.boxDir, { recursive: true, force: true });
  }
}
