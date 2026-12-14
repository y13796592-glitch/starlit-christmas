import * as THREE from 'three';
import { gsap } from 'gsap';
import { makeDecor, heartShape, treeRadius, TAU } from './scene-decor.js';
import { makePhotoSpace } from './photo-space.js';
import { makeMeteors } from './meteors.js';

const colors = ['#ee609e', '#f987c6', '#ba68ef', '#ffb1c8', '#f797ad', '#ffca86', '#ffe4da', '#ffda9a', '#add6ff', '#ded0ff'].map(hex => new THREE.Color(hex));
const stars = ['#9681cd', '#7b65bc', '#e6b5fa', '#f4cbdb', '#ceabff', '#f7c4a9'].map(hex => new THREE.Color(hex));
const clamp = n => Math.min(1, Math.max(0, n));

const vertex = `
attribute vec3 aFrom;
attribute vec3 aTint;
attribute float aSize;
attribute float aSeed;
attribute float aWait;
attribute float aLife;
uniform float uTime;
uniform float uProgress;
uniform float uDensity;
uniform float uOpacity;
uniform float uTravel;
uniform float uStars;
uniform float uGarland;
varying vec3 vTint;
varying float vAlpha;
varying float vFocus;
varying float vGlint;
void main() {
  float progress = smoothstep(aWait, 1.0, uProgress);
  vec3 point = mix(aFrom, position, progress);
  float sweep = sin(progress * 3.14159) * uTravel;
  point.x += sin(aSeed * 31.0 + progress * 7.2) * sweep;
  point.y += sin(aSeed * 13.0) * sweep * 0.39;
  point.z += cos(aSeed * 24.0 + progress * 6.0) * sweep;
  point.y += sin(aSeed * 32.0 + uTime * 0.3) * 0.052 * uStars;
  vec4 view = modelViewMatrix * vec4(point, 1.0);
  gl_Position = projectionMatrix * view;
  float twinkle = 0.72 + 0.28 * sin(aSeed * 57.0 + uTime * (1.05 + aSeed * 1.25));
  float focus = smoothstep(2.1, 9.4, abs(view.z + 11.0));
  gl_PointSize = aSize > 0.0 ? clamp(aSize * uDensity * (11.0 / max(2.8, -view.z)) * (1.0 + focus * .34), 1.0, 74.0) : 0.0;
  float wave = smoothstep(.67, 1.0, sin(position.y * 2.38 - uTime * 1.92 + position.z * .45));
  vAlpha = uOpacity * twinkle * aLife * (1.0 - focus * .35) * step(.01, aSize) * (1.0 + wave * uGarland);
  vTint = aTint;
  vFocus = focus;
  vGlint = step(.968, aSeed);
}
`;
const fragment = `
varying vec3 vTint;
varying float vAlpha;
varying float vFocus;
varying float vGlint;
void main() {
  vec2 p = gl_PointCoord - .5;
  float r = dot(p, p);
  float cutoff = 1.0 - smoothstep(.11, .25, r);
  float core = exp(-r * mix(105.0, 49.0, vFocus));
  float halo = exp(-r * 19.0) * .50 + exp(-r * 6.0) * .095;
  vec2 tail = abs(p);
  float rays = (exp(-tail.x * 129.0 - tail.y * 7.9) + exp(-tail.y * 129.0 - tail.x * 7.9)) * vGlint * .65;
  gl_FragColor = vec4(mix(vTint, vec3(1.0, .85, .75), core * .29), (core * .69 + halo + rays) * cutoff * vAlpha);
  #include <colorspace_fragment>
}
`;

function makeCloud(count) {
  const geometry = new THREE.BufferGeometry();
  const arrays = {};
  for (const [name, width] of [['position', 3], ['aFrom', 3], ['aTint', 3], ['aSize', 1], ['aSeed', 1], ['aWait', 1], ['aLife', 1]]) {
    const values = new Float32Array(count * width);
    geometry.setAttribute(name, new THREE.BufferAttribute(values, width));
    arrays[name] = values;
  }
  arrays.aLife.fill(1);
  for (let i = 0; i < count; i++) arrays.aSeed[i] = Math.random();
  const uniforms = {};
  for (const [name, value] of Object.entries({ uTime: 0, uProgress: 1, uDensity: 1, uOpacity: 1, uTravel: 0, uStars: 0, uGarland: 0 })) uniforms[name] = { value };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader: vertex, fragmentShader: fragment, depthWrite: false,
    transparent: true, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return { points, geometry, uniforms, ...arrays };
}

