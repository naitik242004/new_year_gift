import * as THREE from "three";

export const EYE = 1.58;

export function createCurve() {
  const points = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(1.4, 0, 6.5),
    new THREE.Vector3(3.6, 0, 13),
    new THREE.Vector3(4.4, 0, 21),
    new THREE.Vector3(2.1, 0, 29),
    new THREE.Vector3(-1.4, 0, 37),
    new THREE.Vector3(-3.2, 0, 45),
    new THREE.Vector3(-2.1, 0, 51),
    new THREE.Vector3(-1.2, 0, 57),
  ];
  return new THREE.CatmullRomCurve3(points, false, "centripetal", 0.5);
}

function stoneTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const g = canvas.getContext("2d");
  g.fillStyle = "#c4b8a6";
  g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 36; i += 1) {
    const x = (i * 67) % 220 - 10;
    const y = (i * 53) % 470 - 8;
    const w = 46 + (i % 5) * 14;
    const h = 32 + (i % 4) * 12;
    const shade = 150 + (i % 7) * 12;
    g.fillStyle = `rgb(${shade + 18}, ${shade + 10}, ${shade - 4})`;
    g.fillRect(x, y, w, h);
    g.strokeStyle = "rgba(42, 36, 30, 0.45)";
    g.lineWidth = 3;
    g.strokeRect(x, y, w, h);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function buildRibbon(curve) {
  const segments = 140;
  const half = 1.15;
  const positions = [];
  const uvs = [];
  const indices = [];
  const side = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const point = new THREE.Vector3();

  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments;
    curve.getPointAt(u, point);
    curve.getTangentAt(Math.min(u, 0.999), tangent);
    side.set(-tangent.z, 0, tangent.x).normalize();
    const lift = 0.06 + Math.sin(i * 1.7) * 0.012;
    positions.push(
      point.x + side.x * half, lift, point.z + side.z * half,
      point.x - side.x * half, lift + Math.sin(i * 0.8) * 0.008, point.z - side.z * half,
    );
    const v = u * 18;
    uvs.push(0, v, 1, v);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createPath(scene, curve, quality) {
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(96, 48),
    new THREE.MeshStandardMaterial({ color: "#1a2820", roughness: 1, metalness: 0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.04, 28);
  scene.add(ground);

  const stones = new THREE.Mesh(
    buildRibbon(curve),
    new THREE.MeshStandardMaterial({
      map: stoneTexture(),
      color: "#f7f1e6",
      emissive: "#a89880",
      emissiveIntensity: 0.9,
      roughness: 0.94,
      side: THREE.DoubleSide,
      metalness: 0,
    }),
  );
  scene.add(stones);

  const end = curve.getPointAt(0.96);
  const clearing = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 28),
    new THREE.MeshStandardMaterial({
      map: stoneTexture(),
      color: "#cfc6ba",
      roughness: 0.96,
    }),
  );
  clearing.rotation.x = -Math.PI / 2;
  clearing.position.set(end.x, 0.02, end.z);
  scene.add(clearing);

  const poleGeo = new THREE.CylinderGeometry(0.025, 0.038, 1.4, 6);
  const bulbGeo = new THREE.SphereGeometry(0.085, 14, 12);
  const poleMat = new THREE.MeshStandardMaterial({ color: "#2c261e", roughness: 0.72, metalness: 0.18 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: "#ffe1c2",
    emissive: "#ffb15a",
    emissiveIntensity: 3.2,
    roughness: 0.35,
  });

  const count = 10;
  const lightIndexes = new Set();
  const lights = Math.min(quality.lanternLights, count);
  for (let i = 0; i < lights; i += 1) {
    lightIndexes.add(Math.round((i * (count - 1)) / Math.max(1, lights - 1)));
  }

  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const point = new THREE.Vector3();
  for (let i = 0; i < count; i += 1) {
    const u = 0.04 + (i / (count - 1)) * 0.9;
    const lateral = i % 2 === 0 ? -1.2 : 1.2;
    curve.getPointAt(u, point);
    curve.getTangentAt(u, tangent);
    side.set(-tangent.z, 0, tangent.x).normalize();
    const group = new THREE.Group();
    group.position.set(point.x + side.x * lateral, 0, point.z + side.z * lateral);
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 0.7;
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.y = 1.46;
    group.add(pole, bulb);
    if (lightIndexes.has(i)) {
      const light = new THREE.PointLight("#ffb56a", 8, 8.5, 2);
      light.position.y = 1.46;
      group.add(light);
    }
    scene.add(group);
  }
}

export function createWalk(curve, camera, walkDuration) {
  const rig = { u: 0, tilt: 0 };
  const look = { yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0 };
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let lastU = 0;
  let bob = 0;
  const pos = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const lookAt = new THREE.Vector3();

  function update(dt) {
    const u = THREE.MathUtils.clamp(rig.u, 0.0001, 0.999);
    curve.getPointAt(u, pos);
    curve.getTangentAt(u, tangent);
    side.set(-tangent.z, 0, tangent.x).normalize();
    const moving = Math.abs(rig.u - lastU) > 0.00002;
    lastU = rig.u;
    bob += ((moving ? 1 : 0) - bob) * (1 - Math.exp(-dt * 3));
    const phase = u * walkDuration * Math.PI * 2 * 1.65;
    pos.y = EYE + Math.sin(phase) * 0.035 * bob;
    pos.addScaledVector(side, Math.sin(phase * 0.5) * 0.028 * bob);
    const ahead = Math.cos(rig.tilt) * 6;
    const rise = Math.sin(rig.tilt) * 6;
    lookAt.set(pos.x + tangent.x * ahead, EYE - 0.04 + rise, pos.z + tangent.z * ahead);
    camera.position.copy(pos);
    camera.up.set(0, 1, 0);
    camera.lookAt(lookAt);
    camera.rotateZ(Math.sin(phase * 0.5) * 0.02 * bob);
    if (!dragging) {
      const ease = Math.exp(-dt * 0.6);
      look.targetYaw *= ease;
      look.targetPitch *= ease;
    }
    const follow = 1 - Math.exp(-dt * 10);
    look.yaw += (look.targetYaw - look.yaw) * follow;
    look.pitch += (look.targetPitch - look.pitch) * follow;
    camera.rotateY(look.yaw);
    camera.rotateX(look.pitch);
  }

  function bind(canvas) {
    canvas.addEventListener("pointerdown", (event) => {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      look.targetYaw = THREE.MathUtils.clamp(look.targetYaw - dx * 0.0045, -0.34, 0.34);
      look.targetPitch = THREE.MathUtils.clamp(look.targetPitch - dy * 0.0035, -0.22, 0.22);
    });
    const stop = () => { dragging = false; };
    canvas.addEventListener("pointerup", stop);
    canvas.addEventListener("pointercancel", stop);
  }

  return { rig, update, bind };
}
