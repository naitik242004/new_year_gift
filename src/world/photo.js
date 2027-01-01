import * as THREE from "three";
import { assetUrl } from "../ui.js";

export function loadPhoto(file) {
  const url = file && /^(https?:|blob:|data:|\.\/|\/)/.test(file) ? file : assetUrl(file);
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    const finish = (value) => {
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 4000);
    image.onload = () => finish(image);
    image.onerror = () => finish(null);
    image.src = url;
  });
}

export function createPhoto(image, layout) {
  if (!image || !image.width) return null;
  const width = layout.width * 0.9;
  const height = layout.height * 0.9;
  const canvasHeight = 1024;
  const canvasWidth = Math.max(2, Math.round(canvasHeight * (width / height)));
  const canvas = document.createElement("canvas");
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext("2d");
  const scale = Math.max(canvasWidth / image.width, canvasHeight / image.height);
  const drawW = image.width * scale;
  const drawH = image.height * scale;
  ctx.drawImage(image, (canvasWidth - drawW) / 2, (canvasHeight - drawH) / 2, drawW, drawH);
  ctx.globalCompositeOperation = "destination-in";
  ctx.beginPath();
  const steps = 180;
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * Math.PI * 2;
    const [x, y] = layout.point(t);
    const px = (x / layout.width + 0.5) * canvasWidth;
    const py = (0.5 - y / layout.height) * canvasHeight;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(0, 0, 0.2);
  mesh.renderOrder = 4;
  mesh.visible = false;
  return {
    mesh,
    setOpacity(value) {
      material.opacity = value;
      mesh.visible = value > 0.01;
    },
  };
}

export function createAlbum(images, layout) {
  const slides = images.filter((image) => image && image.width).map((image, index) => {
    const slide = createPhoto(image, layout);
    slide.mesh.position.z = 0.2 + index * 0.001;
    return slide;
  });
  return {
    meshes: slides.map((slide) => slide.mesh),
    setOpacity(master, time) {
      const count = slides.length;
      if (!count) return;
      if (count === 1) {
        slides[0].setOpacity(master);
        return;
      }
      const span = 3.8;
      const index = Math.floor(time / span) % count;
      const blend = (time / span) % 1;
      const next = (index + 1) % count;
      const handoff = blend < 0.72 ? 0 : (blend - 0.72) / 0.28;
      slides.forEach((slide, i) => {
        let amount = 0;
        if (i === index) amount = 1 - handoff;
        if (i === next) amount = handoff;
        slide.setOpacity(master * amount);
      });
    },
  };
}
