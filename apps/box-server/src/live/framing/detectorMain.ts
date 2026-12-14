import { pathToFileURL } from 'node:url';
import { constants, setPriority } from 'node:os';
import { DetectorServer, parseDetectorArgs } from './detectorLink.ts';
import { MODEL_SHA256 } from './modelCheck.ts';
import { OnnxPersonDetector } from './personDetector.ts';

/**
 * The person detector process. The Box server starts it with its own Node:
 *   node detectorMain.ts --port <loopback port> --model <model file>      (environment: DETECTOR_TOKEN)
 * It listens on 127.0.0.1 only, runs at below-normal priority so it never competes with the Box's control routes, and ends
 * when the Box closes its standard input. One JSON line on standard output when it listens.
 */
async function main(): Promise<void> {
  const cfg = parseDetectorArgs(process.argv.slice(2), process.env);
  try {
    setPriority(0, constants.priority.PRIORITY_BELOW_NORMAL);
  } catch {
    // a lower priority is a courtesy, not a need
  }
  const server = new DetectorServer({ detector: new OnnxPersonDetector({ modelPath: cfg.model, expectedSha256: MODEL_SHA256 }), token: cfg.token });
  const port = await server.listen(cfg.port);
  process.stdout.write(`${JSON.stringify({ ev: 'listening', port })}\n`);
  const stop = (): void => {
    void server.close().finally(() => process.exit(0));
  };
  process.stdin.on('end', stop);
  process.stdin.on('close', stop);
  process.stdin.resume();
  process.on('SIGTERM', stop);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e: unknown) => {
    process.stderr.write(`${e instanceof Error ? e.message : 'detector failed'}\n`);
    process.exit(1);
  });
}
