import * as THREE from "three";
import { EYE } from "./path.js";

export function sampleHeart(scale = 0.052) {
  const samples = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 240; i += 1) {
    const t = (i / 240) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3 * scale;
    const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * scale;
    samples.push([x, y]);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    width: maxX - minX,
    height: maxY - minY,
    point(t) {
      const x = 16 * Math.sin(t) ** 3 * scale - cx;
      const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * scale - cy;
      return [x, y];
    },
  };
}

function smoothstep(edge0, edge1, value) {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function createHeart(scene, curve, heads, quality) {
  const layout = sampleHeart(0.052);
  const count = quality.heartPoints;
  const origins = new Float32Array(count * 3);
  const targets = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const jitter = [];
  const palette = ["#ffd0e2", "#fff4ea", "#ffb4cc", "#ffe08a", "#e6d4ff"];
  const color = new THREE.Color();

  for (let i = 0; i < count; i += 1) {
    const outline = i < count * 0.42;
    const t = Math.random() * Math.PI * 2;
    const [hx, hy] = layout.point(t);
    const radial = outline ? 0.94 + Math.random() * 0.1 : 0.12 + Math.random() * 0.82;
    const angle = Math.random() * Math.PI * 2;
    const tube = outline ? 0.035 : 0.08 * Math.random();
    targets[i * 3] = hx * radial;
    targets[i * 3 + 1] = hy * radial;
    targets[i * 3 + 2] = Math.sin(angle) * tube;
    color.set(palette[i % palette.length]);
    if (outline) color.lerp(new THREE.Color("#ffffff"), 0.35);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
    jitter.push({
      x: (Math.random() - 0.5) * 0.2,
      y: (Math.random() - 0.5) * 0.25,
      z: (Math.random() - 0.5) * 0.2,
      head: heads.length ? Math.floor(Math.random() * heads.length) : 0,
    });
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(targets, 3));
  geometry.setAttribute("aOrigin", new THREE.BufferAttribute(origins, 3));
  geometry.setAttribute("aTarget", new THREE.BufferAttribute(targets.slice(), 3));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uMix: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: `
      attribute vec3 aOrigin;
      attribute vec3 aTarget;
      attribute vec3 aColor;
      uniform float uMix;
      uniform float uTime;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float ang = (1.0 - uMix) * 5.4;
        float s = sin(ang);
        float c = cos(ang);
        vec3 p = mix(aOrigin, aTarget, uMix);
        p.y += sin(uMix * 3.14159) * 0.9;
        float x = p.x * c - p.z * s;
        float z = p.x * s + p.z * c;
        p.x = x;
        p.z = z;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float pulse = 1.0 + sin(uTime * 2.2) * 0.08 * smoothstep(0.8, 1.0, uMix);
        gl_PointSize = 16.0 * pulse * (2.4 / max(0.35, -mv.z));
        vColor = aColor;
        vAlpha = smoothstep(0.0, 0.08, uMix);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d) * vAlpha;
        if (a < 0.03) discard;
        gl_FragColor = vec4(vColor, a * 0.9);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 2;
  const group = new THREE.Group();
  group.add(points);
  scene.add(group);

  const inv = new THREE.Matrix4();
  const local = new THREE.Vector3();
  const stand = new THREE.Object3D();

  function frame(camera) {
    const endU = 0.995;
    const end = curve.getPointAt(endU);
    const tangent = curve.getTangentAt(endU);
    const tilt = 0.14;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const tan = Math.tan(vFov / 2);
    const distH = (layout.height * 0.5) / (0.46 * tan);
    const distW = (layout.width * 0.5) / (0.46 * tan * Math.max(camera.aspect, 0.4));
    const dist = THREE.MathUtils.clamp(Math.max(distH, distW, 2.2), 2.2, 4.4);
    const anchor = new THREE.Vector3(
      end.x + tangent.x * Math.cos(tilt) * dist,
      EYE + Math.sin(tilt) * dist,
      end.z + tangent.z * Math.cos(tilt) * dist,
    );
    stand.position.set(end.x, EYE, end.z);
    stand.up.set(0, 1, 0);
    stand.lookAt(anchor);
    group.position.copy(anchor);
    group.quaternion.copy(stand.quaternion);
    group.updateMatrixWorld(true);
    inv.copy(group.matrixWorld).invert();
    for (let i = 0; i < count; i += 1) {
      const spec = jitter[i];
      if (heads.length) local.copy(heads[spec.head]);
      else local.set(0, 1, 0);
      local.applyMatrix4(inv);
      origins[i * 3] = local.x + spec.x;
      origins[i * 3 + 1] = local.y + spec.y;
      origins[i * 3 + 2] = local.z + spec.z;
    }
    geometry.attributes.aOrigin.needsUpdate = true;
  }

  return {
    group,
    layout,
    frame,
    sync(time, beats, elapsed) {
      const mix = smoothstep(beats.tMagic, beats.tMagic + beats.magic * 0.92, time);
      material.uniforms.uMix.value = mix;
      material.uniforms.uTime.value = elapsed;
      points.visible = mix > 0.001;
      const pulse = 1 + Math.sin(elapsed * 2.15) * 0.03 * smoothstep(beats.tMagic + beats.magic * 0.75, beats.tPhoto, time);
      group.scale.setScalar(pulse);
    },
  };
}
