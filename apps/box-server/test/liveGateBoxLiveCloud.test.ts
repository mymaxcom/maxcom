import { afterEach, describe, expect, it } from 'vitest';
import { loginAs } from './authHelpers.ts';
import { buildCloud } from './support/fakeCloud.ts';

/** Gate fix S6: the cloud keeps no next-live choice and serves no status field read from the Box's own (local) settings. */

const closers: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const c of closers.splice(0)) await c();
});

describe('the next live on the cloud (gate fix S6)', () => {
  it('GET /api/live/next answers as the change of it does there (409 at_surau_only)', async () => {
    const cloud = buildCloud('boxid0001');
    closers.push(cloud.close);
    const admin = await loginAs(cloud.app, 'admin');
    const get = await cloud.app.inject({ method: 'GET', url: '/api/live/next', headers: admin.headers });
    const put = await cloud.app.inject({ method: 'PUT', url: '/api/live/next', headers: admin.headers, payload: { tv: false } });
    expect(put.statusCode).toBe(409);
    expect(get.statusCode).toBe(409);
    expect(get.json()).toEqual(put.json());
  });

  it('the cloud status carries no next live, phase, parts or headline', async () => {
    const cloud = buildCloud('boxid0001');
    closers.push(cloud.close);
    const admin = await loginAs(cloud.app, 'admin');
    const st = await cloud.app.inject({ method: 'GET', url: '/api/live/status', headers: admin.headers });
    expect(st.statusCode).toBe(200);
    for (const k of ['nextLive', 'phase', 'parts', 'headline']) expect(st.json()).not.toHaveProperty(k);
  });
});
