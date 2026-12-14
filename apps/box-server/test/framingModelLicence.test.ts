import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..', '..');
const read = (...p: string[]): string => readFileSync(join(root, ...p), 'utf8');

describe('the model of the preacher framing ships with the full Apache License 2.0 text', () => {
  const licence = read('apps', 'box-server', 'models', 'LICENSE-yolox_nano.txt');
  it('the licence file beside the model names the model, its owner and its source, and holds the whole licence', () => {
    expect(licence).toContain('yolox_nano.onnx');
    expect(licence).toContain('Megvii');
    expect(licence).toContain('Apache License');
    expect(licence).toContain('Version 2.0, January 2004');
    for (const part of ['TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION', '1. Definitions.', '9. Accepting Warranty or Additional Liability.', 'END OF TERMS AND CONDITIONS', 'limitations under the License.']) {
      expect(licence, part).toContain(part);
    }
  });
  it('THIRD-PARTY-NOTICES.md carries the same full text, not only a link', () => {
    const notices = read('THIRD-PARTY-NOTICES.md');
    expect(notices).toContain('Apache License (YOLOX-Nano model)');
    const body = licence.slice(licence.indexOf('TERMS AND CONDITIONS FOR USE'), licence.indexOf('END OF TERMS AND CONDITIONS'));
    expect(body.length).toBeGreaterThan(8000);
    expect(notices).toContain(body);
  });
  it('the release script copies the licence file with the model and lists it', () => {
    const script = read('scripts', 'build-release.ps1');
    expect(script.match(/LICENSE-yolox_nano\.txt/g)?.length).toBeGreaterThanOrEqual(2);
    // and the setup build refuses an archive that has the framing code but not the licence
    expect(read('scripts', 'setup', 'build-setup.ps1')).toContain('models/LICENSE-yolox_nano.txt');
  });
});
