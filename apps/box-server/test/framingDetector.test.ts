import { afterEach, describe, expect, it } from 'vitest';
import {
  DetectorError,
  OnnxPersonDetector,
  decodeYolox,
  preprocessBgr,
  startCheck,
  yoloxGrid,
} from '../src/live/framing/personDetector.ts';
import type { OrtLike, PersonDetector } from '../src/live/framing/personDetector.ts';
import {
  DETECT_SIZE,
  LineSplitter,
  encodeMessage,
  frameBytes,
  helloLine,
  parseHello,
  parseMessage,
} from '../src/live/framing/detectorProtocol.ts';
import { DetectorClient, DetectorServer, RestartBudget, parseDetectorArgs } from '../src/live/framing/detectorLink.ts';
import type { PersonBox } from '../src/live/framing/framingTypes.ts';

const FRAME = Buffer.alloc(frameBytes(DETECT_SIZE.w, DETECT_SIZE.h), 90);

describe('detector protocol', () => {
  it('the detect picture is 416 by 234 in 3 bytes a pixel', () => {
    expect(DETECT_SIZE).toEqual({ w: 416, h: 234 });
    expect(frameBytes(416, 234)).toBe(292_032);
  });

  it('encodes one JSON line and reads it back, clamping boxes to the picture', () => {
    const line = encodeMessage({ ev: 'people', seq: 3, ms: 41, people: [{ x: 0.1, y: 0.2, w: 0.1, h: 0.3, score: 0.9 }] });
    expect(line.endsWith('\n')).toBe(true);
    expect(line.indexOf('\n')).toBe(line.length - 1);
    expect(parseMessage(line.trim())).toEqual({ ev: 'people', seq: 3, ms: 41, people: [{ x: 0.1, y: 0.2, w: 0.1, h: 0.3, score: 0.9 }] });
    const wild = parseMessage(JSON.stringify({ ev: 'people', seq: 1, ms: 1, people: [{ x: -0.5, y: 0.9, w: 3, h: 3, score: 2 }] }));
    const b = (wild as { people: { x: number; y: number; w: number; h: number; score: number }[] }).people[0]!;
    expect([b.x, b.y, b.w, b.score]).toEqual([0, 0.9, 1, 1]);
    expect(b.h).toBeCloseTo(0.1, 9);
  });

  it('refuses lines that are not messages', () => {
    for (const bad of ['', 'x', '{', '[]', '{"ev":"nope"}', '{"ev":"people","seq":"a","ms":1,"people":[]}', '{"ev":"people","seq":1,"ms":1,"people":[{"x":"a"}]}', '{"ev":"people","seq":1,"ms":1,"people":5}']) {
      expect(parseMessage(bad)).toBeNull();
    }
    expect(parseMessage(JSON.stringify({ ev: 'people', seq: 1, ms: 1, people: Array.from({ length: 100 }, () => ({ x: 0, y: 0, w: 0.1, h: 0.1, score: 1 })) }))).toBeNull();
  });

  it('knows ready and error lines', () => {
    expect(parseMessage('{"ev":"ready","w":416,"h":234}')).toEqual({ ev: 'ready', w: 416, h: 234 });
    expect(parseMessage('{"ev":"error","code":"detect_failed"}')).toEqual({ ev: 'error', code: 'detect_failed' });
    expect(parseMessage('{"ev":"error","code":"has space and \\n"}')).toBeNull();
  });

  it('splits lines out of chunks and drops a line that is too long', () => {
    const s = new LineSplitter(64);
    expect(s.push(Buffer.from('ab'))).toEqual([]);
    expect(s.push(Buffer.from('c\nde'))).toEqual(['abc']);
    expect(s.push(Buffer.from('f\n\n'))).toEqual(['def', '']);
    expect(s.push(Buffer.from('x'.repeat(100)))).toBeNull();
  });

  it('the hello line carries the token and nothing else', () => {
    expect(helloLine('abcDEF0123456789')).toBe('hello abcDEF0123456789\n');
    expect(parseHello('hello abcDEF0123456789')).toBe('abcDEF0123456789');
    expect(parseHello('hello ')).toBeNull();
    expect(parseHello('hello a b')).toBeNull();
    expect(parseHello('GET / HTTP/1.1')).toBeNull();
    expect(() => helloLine('bad token')).toThrow(RangeError);
  });
});

