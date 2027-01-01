import * as THREE from "three";

export function createSky(scene, quality) {
  scene.background = new THREE.Color("#070b18");
  scene.fog = new THREE.FogExp2("#14182c", 0.028);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(150, 28, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color("#050816") },
        mid: { value: new THREE.Color("#141a3d") },
        horizon: { value: new THREE.Color("#2c2a4e") },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vPos;
        uniform vec3 top;
        uniform vec3 mid;
        uniform vec3 horizon;
        void main() {
          float h = normalize(vPos).y;
          vec3 col = mix(horizon, mid, smoothstep(-0.05, 0.38, h));
          col = mix(col, top, smoothstep(0.28, 0.95, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  dome.renderOrder = -2;
  scene.add(dome);

  const starPositions = [];
  const starPhases = [];
  const starSizes = [];
  for (let i = 0; i < quality.stars; i += 1) {
    const radius = 96 + Math.random() * 36;
    const azimuth = Math.random() * Math.PI * 2;
    const y = 0.08 + Math.random() * 0.92;
    const ring = Math.sqrt(1 - y * y);
    starPositions.push(Math.cos(azimuth) * ring * radius, y * radius, Math.sin(azimuth) * ring * radius);
    starPhases.push(Math.random() * Math.PI * 2);
    starSizes.push(1.2 + Math.random() * 2.4);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPositions, 3));
  starGeo.setAttribute("aPhase", new THREE.Float32BufferAttribute(starPhases, 1));
  starGeo.setAttribute("aSize", new THREE.Float32BufferAttribute(starSizes, 1));
  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * (140.0 / max(1.0, -mv.z));
        vAlpha = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 1.4 + aPhase));
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d) * vAlpha;
        if (a < 0.02) discard;
        gl_FragColor = vec4(vec3(0.86, 0.9, 1.0), a);
      }
    `,
  });
  scene.add(new THREE.Points(starGeo, starMat));

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(2.55, 32, 24),
    new THREE.MeshStandardMaterial({
      color: "#fff6e6",
      emissive: "#fff1d6",
      emissiveIntensity: 1.35,
      roughness: 0.85,
      fog: false,
    }),
  );
  moon.position.set(8, 24, 72);
  scene.add(moon);

  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 256;
  const ctx = glowCanvas.getContext("2d");
  const gradient = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
  gradient.addColorStop(0, "rgba(255,255,255,0.95)");
  gradient.addColorStop(0.25, "rgba(220,230,255,0.45)");
  gradient.addColorStop(1, "rgba(220,230,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: "#e4ecff",
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  }));
  halo.position.copy(moon.position);
  halo.scale.set(16, 16, 1);
  scene.add(halo);

  const moonLight = new THREE.DirectionalLight("#d5e2ff", 1.15);
  moonLight.position.copy(moon.position);
  scene.add(moonLight);
  scene.add(new THREE.HemisphereLight("#9aafdf", "#3a3226", 0.62));
  scene.add(new THREE.AmbientLight("#2a3358", 0.28));

  return {
    update(time) {
      starMat.uniforms.uTime.value = time;
    },
  };
}
