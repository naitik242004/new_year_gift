import * as THREE from "three";

const BURSTS = [
  { delay: 0.05, color: "#ff7ab0", count: 90, speed: 4.2, height: 10, spread: 1.4, life: 2.0, power: 36 },
  { delay: 1.35, color: "#ffd27a", count: 80, speed: 4.0, height: 12.6, spread: 1.8, life: 2.0, power: 36 },
  { delay: 2.7, color: "#c9a6ff", count: 85, speed: 4.3, height: 11, spread: 1.1, life: 2.0, power: 36 },
  { delay: 3.9, color: "#ffd9a0", count: 70, speed: 3.8, height: 13, spread: 2, life: 1.7, power: 32 },
  { delay: 5.0, color: "#fff6d8", count: 240, speed: 7.4, height: 9.2, spread: 0.15, life: 2.5, power: 90 },
  { delay: 5.08, color: "#ffb3d4", count: 160, speed: 5.6, height: 9.2, spread: 0.1, life: 2.4, power: 70 },
];

export function createFireworks(scene, curve, quality) {
  const end = curve.getPointAt(0.96);
  const scale = quality.fireworkScale;
  const bursts = BURSTS.map((burst) => ({
    ...burst,
    count: Math.max(24, Math.round(burst.count * scale)),
    colorValue: new THREE.Color(burst.color),
  }));
  const total = bursts.reduce((sum, burst) => sum + burst.count, 0);
  const origins = new Float32Array(total * 3);
  const velocities = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  const births = new Float32Array(total);
  const lives = new Float32Array(total);

  let cursor = 0;
  bursts.forEach((burst, index) => {
    const origin = new THREE.Vector3(
      end.x + Math.sin(index * 1.7) * burst.spread,
      burst.height,
      end.z + Math.cos(index * 1.3) * burst.spread,
    );
    burst.origin = origin.clone();
    for (let i = 0; i < burst.count; i += 1) {
      const n = cursor + i;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = burst.speed * (0.45 + Math.random() * 0.7);
      origins[n * 3] = origin.x;
      origins[n * 3 + 1] = origin.y;
      origins[n * 3 + 2] = origin.z;
      velocities[n * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[n * 3 + 1] = Math.cos(phi) * speed;
      velocities[n * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
      const tint = burst.colorValue.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.08);
      colors[n * 3] = tint.r;
      colors[n * 3 + 1] = tint.g;
      colors[n * 3 + 2] = tint.b;
      births[n] = burst.delay;
      lives[n] = burst.life * (0.85 + Math.random() * 0.25);
    }
    cursor += burst.count;
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(origins, 3));
  geometry.setAttribute("aOrigin", new THREE.BufferAttribute(origins.slice(), 3));
  geometry.setAttribute("aVel", new THREE.BufferAttribute(velocities, 3));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aBirth", new THREE.BufferAttribute(births, 1));
  geometry.setAttribute("aLife", new THREE.BufferAttribute(lives, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: -10 },
      uStart: { value: 0 },
    },
    vertexShader: `
      attribute vec3 aOrigin;
      attribute vec3 aVel;
      attribute vec3 aColor;
      attribute float aBirth;
      attribute float aLife;
      uniform float uTime;
      uniform float uStart;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float age = uTime - (uStart + aBirth);
        if (age < 0.0 || age > aLife) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          vAlpha = 0.0;
          vColor = aColor;
          return;
        }
        vec3 p = aOrigin + aVel * age;
        p.y -= 0.62 * age * age;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float k = 1.0 - age / aLife;
        gl_PointSize = mix(18.0, 5.0, age / aLife) * (1.7 / max(0.4, -mv.z));
        vColor = aColor;
        vAlpha = smoothstep(0.0, 0.04, age) * k * k;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float core = smoothstep(0.16, 0.0, d);
        float halo = smoothstep(0.5, 0.08, d);
        float a = (core * 0.9 + halo * 0.45) * vAlpha;
        if (a < 0.02) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 2;
  scene.add(points);

  const lights = [0, 1].map(() => {
    const light = new THREE.PointLight("#fff", 0, 26, 2);
    scene.add(light);
    return light;
  });

  return {
    sync(time, beats) {
      const local = time - beats.tFire;
      material.uniforms.uTime.value = time;
      material.uniforms.uStart.value = beats.tFire;
      const active = bursts
        .map((burst) => {
          const age = local - burst.delay;
          const life = burst.life;
          const strength = age < 0 || age > life ? 0 : (1 - age / life) ** 2;
          return { burst, strength };
        })
        .sort((a, b) => b.strength - a.strength);
      lights.forEach((light, index) => {
        const item = active[index];
        if (!item || item.strength <= 0) {
          light.intensity = 0;
          return;
        }
        light.color.copy(item.burst.colorValue);
        light.position.copy(item.burst.origin);
        light.intensity = item.burst.power * item.strength;
      });
    },
  };
}