describe('the detector model output (YOLOX layout, person class)', () => {
  it('has the 3549 positions of a 416 input (strides 8, 16, 32)', () => {
    const g = yoloxGrid(416);
    expect(g.n).toBe(52 * 52 + 26 * 26 + 13 * 13);
    expect(g.n).toBe(3549);
  });

  function tensor(): Float32Array {
    return new Float32Array(3549 * 85);
  }
  function put(t: Float32Array, idx: number, raw: { cx: number; cy: number; w: number; h: number }, obj: number, cls: number, classId = 0): void {
    const o = idx * 85;
    t[o] = raw.cx;
    t[o + 1] = raw.cy;
    t[o + 2] = raw.w;
    t[o + 3] = raw.h;
    t[o + 4] = obj;
    t[o + 5 + classId] = cls;
  }

  it('decodes a person at a stride 8 position into the picture\'s 0 to 1 box', () => {
    const t = tensor();
    // stride 8, column 10, row 20: centre (10.5*8, 20.5*8) = (84, 164); size exp(ln 5)*8 = 40 by exp(ln 10)*8 = 80
    put(t, 20 * 52 + 10, { cx: 0.5, cy: 0.5, w: Math.log(5), h: Math.log(10) }, 0.9, 0.9);
    const people = decodeYolox(t, 416, 234);
    expect(people).toHaveLength(1);
    const p = people[0]!;
    expect(p.x).toBeCloseTo((84 - 20) / 416, 4);
    expect(p.y).toBeCloseTo((164 - 40) / 234, 4);
    expect(p.w).toBeCloseTo(40 / 416, 4);
    expect(p.h).toBeCloseTo(80 / 234, 4);
    expect(p.score).toBeCloseTo(0.81, 4);
  });

  it('ignores other classes and weak scores', () => {
    const t = tensor();
    put(t, 100, { cx: 0.5, cy: 0.5, w: 2, h: 2 }, 0.95, 0.95, 2); // a car
    put(t, 200, { cx: 0.5, cy: 0.5, w: 2, h: 2 }, 0.3, 0.3, 0); // 0.09
    expect(decodeYolox(t, 416, 234)).toEqual([]);
  });

  it('keeps one box of several that sit on the same person (overlap), the strongest', () => {
    const t = tensor();
    put(t, 20 * 52 + 10, { cx: 0.5, cy: 0.5, w: Math.log(5), h: Math.log(10) }, 0.9, 0.9);
    put(t, 20 * 52 + 11, { cx: 0.2, cy: 0.5, w: Math.log(5), h: Math.log(10) }, 0.8, 0.8);
    const people = decodeYolox(t, 416, 234);
    expect(people).toHaveLength(1);
    expect(people[0]!.score).toBeCloseTo(0.81, 3);
  });

  it('keeps two people who are apart, and cuts boxes at the picture edge', () => {
    const t = tensor();
    put(t, 20 * 52 + 10, { cx: 0.5, cy: 0.5, w: Math.log(5), h: Math.log(10) }, 0.9, 0.9);
    put(t, 20 * 52 + 40, { cx: 0.5, cy: 0.5, w: Math.log(5), h: Math.log(10) }, 0.8, 0.9);
    expect(decodeYolox(t, 416, 234)).toHaveLength(2);
    const e = tensor();
    put(e, 30 * 52 + 50, { cx: 0.5, cy: 0.5, w: Math.log(20), h: Math.log(20) }, 0.9, 0.9); // reaches past the right edge
    const p = decodeYolox(e, 416, 234)[0]!;
    expect(p.x + p.w).toBeLessThanOrEqual(1);
    expect(p.y + p.h).toBeLessThanOrEqual(1);
  });

  it('refuses a tensor of the wrong length', () => {
    expect(() => decodeYolox(new Float32Array(10), 416, 234)).toThrow(DetectorError);
  });
});