function targetPositions(cloud, kind) {
  const target = new Float32Array(cloud.position.length);
  for (let i = 0; i < cloud.aSeed.length; i++) {
    const low = Math.random();
    const turn = Math.random() * TAU;
    const drift = Math.random();
    let x, y, z;
    if (kind === 'tree') {
      const t = Math.random() ** 1.45 * .99;
      const bough = 1 - (t * 9.5) % 1;
      const surface = treeRadius(t) * (.81 + .19 * bough ** 2.7);
      const radius = surface * (.14 + .86 * Math.random() ** .36)
        * (.91 + .10 * Math.cos(turn * (5 + Math.floor(t * 5)) + t * 18));
      x = Math.cos(turn) * radius;
      y = -2.91 + t * 5.65 + (drift - .5) * .18;
      z = Math.sin(turn) * radius;
    } else if (kind === 'galaxy') {
      const r = 1.3 + low ** .69 * 6.2;
      const arm = (i % 3) * TAU / 3 + r * .76 + (drift - .5) * 1.6;
      x = Math.cos(arm) * r;
      y = Math.sin(arm) * r * .36 + (Math.random() - .5) * .94;
      z = Math.sin(arm + .7) * r * .69 - 1.4;
    } else if (kind === 'heart') {
      const [shapeX, shapeY] = heartShape(turn);
      const edge = .16 + .84 * low ** .42;
      x = shapeX * .107 * edge;
      y = (shapeY + 1.9) * .126 * edge + .26;
      z = (drift - .5) * (1.68 - low * 1.2);
    } else {
      const radius = .49 * low;
      x = Math.cos(turn) * radius;
      y = -1.39 + drift * .29;
      z = Math.sin(turn) * radius;
    }
    target.set([x, y, z], i * 3);
  }
  return target;
}

function stageFallback(stage, photos, motion) {
  stage.classList.add('fallback');
  const view = new ResizeObserver(render);
  view.observe(stage);
  let rotation = 0;
  function render() { photos.render(stage.clientWidth, stage.clientHeight, rotation, 1, true); }
  return {
    mode(kind) { photos.setMode(kind); render(); },
    rotate(amount) { rotation += amount; render(); },
    focusPhoto: photos.focus,
    pause() {},
    resume() {},
    burst() {
      if (motion.matches) return;
      stage.classList.remove('firework-play');
      void stage.offsetWidth;
      stage.classList.add('firework-play');
    },
  };
}

