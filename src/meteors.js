import * as THREE from 'three';

const vertexShader = `
  attribute vec4 aPath;
  attribute vec4 aTiming;
  attribute vec3 aTint;
  uniform float uTime;
  uniform float uAspect;
  uniform float uShower;
  varying vec2 vTrail;
  varying vec3 vTint;
  varying float vLight;

  void main() {
    float ambientAge = mod(uTime - aTiming.x, aTiming.y);
    float rainAge = mod(uTime - 6.2 - aTiming.w, 14.0);
    float backgroundAge = min(ambientAge, rainAge);
    float showerAge = uTime - uShower - aTiming.w;
    float age = mix(backgroundAge, showerAge, step(0.0, showerAge) * step(showerAge, aTiming.z));
    float progress = clamp(age / aTiming.z, 0.0, 1.0);
    vec2 heading = normalize(vec2(-1.0, -aPath.z));
    vec2 across = vec2(-heading.y, heading.x);
    vTrail = vec2(uv.x * 1.14, position.y * 2.0);
    float trailLength = aPath.w * (0.63 + 0.37 * progress);
    vec2 shape = heading * ((vTrail.x - 1.0) * trailLength + progress * (trailLength + 0.27));
    shape += across * vTrail.y * aPath.w * 0.058;
    shape.x /= uAspect;
    gl_Position = vec4((aPath.xy + shape) * 2.0 - 1.0, 0.99, 1.0);
    vLight = smoothstep(0.0, 0.18, progress) * (1.0 - smoothstep(0.54, 1.0, progress));
    vTint = aTint;
  }
`;

const fragmentShader = `
  uniform float uBrightness;
  varying vec2 vTrail;
  varying vec3 vTint;
  varying float vLight;

  void main() {
    float trail = clamp(vTrail.x, 0.0, 1.0);
    float width = mix(24.0, 3.0, trail);
    float tail = pow(trail, 1.64) * (1.0 - smoothstep(0.995, 1.025, vTrail.x));
    float core = exp(-abs(vTrail.y) * width * 3.0) * tail;
    float haze = exp(-abs(vTrail.y) * width) * tail;
    vec2 headPoint = vec2((vTrail.x - 1.0) * 17.2, vTrail.y);
    float head = exp(-dot(headPoint, headPoint) * 14.0);
    float glow = exp(-dot(headPoint, headPoint) * 3.5);
    vec3 tint = mix(vTint, vec3(1.0, 0.96, 0.91), head * 0.82 + core * 0.15);
    gl_FragColor = vec4(tint, (core * 0.70 + haze * 0.35 + head * 0.78 + glow * 0.26) * vLight * uBrightness);
    #include <colorspace_fragment>
  }
`;

export function makeMeteors(quality) {
  const count = quality === 'high' ? 23 : quality === 'medium' ? 17 : 10;
  const plane = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry().copy(plane);
  plane.dispose();
  geometry.instanceCount = count;
  const paths = new Float32Array(count * 4);
  const timing = new Float32Array(count * 4);
  const tints = new Float32Array(count * 3);
  const colors = ['#ffdbae', '#ecb8ff', '#afc8ff', '#f5aacd', '#c8e2ff'].map(color => new THREE.Color(color));
  for (let i = 0; i < count; i++) {
    const landmark = i < 3;
    const x = landmark ? [1.10, 0.47, 1.22][i] : 0.28 + (i * 0.618034 % 1) * 1.05;
    const y = landmark ? [0.86, 0.78, 0.62][i] : 0.48 + (i * 0.414214 % 1) * 0.67;
    const length = landmark ? [0.28, 0.18, 0.24][i] : 0.095 + Math.random() ** 1.5 * 0.18;
    paths.set([x, y, 0.38 + Math.random() * 0.33, length], i * 4);
    timing.set([
      landmark ? [0.58, 2.26, 3.52][i] : 1.4 + Math.random() * 14,
      7.7 + Math.random() * 9.4,
      (landmark ? 1.35 : 0.78) + Math.random() * 0.58,
      i * (i < 3 ? 0.22 : 0.105) + Math.random() * 0.31,
    ], i * 4);
    colors[i % colors.length].toArray(tints, i * 3);
  }
  geometry.setAttribute('aPath', new THREE.InstancedBufferAttribute(paths, 4));
  geometry.setAttribute('aTiming', new THREE.InstancedBufferAttribute(timing, 4));
  geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 3));
  const uniforms = { uTime: { value: 0 }, uShower: { value: -100 }, uAspect: { value: 1 }, uBrightness: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return {
    mesh,
    resize(aspect) { uniforms.uAspect.value = aspect; },
    shower(at) { uniforms.uShower.value = at; },
    render(time, mode, still) {
      mesh.visible = !still;
      uniforms.uTime.value = time;
      uniforms.uBrightness.value = mode === 'tree' || mode === 'opening' ? 1.1 : .61;
    },
  };
}