describe('preprocessBgr', () => {
  it('puts the picture at the top left of a 416 square, 114 around it, planes blue green red, values 0 to 255', () => {
    const w = 416;
    const h = 234;
    const f = Buffer.alloc(w * h * 3);
    f[0] = 10; // pixel (0,0): B, G, R
    f[1] = 20;
    f[2] = 30;
    const t = preprocessBgr(f, w, h);
    expect(t).toHaveLength(3 * 416 * 416);
    expect(t[0]).toBe(10);
    expect(t[416 * 416]).toBe(20);
    expect(t[2 * 416 * 416]).toBe(30);
    expect(t[300 * 416]).toBe(114); // below the picture
  });
  it('refuses a picture larger than the square or of the wrong byte length', () => {
    expect(() => preprocessBgr(Buffer.alloc(10), 416, 234)).toThrow(DetectorError);
    expect(() => preprocessBgr(Buffer.alloc(500 * 500 * 3), 500, 500)).toThrow(DetectorError);
  });
});

describe('OnnxPersonDetector (the runtime behind an interface)', () => {
  function fakeOrt(out: Float32Array, calls: { create: string[]; feeds: { name: string; dims: number[]; len: number }[] }): OrtLike {
    return {
      Tensor: class {
        readonly type: string;
        readonly data: Float32Array;
        readonly dims: number[];
        constructor(type: string, data: Float32Array, dims: number[]) {
          this.type = type;
          this.data = data;
          this.dims = dims;
        }
      } as unknown as OrtLike['Tensor'],
      InferenceSession: {
        async create(path: string) {
          calls.create.push(path);
          return {
            inputNames: ['images'],
            outputNames: ['output'],
            async run(feeds: Record<string, { dims: number[]; data: Float32Array }>) {
              for (const [name, v] of Object.entries(feeds)) calls.feeds.push({ name, dims: v.dims, len: v.data.length });
              return { output: { data: out, dims: [1, 3549, 85] } };
            },
            async release() {},
          };
        },
      },
    };
  }

  it('loads the model once and answers with people', async () => {
    const out = new Float32Array(3549 * 85);
    const o = (20 * 52 + 10) * 85;
    out.set([0.5, 0.5, Math.log(5), Math.log(10), 0.9, 0.9], o);
    const calls = { create: [] as string[], feeds: [] as { name: string; dims: number[]; len: number }[] };
    const d = new OnnxPersonDetector({ modelPath: 'C:/box/model.onnx', loadRuntime: async () => fakeOrt(out, calls), exists: () => true });
    await d.load();
    await d.load();
    expect(calls.create).toEqual(['C:/box/model.onnx']);
    const people = await d.detect(FRAME, 416, 234);
    expect(people).toHaveLength(1);
    expect(calls.feeds).toEqual([{ name: 'images', dims: [1, 3, 416, 416], len: 3 * 416 * 416 }]);
  });

  it('says model_missing when the model file is not there, and never loads the runtime', async () => {
    let loaded = false;
    const d = new OnnxPersonDetector({ modelPath: 'C:/box/none.onnx', loadRuntime: async () => { loaded = true; return fakeOrt(new Float32Array(), { create: [], feeds: [] }); }, exists: () => false });
    await expect(d.load()).rejects.toMatchObject({ code: 'model_missing' });
    expect(loaded).toBe(false);
  });

  it('says runtime_missing when the runtime cannot be loaded', async () => {
    const d = new OnnxPersonDetector({ modelPath: 'm.onnx', loadRuntime: async () => { throw new Error('Cannot find package'); }, exists: () => true });
    await expect(d.load()).rejects.toMatchObject({ code: 'runtime_missing' });
  });

  it('says model_unusable when the model does not load, and detect before load is refused', async () => {
    const ort = fakeOrt(new Float32Array(), { create: [], feeds: [] });
    ort.InferenceSession.create = async () => { throw new Error('bad protobuf'); };
    const d = new OnnxPersonDetector({ modelPath: 'm.onnx', loadRuntime: async () => ort, exists: () => true });
    await expect(d.detect(FRAME, 416, 234)).rejects.toMatchObject({ code: 'not_loaded' });
    await expect(d.load()).rejects.toMatchObject({ code: 'model_unusable' });
  });
});

