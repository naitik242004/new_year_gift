import * as THREE from "three";

export const windTime = { value: 0 };

function buildPetal({
  length,
  width,
  droop,
  cup,
  point = 0.2,
  base = 0.28,
  ridge = 0.012,
}) {
  const segL = 8;
  const segW = 5;
  const cols = segW + 1;
  const positions = [];
  const uvs = [];
  const bends = [];
  const colors = [];

  for (let i = 0; i <= segL; i += 1) {
    const v = i / segL;
    const y = v * length;
    const widthFactor = base + (1 - base) * Math.sin(Math.min(v, 1) * Math.PI);
    const taper = Math.max(0.04, 1 - point * v ** 1.55);
    const half = width * 0.5 * widthFactor * taper;
    for (let j = 0; j <= segW; j += 1) {
      const u = j / segW;
      const x = (u - 0.5) * 2 * half;
      const edge = (Math.abs(u - 0.5) * 2) ** 2;
      const z = droop * v * v * length - cup * edge * length * (0.35 + v) + Math.cos((u - 0.5) * Math.PI) * ridge;
      positions.push(x, y, z);
      uvs.push(u, v);
      bends.push(v);
      const shade = (0.62 + 0.38 * v) * (1 - edge * 0.16);
      colors.push(shade, shade, shade);
    }
  }

  const indices = [];
  for (let i = 0; i < segL; i += 1) {
    for (let j = 0; j < segW; j += 1) {
      const a = i * cols + j;
      indices.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("aBend", new THREE.Float32BufferAttribute(bends, 1));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function petalMatrix({ yaw, radius, pitch, y, scale = 1, roll = 0 }) {
  const matrix = new THREE.Matrix4();
  const size = typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : scale;
  const rollQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll);
  const pitchQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch);
  const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  matrix.compose(
    new THREE.Vector3(Math.sin(yaw) * radius, y, Math.cos(yaw) * radius),
    yawQ.multiply(pitchQ).multiply(rollQ),
    size,
  );
  return matrix;
}

function stemGeometry() {
  const geometry = new THREE.CylinderGeometry(0.016, 0.028, 1, 6, 3);
  geometry.translate(0, 0.5, 0);
  const position = geometry.attributes.position;
  const bends = [];
  const colors = [];
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    bends.push(y);
    const shade = 0.55 + y * 0.45;
    colors.push(shade, shade, shade);
  }
  geometry.setAttribute("aBend", new THREE.Float32BufferAttribute(bends, 1));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function discGeometry(y) {
  const geometry = new THREE.SphereGeometry(0.28, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
  geometry.scale(1, 0.48, 1);
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, position.getX(i) / 0.56 + 0.5, position.getZ(i) / 0.56 + 0.5);
  }
  geometry.translate(0, y, 0);
  geometry.computeVertexNormals();
  const bends = new Float32Array(position.count);
  geometry.setAttribute("aBend", new THREE.BufferAttribute(bends, 1));
  return geometry;
}

function seedTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d");
  g.fillStyle = "#2a160c";
  g.beginPath();
  g.arc(128, 128, 128, 0, Math.PI * 2);
  g.fill();
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let n = 0; n < 460; n += 1) {
    const radius = 6 + Math.sqrt(n) * 5.55;
    const angle = n * golden;
    const x = 128 + Math.cos(angle) * radius;
    const y = 128 + Math.sin(angle) * radius;
    g.fillStyle = n % 2 ? "#140c08" : "#6a431c";
    g.beginPath();
    g.arc(x, y, 3.1, 0, Math.PI * 2);
    g.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function windMaterial(options, amount) {
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.62,
    metalness: 0,
    side: THREE.DoubleSide,
    vertexColors: true,
    ...options,
  });
  material.customProgramCacheKey = () => "wind-petal";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windTime;
    shader.uniforms.uAmount = { value: amount };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTime;\nuniform float uAmount;\nattribute float aBend;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 root = instanceMatrix[3].xyz;
        float gust = sin(uTime * 1.2 + root.x * 0.45 + root.z * 0.33);
        float flutter = sin(uTime * 2.5 + root.y * 2.0 + aBend * 5.0);
        transformed.x += (gust * 0.75 + flutter * 0.25) * aBend * uAmount;
        transformed.z += gust * aBend * uAmount * 0.45;`,
      );
  };
  return material;
}

function paint(palette, pick, shade, target) {
  target.set(palette[Math.floor(pick * palette.length) % palette.length]);
  target.offsetHSL((pick - 0.5) * 0.015, (pick - 0.5) * 0.06, (shade - 0.5) * 0.32);
  return target;
}

const SUN = ["#f0c04a", "#e39a16", "#ffd56a"];
const ROSE = ["#c4314e", "#e27a92", "#9e2340", "#d24d68"];
const TULIP = ["#f2a0c0", "#e23b5a", "#f6d36b", "#c9a6ff", "#ff8fab"];
const LEAF = ["#2c7438", "#3d8d48", "#1f5c30"];

function ring(count, { y, radius, pitch, scale, roll = 0, spin = 0, shade }) {
  const matrices = [];
  const shades = [];
  for (let i = 0; i < count; i += 1) {
    const yaw = (i / count) * Math.PI * 2 + spin;
    matrices.push(petalMatrix({
      yaw,
      radius,
      pitch,
      y,
      scale,
      roll: roll * (i % 2 === 0 ? 1 : -1),
    }));
    shades.push(shade);
  }
  return { matrices, shades };
}

export function createBlueprints() {
  const sunflowerPetal = buildPetal({ length: 0.55, width: 0.2, droop: 0.16, cup: 0.05, point: 0.28, base: 0.2 });
  const sunflowerInner = buildPetal({ length: 0.38, width: 0.16, droop: 0.08, cup: 0.06, point: 0.2, base: 0.28 });
  const rosePetal = buildPetal({ length: 0.28, width: 0.26, droop: 0.22, cup: 0.12, point: 0.04, base: 0.62, ridge: 0.02 });
  const tulipPetal = buildPetal({ length: 0.78, width: 0.42, droop: -0.32, cup: 0.24, point: 0.82, base: 0.72 });
  const leaf = buildPetal({ length: 0.7, width: 0.18, droop: 0.35, cup: 0.05, point: 0.5, base: 0.4 });
  const stem = stemGeometry();
  const head = 1.34;

  const sunOuter = ring(18, { y: head, radius: 0.2, pitch: 1.48, scale: 1, roll: 0.06, shade: 0.72 });
  const sunInner = ring(13, { y: head + 0.02, radius: 0.12, pitch: 1.22, scale: 0.88, roll: 0.08, spin: 0.22, shade: 0.48 });
  const sunLeaves = ring(2, { y: 0.42, radius: 0.04, pitch: 1.15, scale: 1.25, roll: 0.05, shade: 0.6 });
  sunLeaves.matrices[1] = petalMatrix({ yaw: Math.PI * 0.85, radius: 0.05, pitch: 1.25, y: 0.62, scale: 1.1, roll: -0.1 });

  const roseLayers = [
    [4, 0.28, 0.02, 0.48, 0.22],
    [5, 0.48, 0.03, 0.64, 0.38],
    [6, 0.7, 0.04, 0.82, 0.52],
    [7, 0.95, 0.05, 1.0, 0.68],
    [8, 1.18, 0.06, 1.12, 0.86],
  ];
  const roseMatrices = [];
  const roseShades = [];
  roseLayers.forEach(([n, pitch, radius, scale, shade], layer) => {
    for (let i = 0; i < n; i += 1) {
      const yaw = (i / n) * Math.PI * 2 + layer * 0.45;
      roseMatrices.push(petalMatrix({
        yaw, radius, pitch, scale, y: 0.98, roll: 0.12,
      }));
      roseShades.push(shade);
    }
  });
  const sepals = ring(5, { y: 0.9, radius: 0.05, pitch: 1.35, scale: 0.55, shade: 0.45 });

  const tulipMatrices = [];
  const tulipShades = [];
  for (let i = 0; i < 6; i += 1) {
    const outer = i % 2 === 0;
    tulipMatrices.push(petalMatrix({
      yaw: (i / 6) * Math.PI * 2,
      radius: outer ? 0.05 : 0.028,
      pitch: outer ? 0.2 : 0.06,
      y: 0.98,
      scale: outer ? 1 : 0.92,
      roll: outer ? 0.05 : -0.04,
    }));
    tulipShades.push(outer ? 0.7 : 0.5);
  }
  const tulipLeaves = ring(2, { y: 0.16, radius: 0.03, pitch: 1.2, scale: 1.2, shade: 0.62 });
  tulipLeaves.matrices[1] = petalMatrix({ yaw: 2.5, radius: 0.03, pitch: 1.28, y: 0.22, scale: 1.05, roll: 0.08 });

  const stemMatrix = new THREE.Matrix4().makeScale(1, 1, 1);
  const sunStem = stemMatrix.clone().makeScale(1, head, 1);
  const roseStem = new THREE.Matrix4().makeScale(1, 0.98, 1);
  const tulipStem = new THREE.Matrix4().makeScale(1, 1.02, 1);

  const leafMat = windMaterial({ emissive: "#102416", emissiveIntensity: 0.08 }, 0.07);
  const stemMat = windMaterial({ emissive: "#0c2014", emissiveIntensity: 0.05, roughness: 0.8 }, 0.02);

  return {
    sunflower: {
      stemTop: head,
      parts: [
        {
          geometry: sunflowerPetal,
          material: windMaterial({ emissive: "#6a4a12", emissiveIntensity: 0.2 }, 0.05),
          matrices: sunOuter.matrices,
          shades: sunOuter.shades,
          palette: SUN,
        },
        {
          geometry: sunflowerInner,
          material: windMaterial({ emissive: "#6a4a12", emissiveIntensity: 0.2 }, 0.04),
          matrices: sunInner.matrices,
          shades: sunInner.shades,
          palette: SUN,
        },
        {
          geometry: discGeometry(head + 0.02),
          material: new THREE.MeshStandardMaterial({
            map: seedTexture(),
            roughness: 0.9,
            metalness: 0,
            emissive: "#1a0c08",
            emissiveIntensity: 0.25,
          }),
          matrices: [new THREE.Matrix4()],
          shades: [0.5],
          palette: ["#fff4e8"],
        },
        {
          geometry: leaf,
          material: leafMat,
          matrices: sunLeaves.matrices,
          shades: sunLeaves.shades,
          palette: LEAF,
        },
        {
          geometry: stem,
          material: stemMat,
          matrices: [sunStem],
          shades: [0.55],
          palette: LEAF,
        },
      ],
    },
    rose: {
      stemTop: 0.98,
      parts: [
        {
          geometry: rosePetal,
          material: windMaterial({ emissive: "#4a1422", emissiveIntensity: 0.18 }, 0.028),
          matrices: roseMatrices,
          shades: roseShades,
          palette: ROSE,
        },
        {
          geometry: leaf,
          material: leafMat,
          matrices: sepals.matrices,
          shades: sepals.shades,
          palette: LEAF,
        },
        {
          geometry: leaf,
          material: leafMat,
          matrices: ring(2, { y: 0.34, radius: 0.03, pitch: 1.0, scale: 0.85, shade: 0.5 }).matrices,
          shades: [0.5, 0.62],
          palette: LEAF,
        },
        {
          geometry: stem,
          material: stemMat,
          matrices: [roseStem],
          shades: [0.5],
          palette: LEAF,
        },
      ],
    },
    tulip: {
      stemTop: 1.02,
      parts: [
        {
          geometry: tulipPetal,
          material: windMaterial({ emissive: "#4a2034", emissiveIntensity: 0.16 }, 0.03),
          matrices: tulipMatrices,
          shades: tulipShades,
          palette: TULIP,
        },
        {
          geometry: leaf,
          material: leafMat,
          matrices: tulipLeaves.matrices,
          shades: tulipLeaves.shades,
          palette: LEAF,
        },
        {
          geometry: stem,
          material: stemMat,
          matrices: [tulipStem],
          shades: [0.5],
          palette: LEAF,
        },
      ],
    },
  };
}

export function paintFlower(palette, pick, shade, target) {
  return paint(palette, pick, shade, target);
}
