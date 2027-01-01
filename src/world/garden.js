import * as THREE from "three";
import { createBlueprints, paintFlower, windMaterial, windTime } from "./flowers.js";

function mulberry32(seed) {
  let value = seed >>> 0;
  return function random() {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function placeFlowers(curve, quality, random) {
  const kinds = [];
  const counts = { sunflower: quality.sunflowers, rose: quality.roses, tulip: quality.tulips };
  Object.entries(counts).forEach(([kind, count]) => {
    for (let i = 0; i < count; i += 1) kinds.push(kind);
  });
  for (let i = kinds.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }

  const slots = [];
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  let guard = 0;
  while (slots.length < kinds.length && guard < kinds.length * 40) {
    guard += 1;
    const u = 0.05 + random() * 0.76;
    const lateral = (random() < 0.5 ? -1 : 1) * (1.45 + random() * 2.15);
    curve.getPointAt(u, point);
    curve.getTangentAt(u, tangent);
    side.set(-tangent.z, 0, tangent.x).normalize();
    const x = point.x + side.x * lateral;
    const z = point.z + side.z * lateral;
    let crowded = false;
    for (let i = 0; i < slots.length; i += 1) {
      const dx = slots[i].x - x;
      const dz = slots[i].z - z;
      if (dx * dx + dz * dz < 0.4) {
        crowded = true;
        break;
      }
    }
    if (crowded) continue;
    const toward = lateral > 0 ? -1 : 1;
    const yaw = Math.atan2(side.x * toward, side.z * toward) + (random() - 0.5) * 0.7;
    slots.push({
      x,
      z,
      yaw,
      lean: (random() - 0.5) * 0.16,
      scale: 0.84 + random() * 0.38,
      kind: kinds[slots.length],
      pick: random(),
    });
  }
  return slots;
}

function grassGeometry() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([
    -0.02, 0, 0,
    0.02, 0, 0,
    0.008, 0.22, 0.02,
    -0.008, 0.22, 0.02,
  ], 3));
  geometry.setAttribute("aBend", new THREE.Float32BufferAttribute([0, 0, 1, 1], 1));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute([
    0.45, 0.45, 0.45,
    0.45, 0.45, 0.45,
    1, 1, 1,
    1, 1, 1,
  ], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

export function createGarden(scene, curve, quality) {
  const random = mulberry32(2027);
  const blueprints = createBlueprints();
  const slots = placeFlowers(curve, quality, random);
  const heads = [];
  const dummy = new THREE.Object3D();
  const flowerMatrix = new THREE.Matrix4();
  const finalMatrix = new THREE.Matrix4();
  const color = new THREE.Color();
  const head = new THREE.Vector3();

  const grouped = { sunflower: [], rose: [], tulip: [] };
  slots.forEach((slot) => {
    dummy.position.set(slot.x, 0, slot.z);
    dummy.rotation.order = "YXZ";
    const nod = slot.kind === "sunflower" ? 0.7 : slot.kind === "rose" ? 0.45 : 0.12;
    dummy.rotation.set(nod, slot.yaw, slot.lean);
    const scale = slot.scale * (slot.kind === "sunflower" ? 1.08 : 1);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    flowerMatrix.copy(dummy.matrix);
    grouped[slot.kind].push({ matrix: flowerMatrix.clone(), pick: slot.pick });
    head.set(0, blueprints[slot.kind].stemTop, 0).applyMatrix4(flowerMatrix);
    heads.push(head.clone());
  });

  Object.entries(grouped).forEach(([kind, flowers]) => {
    blueprints[kind].parts.forEach((part) => {
      const count = flowers.length * part.matrices.length;
      if (!count) return;
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, count);
      mesh.frustumCulled = false;
      let index = 0;
      flowers.forEach((flower) => {
        part.matrices.forEach((local, petal) => {
          finalMatrix.multiplyMatrices(flower.matrix, local);
          mesh.setMatrixAt(index, finalMatrix);
          paintFlower(part.palette, flower.pick, part.shades[petal], color);
          mesh.setColorAt(index, color);
          index += 1;
        });
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);
    });
  });

  const grassCount = quality.grass;
  const grass = new THREE.InstancedMesh(
    grassGeometry(),
    windMaterial({ emissive: "#132616", emissiveIntensity: 0.06, roughness: 0.9 }, 0.14),
    grassCount,
  );
  grass.frustumCulled = false;
  const greens = ["#6fbf62", "#3e8a40", "#8ed36a", "#2f6d34"];
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  for (let i = 0; i < grassCount; i += 1) {
    const u = random() * 0.98;
    const lateral = (random() < 0.5 ? -1 : 1) * (1.05 + random() * 3.3);
    curve.getPointAt(u, point);
    curve.getTangentAt(Math.min(u, 0.999), tangent);
    side.set(-tangent.z, 0, tangent.x).normalize();
    dummy.position.set(point.x + side.x * lateral, 0, point.z + side.z * lateral);
    dummy.rotation.set(0, random() * Math.PI, (random() - 0.5) * 0.3);
    const height = 0.55 + random() * 1.15;
    dummy.scale.set(0.7 + random() * 0.6, height, 0.7 + random() * 0.5);
    dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);
    grass.setColorAt(i, color.set(greens[i % greens.length]));
  }
  grass.instanceMatrix.needsUpdate = true;
  grass.instanceColor.needsUpdate = true;
  scene.add(grass);

  scene.add(makeFireflies(curve, quality, random));
  scene.add(makePetals(curve, quality, random));

  return {
    heads,
    update(time) {
      windTime.value = time;
    },
  };
}

function makeFireflies(curve, quality, random) {
  const count = quality.fireflies;
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  for (let i = 0; i < count; i += 1) {
    const u = random() * 0.95;
    curve.getPointAt(u, point);
    curve.getTangentAt(Math.min(u, 0.999), tangent);
    side.set(-tangent.z, 0, tangent.x).normalize();
    const lateral = (random() - 0.5) * 7;
    positions[i * 3] = point.x + side.x * lateral;
    positions[i * 3 + 1] = 0.35 + random() * 1.8;
    positions[i * 3 + 2] = point.z + side.z * lateral;
    phases[i] = random() * Math.PI * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: windTime },
    vertexShader: `
      attribute float aPhase;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.8 + aPhase) * 0.22;
        p.x += sin(uTime * 0.45 + aPhase * 1.7) * 0.16;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = 18.0 * (1.4 / max(0.3, -mv.z));
        vAlpha = 0.25 + 0.75 * pow(max(sin(uTime * 3.0 + aPhase), 0.0), 2.0);
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vAlpha;
        if (a < 0.02) discard;
        gl_FragColor = vec4(vec3(1.0, 0.93, 0.62), a);
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

function makePetals(curve, quality, random) {
  const count = quality.petals;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [
    new THREE.Color("#f2a0c0"),
    new THREE.Color("#ffd56a"),
    new THREE.Color("#e23b5a"),
    new THREE.Color("#fff1d6"),
    new THREE.Color("#c9a6ff"),
  ];
  const point = new THREE.Vector3();
  for (let i = 0; i < count; i += 1) {
    curve.getPointAt(random() * 0.9, point);
    positions[i * 3] = point.x + (random() - 0.5) * 6;
    positions[i * 3 + 1] = random() * 8;
    positions[i * 3 + 2] = point.z + (random() - 0.5) * 6;
    const tint = palette[i % palette.length];
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: windTime },
    vertexShader: `
      attribute vec3 color;
      uniform float uTime;
      varying vec3 vColor;
      void main() {
        vColor = color;
        float cycle = 8.5;
        vec3 p = position;
        p.y = mod(position.y - uTime * 0.32, cycle);
        p.x += sin(uTime * 0.6 + position.z) * 0.28;
        p.z += cos(uTime * 0.45 + position.x) * 0.22;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = 11.0 * (1.6 / max(0.4, -mv.z));
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float petal = smoothstep(0.5, 0.12, length(q * vec2(1.0, 1.6)));
        if (petal < 0.05) discard;
        gl_FragColor = vec4(vColor, petal * 0.85);
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}