describe('startCheck: the model loads and answers a test frame within 3 s', () => {
  const fake = (o: { loadMs?: number; detectMs?: number; throwLoad?: DetectorError; throwDetect?: boolean; people?: unknown }): PersonDetector => ({
    async load() {
      if (o.throwLoad) throw o.throwLoad;
      await new Promise((r) => setTimeout(r, o.loadMs ?? 0));
    },
    async detect() {
      if (o.throwDetect) throw new Error('boom');
      await new Promise((r) => setTimeout(r, o.detectMs ?? 0));
      return (o.people ?? []) as PersonBox[];
    },
  });

  it('passes when it answers in time (nobody in the test frame is a good answer)', async () => {
    const r = await startCheck(fake({}), { limitMs: 500 });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.ms).toBeLessThan(500);
  });
  it('fails too_slow past the limit, counting the load too', async () => {
    const r = await startCheck(fake({ loadMs: 120, detectMs: 120 }), { limitMs: 150 });
    expect(r).toMatchObject({ ok: false, reason: 'too_slow' });
  });
  it('fails with the detector\'s own reason when the model or the runtime is missing', async () => {
    expect(await startCheck(fake({ throwLoad: new DetectorError('model_missing') }), { limitMs: 500 })).toMatchObject({ ok: false, reason: 'model_missing' });
    expect(await startCheck(fake({ throwLoad: new DetectorError('runtime_missing') }), { limitMs: 500 })).toMatchObject({ ok: false, reason: 'runtime_missing' });
  });
  it('fails detect_failed when the answer throws, bad_output when it is not a list of boxes', async () => {
    expect(await startCheck(fake({ throwDetect: true }), { limitMs: 500 })).toMatchObject({ ok: false, reason: 'detect_failed' });
    expect(await startCheck(fake({ people: 'x' }), { limitMs: 500 })).toMatchObject({ ok: false, reason: 'bad_output' });
  });
  it('the limit is 3 s unless set', async () => {
    const r = await startCheck(fake({}));
    expect(r.ok).toBe(true);
  });
});

/* ---------------------------------------------------------------- the process side: frames in over loopback, JSON lines out */

describe('DetectorServer and DetectorClient over loopback', () => {
  const open: { close(): Promise<void> | void }[] = [];
  afterEach(async () => {
    for (const o of open.splice(0)) await o.close();
  });
  const TOKEN = 'tok0123456789abcdef';

  async function pair(detector: PersonDetector, token = TOKEN) {
    const server = new DetectorServer({ detector, token, frameW: 416, frameH: 234 });
    open.push(server);
    const port = await server.listen(0);
    const client = new DetectorClient({ port, token });
    open.push(client);
    return { server, client, port };
  }
  const waitFor = async (cond: () => boolean, ms = 3000) => {
    const t0 = Date.now();
    while (!cond()) {
      if (Date.now() - t0 > ms) throw new Error('timeout');
      await new Promise((r) => setTimeout(r, 5));
    }
  };

  it('listens on the loopback address only', async () => {
    const { server } = await pair({ load: async () => {}, detect: async () => [] });
    expect(server.address()).toBe('127.0.0.1');
  });

  it('answers each frame with one people line', async () => {
    const seen: number[] = [];
    const det: PersonDetector = {
      load: async () => {},
      detect: async (f) => {
        seen.push(f[0]!);
        return [{ x: 0.4, y: 0.3, w: 0.1, h: 0.3, score: 0.9 }];
      },
    };
    const { client } = await pair(det);
    const got: unknown[] = [];
    client.onMessage = (m) => got.push(m);
    await client.connect();
    expect(client.ready).toBe(true);
    client.sendFrame(FRAME);
    await waitFor(() => got.some((m) => (m as { ev: string }).ev === 'people'));
    expect(seen).toEqual([90]);
    expect(got.find((m) => (m as { ev: string }).ev === 'people')).toMatchObject({ ev: 'people', seq: 1, people: [{ x: 0.4, y: 0.3, w: 0.1, h: 0.3, score: 0.9 }] });
  });

  it('refuses a client with the wrong token', async () => {
    const { port } = await pair({ load: async () => {}, detect: async () => [] });
    const bad = new DetectorClient({ port, token: 'wrongtoken0123456' });
    open.push(bad);
    await expect(bad.connect()).rejects.toThrow();
  });

  it('while it is busy only the newest frame waits: older ones are dropped, never queued', async () => {
    const order: number[] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const det: PersonDetector = {
      load: async () => {},
      detect: async (f) => {
        order.push(f[0]!);
        if (order.length === 1) await gate;
        return [];
      },
    };
    const { client, server } = await pair(det);
    const peopleSeqs: number[] = [];
    client.onMessage = (m) => {
      if (m.ev === 'people') peopleSeqs.push(m.seq);
    };
    await client.connect();
    for (const v of [1, 2, 3, 4]) {
      client.sendFrame(Buffer.alloc(FRAME.length, v));
      await new Promise((r) => setTimeout(r, 40)); // a sent frame is in the link before the next (sendFrame skips while the last is still queued)
    }
    await waitFor(() => order.length === 1 && server.stats().dropped === 2);
    release();
    await waitFor(() => peopleSeqs.length === 2);
    expect(order).toEqual([1, 4]);
    expect(server.stats().dropped).toBe(2);
  });

  it('a failing detect answers an error line and goes on; three in a row close the link', async () => {
    let n = 0;
    const det: PersonDetector = { load: async () => {}, detect: async () => { n++; throw new Error('boom'); } };
    const { client } = await pair(det);
    const errors: string[] = [];
    let closed = false;
    client.onMessage = (m) => {
      if (m.ev === 'error') errors.push(m.code);
    };
    client.onClose = () => (closed = true);
    await client.connect();
    for (let i = 0; i < 3; i++) {
      client.sendFrame(FRAME);
      await waitFor(() => errors.length === i + 1);
    }
    await waitFor(() => closed);
    expect(errors).toEqual(['detect_failed', 'detect_failed', 'detect_failed']);
    expect(n).toBe(3);
  });

  it('serves one client at a time', async () => {
    const { port, client } = await pair({ load: async () => {}, detect: async () => [] });
    await client.connect();
    const second = new DetectorClient({ port, token: TOKEN });
    open.push(second);
    await expect(second.connect()).rejects.toThrow();
  });

  it('sendFrame refuses a frame of the wrong size', async () => {
    const { client } = await pair({ load: async () => {}, detect: async () => [] });
    await client.connect();
    expect(() => client.sendFrame(Buffer.alloc(10))).toThrow(RangeError);
  });
});

