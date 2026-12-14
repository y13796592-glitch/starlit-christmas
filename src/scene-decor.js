import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const TAU = Math.PI * 2;
export const heartShape = angle => [
  16 * Math.sin(angle) ** 3,
  13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle),
];

export function treeRadius(t) {
  return 1.94 * (1 - t) ** .84 + .045;
}

function strand(t) {
  const angle = t * TAU * 4.45 + .75;
  const radius = treeRadius(t) * 1.066 + .04 * Math.sin(angle * 2);
  return new THREE.Vector3(Math.cos(angle) * radius, -2.91 + t * 5.66, Math.sin(angle) * radius);
}

export function makeDecor(renderer, quality) {
  const root = new THREE.Group();
  const fir = new THREE.Group();
  const topper = new THREE.Group();
  root.add(fir, topper);
  const environment = new RoomEnvironment();
  const probe = new THREE.PMREMGenerator(renderer);
  const reflection = probe.fromScene(environment, .075);
  environment.dispose();
  probe.dispose();

  const ribbons = new THREE.Group();
  const samples = 342;
  const positions = [];
  const colors = [];
  const indices = [];
  const edges = [[], []];
  const shades = ['#dda36c', '#a62f5d', '#df79a2', '#f2cb99'].map(value => new THREE.Color(value));
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const point = strand(t);
    const radial = new THREE.Vector3(point.x, 0, point.z).normalize();
    for (let j = 0; j < 4; j++) {
      const across = j / 3 - .5;
      const width = .132 + .043 * Math.sin(t * Math.PI);
      const vertex = point.clone().addScaledVector(radial, Math.sin((j / 3) * Math.PI) * .038 + across * .034);
      vertex.y += across * width;
      positions.push(...vertex.toArray());
      colors.push(...shades[j].toArray());
      if (j === 0 || j === 3) edges[j === 0 ? 0 : 1].push(vertex);
      if (i < samples && j < 3) {
        const top = i * 4 + j;
        indices.push(top, top + 4, top + 1, top + 1, top + 4, top + 5);
      }
    }
  }
  const ribbonGeometry = new THREE.BufferGeometry();
  ribbonGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  ribbonGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  ribbonGeometry.setIndex(indices);
  ribbonGeometry.computeVertexNormals();
  const satin = new THREE.MeshPhysicalMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: .33, metalness: .49,
    clearcoat: .55, envMap: reflection.texture, envMapIntensity: .75, emissive: '#541129', emissiveIntensity: .37,
  });
  ribbons.add(new THREE.Mesh(ribbonGeometry, satin));
  for (const [index, points] of edges.entries()) {
    const edgeGeometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), samples, index ? .009 : .013, 3, false);
    ribbons.add(new THREE.Mesh(edgeGeometry, new THREE.MeshBasicMaterial({ color: index ? '#ffe5a8' : '#f19c98' })));
  }
  const frostPoints = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const angle = t * TAU * 4.45 + Math.PI + .58 + .15 * Math.sin(t * 22);
    const radius = treeRadius(t) * 1.027 + .045;
    frostPoints.push(new THREE.Vector3(Math.cos(angle) * radius, -2.86 + t * 5.6, Math.sin(angle) * radius));
  }
  const frost = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying float vThread;
      void main() {
        vThread = uv.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying float vThread;
      void main() {
        float wave = smoothstep(.28, .98, cos(vThread * 27.0 - uTime * 1.8));
        vec3 frost = mix(vec3(.32, .49, .87), vec3(.94, .59, .91), wave);
        gl_FragColor = vec4(frost, .21 + wave * .56);
        #include <colorspace_fragment>
      }
    `,
  });
  ribbons.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(frostPoints), samples, .016, 4, false), frost));
  fir.add(ribbons);

  const number = quality === 'low' ? 84 : quality === 'medium' ? 147 : 196;
  const sphere = new THREE.SphereGeometry(1, 16, 12);
  const ballMaterial = new THREE.MeshPhysicalMaterial({
    roughness: .21, metalness: .63, clearcoat: .95, clearcoatRoughness: .19,
    envMap: reflection.texture, envMapIntensity: .94, iridescence: .13,
  });
  const ornament = new THREE.InstancedMesh(sphere, ballMaterial, number);
  const capMaterial = new THREE.MeshStandardMaterial({ color: '#e4b175', roughness: .28, metalness: .67, envMap: reflection.texture });
  const cap = new THREE.InstancedMesh(new THREE.CylinderGeometry(.72, 1, 1, 7), capMaterial, number);
  const metals = ['#efb274', '#ee6895', '#fbdbc7', '#cf416d', '#b375cb', '#ffbd9c', '#c1baff', '#d1e7f4'].map(value => new THREE.Color(value));
  const placement = new THREE.Object3D();
  const glints = [];
  for (let i = 0; i < number; i++) {
    const t = .026 + (i / number) ** 1.45 * .933;
    const radius = treeRadius(t) * (.89 + .116 * Math.sin(i * 18.73));
    const angle = i * 2.399963 + Math.sin(i * 1.7) * .24;
    const size = (i % 19 === 0 ? .162 : .048 + .056 * (.5 + .5 * Math.sin(i * 32.85))) * (1 - t * .30);
    const x = Math.sin(angle) * radius, z = Math.cos(angle) * radius;
    const y = -2.86 + t * 5.51 + Math.sin(i * 2.65) * .094;
    placement.position.set(x, y, z);
    placement.scale.setScalar(size);
    placement.updateMatrix();
    ornament.setMatrixAt(i, placement.matrix);
    ornament.setColorAt(i, metals[(i ^ (i >> 2)) % metals.length]);
    placement.position.y += size * 1.02;
    placement.scale.set(size * .25, size * .24, size * .25);
    placement.updateMatrix();
    cap.setMatrixAt(i, placement.matrix);
    if (i % 5 === 0) glints.push([x, y + size * .37, z + size * .5]);
  }
  ornament.computeBoundingSphere();
  cap.computeBoundingSphere();
  fir.add(ornament, cap);

  const heart = new THREE.Shape();
  for (let i = 0; i <= 90; i++) {
    const [x, y] = heartShape(i / 90 * TAU);
    if (i) heart.lineTo(x * .0202, (y + 2) * .021);
    else heart.moveTo(x * .0202, (y + 2) * .021);
  }
  const heartGeometry = new THREE.ExtrudeGeometry(heart, { depth: .055, bevelEnabled: true, bevelSize: .018, bevelThickness: .022, bevelSegments: 3, steps: 1 });
  const jewel = new THREE.MeshPhysicalMaterial({
    color: '#ff71aa', emissive: '#bd356a', emissiveIntensity: .47, envMap: reflection.texture,
    roughness: .24, metalness: .56, clearcoat: 1, iridescence: .24,
  });
  const heartJewel = new THREE.Mesh(heartGeometry, jewel);
  const outline = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    heart.getPoints(90).slice(0, -1).map(p => new THREE.Vector3(p.x, p.y, .073)), true,
  ), 92, .012, 5, true);
  topper.add(heartJewel, new THREE.Mesh(outline, new THREE.MeshBasicMaterial({ color: '#ffcdba' })));
  topper.position.y = 3.12;

  const crystal = new THREE.MeshStandardMaterial({ color: '#ffca87', emissive: '#e88642', emissiveIntensity: .32, envMap: reflection.texture, roughness: .32 });
  const starGeometry = new THREE.OctahedronGeometry(1);
  for (let i = 0; i < 13; i++) {
    const t = .10 + (i / 13) * .84;
    const size = i % 3 ? .065 : .096;
    const angle = i * 2.4 + .19;
    const star = new THREE.Group();
    const vertical = new THREE.Mesh(starGeometry, crystal);
    const horizontal = new THREE.Mesh(starGeometry, crystal);
    vertical.scale.set(size * .31, size * 1.6, size * .27);
    horizontal.scale.set(size, size * .28, size * .26);
    star.add(vertical, horizontal);
    star.position.set(Math.sin(angle) * treeRadius(t), -2.84 + t * 5.5, Math.cos(angle) * treeRadius(t));
    star.rotation.y = angle;
    fir.add(star);
  }
  return {
    root, fir, topper, glints,
    reveal(progress, clock, still) {
      const wind = still ? 0 : Math.sin(clock * .63) * .008;
      frost.uniforms.uTime.value = still ? 0 : clock;
      ribbons.rotation.y = wind;
      ribbons.visible = progress > .21;
      const ribbonDraw = Math.min(1, Math.max(0, (progress - .21) / .53));
      for (const mesh of ribbons.children) {
        const geometry = mesh.geometry;
        geometry.setDrawRange(0, Math.floor(geometry.index.count * ribbonDraw / 6) * 6);
      }
      ornament.count = cap.count = Math.round(number * Math.max(0, Math.min(1, (progress - .35) / .4)));
      const shine = Math.max(0, Math.min(1, (progress - .71) / .25));
      topper.visible = shine > 0;
      topper.scale.setScalar(Math.max(.01, shine * (1 + (still ? 0 : Math.sin(clock * 2.1) * .034))));
    },
  };
}
