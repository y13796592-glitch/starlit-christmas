const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const palm = points => Math.max(.001, distance(points[0], points[9]), distance(points[5], points[17]));

export function classify(hands) {
  if (hands.length >= 2) {
    const [a, b] = hands;
    const scale = (palm(a) + palm(b)) / 2;
    const tipsMeet = distance(a[8], b[8]) / scale < .48 && distance(a[4], b[4]) / scale < .48;
    const thumbsBelow = (a[4].y + b[4].y - a[8].y - b[8].y) / (2 * scale) > .28;
    const handsApart = distance(a[5], b[5]) / scale > .7 && distance(a[0], b[0]) / scale > 1.02;
    if (tipsMeet && thumbsBelow && handsApart) return 'heart';
  }
  if (!hands.length) return '';
  const p = hands[0];
  const scale = palm(p);
  const extended = [8, 12, 16, 20].map(tip => distance(p[tip], p[0]) > distance(p[tip - 2], p[0]) + .2 * scale);
  if (!extended.some(Boolean)) return 'fist';
  if (distance(p[4], p[8]) / scale < .27) return 'pinch';
  if (extended.every(Boolean)) return 'open';
  return 'move';
}

export function createGate(frames = 5, cooldown = 900) {
  let candidate = '', count = 0, held = '', last = -Infinity;
  return (gesture, time) => {
    count = gesture === candidate ? count + 1 : 1;
    candidate = gesture;
    if (count < frames || gesture === held) return '';
    if (!gesture || gesture === 'move') { held = ''; return ''; }
    if (time - last < cooldown) return '';
    last = time;
    held = gesture;
    return gesture;
  };
}

export function cameraControl(video, callbacks) {
  let detector, stream, frame, attempt = 0, pending = false, running = false;
  function stop() {
    ++attempt;
    pending = running = false;
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined;
    video.srcObject = null;
    detector?.close();
    detector = undefined;
    callbacks.state('off');
  }
  async function start() {
    if (pending || running) { stop(); return; }
    if (!isSecureContext || !navigator.mediaDevices?.getUserMedia) { callbacks.state('unavailable'); return; }
    const token = ++attempt;
    pending = true;
    callbacks.state('loading');
    try {
      const opened = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 24, max: 30 } },
      });
      if (token !== attempt) { opened.getTracks().forEach(track => track.stop()); return; }
      stream = opened;
      stream.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
        if (token === attempt) { stop(); callbacks.state('unavailable'); }
      }));
      video.srcObject = stream;
      await video.play();
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const vision = new URL(import.meta.env.BASE_URL + 'vision/', document.baseURI);
      const files = await FilesetResolver.forVisionTasks(new URL('wasm', vision).href);
      const model = await HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: new URL('hand_landmarker.task', vision).href, delegate: 'CPU' },
        runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: .62,
        minHandPresenceConfidence: .63, minTrackingConfidence: .64,
      });
      if (token !== attempt) { model.close(); return; }
      detector = model;
      pending = false;
      running = true;
      callbacks.state('on');
      const gate = createGate();
      const smoothed = new Map();
      let last = 0, videoTime = -1, previousX, slowFrames = 0;
      const scan = now => {
        if (!running || token !== attempt || document.hidden) return;
        if (now - last >= 95 && videoTime !== video.currentTime && video.readyState >= 2) {
          last = now;
          videoTime = video.currentTime;
          const start = performance.now();
          let result;
          try { result = detector.detectForVideo(video, now); }
          catch { stop(); callbacks.state('unavailable'); return; }
          slowFrames = performance.now() - start > 105 ? slowFrames + 1 : 0;
          if (slowFrames > 12) { stop(); callbacks.state('unavailable'); return; }
          const live = new Set();
          const hands = result.landmarks.flatMap((points, index) => {
            const category = result.handedness[index]?.[0];
            if (!category || category.score < .67) return [];
            const key = category.categoryName + (live.has(category.categoryName) ? index : '');
            live.add(key);
            const before = smoothed.get(key);
            const aspect = video.videoWidth / video.videoHeight;
            const next = points.map((landmark, pointIndex) => {
              const point = { x: (1 - landmark.x) * aspect, y: landmark.y };
              if (before) {
                point.x = before[pointIndex].x * .44 + point.x * .56;
                point.y = before[pointIndex].y * .44 + point.y * .56;
              }
              return point;
            });
            smoothed.set(key, next);
            return [next];
          });
          for (const key of smoothed.keys()) if (!live.has(key)) smoothed.delete(key);
          const gesture = classify(hands);
          const x = hands.length === 1 && ['open', 'move'].includes(gesture) ? hands[0][9].x : undefined;
          if (x !== undefined && previousX !== undefined && Math.abs(x - previousX) > .007) callbacks.rotate((x - previousX) * 4.5);
          previousX = x;
          const committed = gate(gesture, now);
          if (committed) callbacks.gesture(committed);
        }
        frame = requestAnimationFrame(scan);
      };
      frame = requestAnimationFrame(scan);
    } catch {
      if (token === attempt) { stop(); callbacks.state('unavailable'); }
    }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && (running || pending)) stop(); });
  window.addEventListener('pagehide', stop);
  return { start, stop };
}
