import { access, cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createWriteStream } from 'node:fs';
import { createHash } from 'node:crypto';

const target = new URL('../public/vision/', import.meta.url);
const model = new URL('hand_landmarker.task', target);
const expectedDigest = 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1';
await mkdir(target, { recursive: true });
await cp(new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url), new URL('wasm/', target), { recursive: true });
try {
  await access(model);
} catch {
  const temporary = new URL('hand_landmarker.partial', target);
  const url = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(240000) });
    if (!response.ok) throw new Error(`Model download returned ${response.status}`);
    await pipeline(Readable.fromWeb(response.body), createWriteStream(temporary));
    const buffer = await readFile(temporary);
    const digest = createHash('sha256').update(buffer).digest('hex');
    if (digest !== expectedDigest) throw new Error('Unexpected MediaPipe model file');
    await rename(temporary, model);
    await writeFile(new URL('SOURCE.txt', target), `${url}\nSHA-256 ${digest}\n`);
  } finally {
    await rm(temporary, { force: true });
  }
}