describe('RestartBudget: at most 3 restarts in 10 minutes, then wide for the rest of the live', () => {
  it('allows three and refuses the fourth inside the window', () => {
    const b = new RestartBudget();
    expect(b.take(0)).toBe(true);
    expect(b.take(60_000)).toBe(true);
    expect(b.take(120_000)).toBe(true);
    expect(b.take(180_000)).toBe(false);
    expect(b.exhausted).toBe(true);
  });
  it('an exhausted budget stays exhausted for the rest of the live', () => {
    const b = new RestartBudget();
    for (let i = 0; i < 4; i++) b.take(i);
    expect(b.take(10_000_000)).toBe(false);
  });
  it('restarts that are 10 minutes apart do not add up', () => {
    const b = new RestartBudget();
    for (let i = 0; i < 6; i++) expect(b.take(i * 601_000)).toBe(true);
  });
});

describe('parseDetectorArgs', () => {
  it('reads port, model and token (token from the environment only)', () => {
    const c = parseDetectorArgs(['--port', '5050', '--model', 'C:/box/models/people.onnx'], { DETECTOR_TOKEN: 'tok0123456789abcdef' });
    expect(c).toEqual({ port: 5050, model: 'C:/box/models/people.onnx', token: 'tok0123456789abcdef' });
  });
  it('refuses a missing token, a port out of range and unknown arguments', () => {
    expect(() => parseDetectorArgs(['--port', '5050', '--model', 'm.onnx'], {})).toThrow(RangeError);
    expect(() => parseDetectorArgs(['--port', '70000', '--model', 'm.onnx'], { DETECTOR_TOKEN: 'tok0123456789abcdef' })).toThrow(RangeError);
    expect(() => parseDetectorArgs(['--port', '5050', '--model', 'm.onnx', '--x'], { DETECTOR_TOKEN: 'tok0123456789abcdef' })).toThrow(RangeError);
    expect(() => parseDetectorArgs(['--port', '5050'], { DETECTOR_TOKEN: 'tok0123456789abcdef' })).toThrow(RangeError);
  });
});