export function createScene(stage, layer, options, onSelect) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 700px)').matches;
  const weak = navigator.deviceMemory && navigator.deviceMemory <= 4;
  const quality = options.quality === 'low' || weak ? 'low' : narrow ? 'medium' : 'high';
  const canvas = stage.querySelector('canvas');
  const photos = makePhotoSpace(layer, options.treeIds, onSelect);
  let renderer;
  let decor;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'default' });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setClearColor(0x000000, 0);
    decor = makeDecor(renderer, quality);
  } catch {
    renderer?.dispose();
    return stageFallback(stage, photos, motion);
  }
  const world = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 65);
  const sculpture = new THREE.Group();
  world.add(sculpture, decor.root);
  const ambient = new THREE.HemisphereLight('#ffd8ec', '#4a194b', 1.18);
  const key = new THREE.DirectionalLight('#ffe1a8', 1.87);
  const rim = new THREE.DirectionalLight('#e774dc', 1.73);
  key.position.set(-4, 5, 6);
  rim.position.set(5, 2, -4);
  world.add(ambient, key, rim);

  const budget = quality === 'low' ? 6200 : quality === 'medium' ? 11800 : 15400;
  const count = Math.max(3500, Math.min(budget, Number(options.particles) || budget));
  const materialCloud = makeCloud(count);
  const targets = Object.fromEntries(['opening', 'tree', 'galaxy', 'heart'].map(kind => [kind, targetPositions(materialCloud, kind)]));
  for (let i = 0; i < count; i++) {
    const seed = materialCloud.aSeed[i];
    const y = targets.tree[i * 3 + 1];
    const hue = seed > .955 ? 7 + i % 3 : seed > .80 ? 5 + i % 3 : (i + Math.floor(y * 3 + 9)) % 5;
    materialCloud.aSize[i] = seed > .968 ? 11.5 + seed * 4.3 : 1.7 + seed ** 1.5 * 4.6;
    materialCloud.aWait[i] = .034 + clamp((y + 3) / 6) * .22 + seed * .23;
    colors[hue].toArray(materialCloud.aTint, i * 3);
  }
  materialCloud.position.set(targets.opening);
  materialCloud.points.visible = false;
  sculpture.add(materialCloud.points);

  const sky = makeCloud(quality === 'high' ? 890 : 495);
  for (let i = 0; i < sky.aSize.length; i++) {
    const random = sky.aSeed[i];
    sky.position.set([(Math.random() - .5) * 32, (Math.random() - .5) * 23, -20 + Math.random() ** .73 * 21], i * 3);
    stars[i % stars.length].toArray(sky.aTint, i * 3);
    sky.aSize[i] = random > .976 ? 12 + random * 4 : 1.05 + random ** 3 * 4.5;
    sky.aLife[i] = .19 + Math.random() * .62;
  }
  sky.uniforms.uStars.value = 1;
  sky.uniforms.uOpacity.value = .84;
  world.add(sky.points);
  const meteors = makeMeteors(quality);
  world.add(meteors.mesh);

  const bulbs = makeCloud(400 + decor.glints.length);
  for (let i = 0; i < bulbs.aSize.length; i++) {
    if (i < 315) {
      const t = i / 315;
      const phase = t * TAU * 4.45 + .75;
      const radius = treeRadius(t) * 1.066 + .04 * Math.sin(phase * 2);
      bulbs.position.set([Math.cos(phase) * radius, -2.98 + t * 5.66, Math.sin(phase) * radius], i * 3);
    } else if (i < 400) {
      const angle = (i - 315) / 85 * TAU;
      const [x, y] = heartShape(angle);
      bulbs.position.set([x * .024, 3.12 + (y + 2) * .025, .08 + Math.random() * .12], i * 3);
    } else bulbs.position.set(decor.glints[i - 400], i * 3);
    colors[i < 315 ? (i % 11 === 0 ? 8 : i % 4 ? 5 : 7) : i < 400 ? 3 : 6].toArray(bulbs.aTint, i * 3);
    bulbs.aSize[i] = i < 315 ? (i % 13 === 0 ? 13 : 2.45) : i < 400 ? 9 : 10.6;
  }
  bulbs.uniforms.uGarland.value = .78;
  bulbs.points.visible = false;
  decor.fir.add(bulbs.points);
  const sparks = makeCloud(1000);
  sparks.points.visible = false;
  sparks.points.material.depthTest = false;
  sparks.uniforms.uOpacity.value = 1.5;
  sparks.position.fill(100);
  world.add(sparks.points);
  const trails = new THREE.BufferGeometry();
  const trailPositions = new THREE.BufferAttribute(new Float32Array(sparks.aSize.length / 4 * 6), 3);
  const trailColors = new THREE.BufferAttribute(new Float32Array(trailPositions.array.length), 3);
  trails.setAttribute('position', trailPositions);
  trails.setAttribute('color', trailColors);
  const fireworkTrails = new THREE.LineSegments(trails, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: .83, blending: THREE.AdditiveBlending,
    depthWrite: false, depthTest: false,
  }));
  fireworkTrails.visible = false;
  fireworkTrails.frustumCulled = false;
  world.add(fireworkTrails);
  const sparkState = [];
  const backgroundDensity = quality === 'high' ? 1.66 : quality === 'medium' ? 1.3 : 1.09;
  let pixelLimit = backgroundDensity;
  let width, height, frame, lastFrame = 0, clock = 0, paused = false, lost = false;
  let rotation = .10, motionSpeed = 0, slow = 0, resizedForGpu = false;
  let mode = 'opening', lastTarget = 'opening', progress = { value: 1 }, tween;

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (!width || !height || lost) return;
    const ratio = Math.min(devicePixelRatio || 1, pixelLimit);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    meteors.resize(camera.aspect);
    const halfVertical = .364;
    const fitWidth = 2.00 / (camera.aspect * halfVertical * .91) + .17;
    camera.position.set(0, .02, Math.max(11.65, fitWidth));
    camera.lookAt(0, .02, 0);
    camera.updateProjectionMatrix();
    const density = ratio * Math.min(1.23, height / 690);
    for (const item of [sky, materialCloud, bulbs, sparks]) item.uniforms.uDensity.value = density;
    if (motion.matches) photos.render(width, height, rotation, 1, true);
    resumeFrame();
  }

  function updateSparks() {
    let alive = false;
    let blooming = false;
    let vertices = 0;
    for (let i = 0; i < sparkState.length; i++) {
      const item = sparkState[i];
      const age = clock - item.start;
      const burstAge = age - item.launch;
      if (age < 0 || burstAge >= item.life) {
        sparks.aSize[i] = 0;
        alive ||= age < 0;
        continue;
      }
      if (burstAge < 0) {
        const tail = (i % 24) * .0032;
        const f = clamp((age - tail) / item.launch);
        sparks.position.set([item.x * (.72 + f * .28), -3.2 + (item.y + 3.2) * f ** .73, item.z], i * 3);
        sparks.aSize[i] = i % 5 ? 0 : (1 - tail * 7) * 4.5;
        sparks.aLife[i] = .84;
      } else {
        blooming ||= mode === 'heart' && burstAge > .40 && burstAge < 1.07;
        const ageWithTrail = Math.max(0, burstAge - item.tail * .053);
        const travel = (1 - Math.exp(-ageWithTrail * 1.45)) / 1.45;
        sparks.position.set([
          item.x + item.dx * travel,
          item.y + item.dy * travel - ageWithTrail ** 2 * .77,
          item.z + item.dz * travel,
        ], i * 3);
        sparks.aSize[i] = Math.max(0, item.size * (1 - burstAge / item.life));
        sparks.aLife[i] = (1 - burstAge / item.life) ** 1.15;
        if (i % 4 === 0 && mode === 'heart' && burstAge > .08) {
          const end = Math.max(0, ageWithTrail - .17);
          const tailDistance = (1 - Math.exp(-end * 1.45)) / 1.45;
          trailPositions.setXYZ(vertices, sparks.position[i * 3], sparks.position[i * 3 + 1], sparks.position[i * 3 + 2]);
          trailPositions.setXYZ(vertices + 1, item.x + item.dx * tailDistance, item.y + item.dy * tailDistance - end ** 2 * .77, item.z + item.dz * tailDistance);
          const brightness = Math.min(1, sparks.aLife[i] * 2.3);
          const [r, g, b] = sparks.aTint.subarray(i * 3, i * 3 + 3);
          trailColors.setXYZ(vertices, r * brightness, g * brightness, b * brightness);
          trailColors.setXYZ(vertices + 1, r * brightness * .07, g * brightness * .07, b * brightness * .07);
          vertices += 2;
        }
      }
      alive = true;
    }
    stage.toggleAttribute('data-fireworks-bloom', blooming);
    sparks.points.visible = alive;
    fireworkTrails.visible = vertices > 0;
    trails.setDrawRange(0, vertices);
    if (vertices > 0) trailPositions.needsUpdate = trailColors.needsUpdate = true;
    if (!alive) { sparkState.length = 0; return; }
    for (const attribute of ['position', 'aSize', 'aLife']) sparks.geometry.attributes[attribute].needsUpdate = true;
  }

  function burst(kind, delay = 0) {
    if (motion.matches) return;
    const gift = kind === 'gift';
    meteors.shower(clock + delay + (gift ? .62 : .12));
    const touches = gift
      ? [[0, -1.37, .45, 0], [.24, -.85, 0, .19], [-.27, -.77, -.3, .34], [0, -.23, 0, .46]]
      : [[-1.22, 2.12, -1.6, .04], [1.36, 2.32, -2, .14], [-1.64, .52, -1.6, .45], [1.55, .45, -1.25, .59], [.19, 2.85, -2.4, .68]];
    sparkState.length = 0;
    const n = sparks.aSize.length / touches.length;
    for (let i = 0; i < sparks.aSize.length; i++) {
      const batch = Math.floor(i / n);
      const [x, y, z, start] = touches[batch];
      const tail = i % 4;
      const turn = Math.floor(i / 4) * 2.399963;
      const speed = (gift ? .98 : 1.32) + Math.random() * (gift ? 3.9 : 2.9);
      const entry = {
        x, y, z, tail, launch: gift ? 0 : .47 + batch * .048,
        start: clock + delay + start,
        dx: Math.cos(turn) * speed * (gift ? .65 : 1),
        dy: Math.sin(turn) * speed * (gift ? .66 : .91) + (gift ? 3.52 : 0),
        dz: (Math.random() - .5) * (gift ? 4.3 : 2.45),
        size: (tail === 0 ? 7.7 : 3.9) + Math.random() * (gift ? 6 : 4),
        life: 1.17 + Math.random() * .72,
      };
      sparkState.push(entry);
      colors[(batch + i % 3) % 2 ? 5 + batch % 3 : i % 5].toArray(sparks.aTint, i * 3);
    }
    sparks.geometry.attributes.aTint.needsUpdate = true;
    resumeFrame();
  }

  function render(timestamp) {
    frame = null;
    if (lost || paused || document.hidden) return;
    const realTime = lastFrame ? timestamp - lastFrame : 16.7;
    lastFrame = timestamp;
    const delta = Math.min(.26, realTime / 1000);
    const still = motion.matches;
    clock += still ? 0 : delta;
    if (!still) rotation += delta * (mode === 'tree' ? .082 : .055);
    motionSpeed += (rotation - motionSpeed) * (still ? 1 : .16);
    const phase = progress.value;
    const facing = mode === 'heart' ? Math.sin(motionSpeed * .9) * .22 : motionSpeed;
    sculpture.rotation.y = facing;
    decor.fir.rotation.y = motionSpeed;
    const pulse = mode === 'heart' && !still ? 1 + Math.sin(clock * 2.55) * .022 : 1;
    sculpture.scale.set(pulse, mode === 'tree' ? .92 : pulse, pulse);
    decor.root.scale.y = .92;
    decor.topper.rotation.y = still ? 0 : Math.sin(clock * 1.12) * .19;
    const tree = mode === 'tree';
    const leaving = lastTarget === 'tree' && mode !== 'tree' && mode !== 'opening' ? 1 - Math.min(1, phase * 2.75) : 0;
    decor.root.visible = tree || leaving > 0;
    decor.reveal(tree ? phase : leaving, clock, still);
    meteors.render(clock, mode, still);
    bulbs.points.visible = decor.root.visible;
    bulbs.uniforms.uOpacity.value = tree ? clamp((phase - .40) * 2.3) * 1.13 : leaving * .58;
    materialCloud.uniforms.uGarland.value = tree ? .32 : 0;
    materialCloud.uniforms.uProgress.value = phase;
    for (const item of [sky, materialCloud, bulbs, sparks]) item.uniforms.uTime.value = clock;
    if (sparkState.length) updateSparks();
    photos.render(width, height, motionSpeed, phase, still);
    renderer.render(world, camera);
    if (quality !== 'low' && !resizedForGpu && !still && mode === 'tree' && phase === 1) {
      slow = realTime > 30 ? slow + 1 : Math.max(0, slow - 1);
      if (slow >= 32) { resizedForGpu = true; pixelLimit = Math.min(pixelLimit, 1.14); resize(); }
    }
    if (!still || tween?.isActive()) resumeFrame();
  }

  function resumeFrame() {
    if (frame === null && !paused && !lost && !document.hidden) frame = requestAnimationFrame(render);
  }

  frame = null;
  new ResizeObserver(resize).observe(stage);
  document.addEventListener('visibilitychange', () => { lastFrame = 0; resumeFrame(); });
  motion.addEventListener?.('change', resumeFrame);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    stage.classList.add('fallback');
    photos.render(width, height, rotation, 1, true);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    stage.classList.remove('fallback');
    resize();
  });
  resize();

  return {
    mode(kind) {
      if (kind === mode) return;
      lastTarget = mode;
      mode = kind;
      if (kind === 'tree' && lastTarget === 'opening') meteors.shower(clock + 1.22);
      photos.setMode(kind);
      tween?.kill();
      const previous = progress.value;
      for (let i = 0; i < count; i++) {
        const local = clamp((previous - materialCloud.aWait[i]) / (1 - materialCloud.aWait[i]));
        const mix = local ** 2 * (3 - 2 * local);
        const start = i * 3;
        for (let axis = start; axis < start + 3; axis++) {
          materialCloud.aFrom[axis] += (materialCloud.position[axis] - materialCloud.aFrom[axis]) * mix;
        }
      }
      materialCloud.position.set(targets[kind]);
      materialCloud.geometry.attributes.aFrom.needsUpdate = true;
      materialCloud.geometry.attributes.position.needsUpdate = true;
      materialCloud.uniforms.uTravel.value = kind === 'tree' ? 1.16 : kind === 'heart' ? .75 : 1.48;
      materialCloud.uniforms.uOpacity.value = kind === 'galaxy' ? .46 : 1.09;
      materialCloud.points.visible = kind !== 'opening';
      if (!['tree', 'heart'].includes(kind)) {
        sparkState.length = 0;
        sparks.points.visible = false;
        fireworkTrails.visible = false;
        stage.removeAttribute('data-fireworks-bloom');
      }
      progress = { value: motion.matches || lost ? 1 : 0 };
      if (progress.value === 0) tween = gsap.to(progress, {
        value: 1, duration: kind === 'tree' ? 2.05 : kind === 'heart' ? 2.25 : 1.68,
        ease: 'sine.inOut', onUpdate: resumeFrame,
      });
      if (lost || motion.matches) photos.render(width, height, rotation, 1, true);
      resumeFrame();
    },
    rotate(amount) { rotation += amount; if (lost) photos.render(width, height, rotation, 1, true); else resumeFrame(); },
    focusPhoto: photos.focus,
    pause() { paused = true; },
    resume() { paused = false; lastFrame = 0; resumeFrame(); },
    burst,
  };
}
