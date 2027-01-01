import "./style.css";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { config } from "./config.js";
import { getQuality } from "./quality.js";
import { createTimeline, getBeats, readScene } from "./timeline.js";
import { assetUrl, createUI } from "./ui.js";
import { createCurve, createPath, createWalk } from "./world/path.js";
import { createSky } from "./world/sky.js";
import { createGarden } from "./world/garden.js";
import { createFireworks } from "./world/fireworks.js";
import { createHeart } from "./world/heart.js";
import { createAlbum, loadPhoto } from "./world/photo.js";

const photoUrls = Object.values(import.meta.glob(
  "./photos/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}",
  { eager: true, query: "?url", import: "default" },
));

const canvas = document.getElementById("c");
const ui = createUI(config);
const sceneName = readScene();
const quality = getQuality();
const beats = getBeats(config.walkDuration);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: quality.antialias,
  alpha: false,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(quality.pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(quality.fov, window.innerWidth / window.innerHeight, 0.08, 220);

const composer = new EffectComposer(renderer);
if (!quality.phone) {
  composer.renderTarget1.samples = 2;
  composer.renderTarget2.samples = 2;
}
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.28, 0.42, 0.86);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const curve = createCurve();
const sky = createSky(scene, quality);
createPath(scene, curve, quality);
const walk = createWalk(curve, camera, config.walkDuration);
walk.bind(canvas);
const garden = createGarden(scene, curve, quality);
const fireworks = createFireworks(scene, curve, quality);
const heart = createHeart(scene, curve, garden.heads, quality);

const clock = new THREE.Clock();
const timeline = createTimeline(walk.rig, beats);
let storyWasPlaying = false;
let photo = null;

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.setSize(width, height, false);
  composer.setSize(width, height);
  heart.frame(camera);
}

function loop() {
  requestAnimationFrame(loop);
  if (document.hidden) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  walk.update(dt);
  sky.update(elapsed);
  garden.update(elapsed);
  const time = timeline.time();
  fireworks.sync(time, beats);
  heart.sync(time, beats, elapsed);
  if (photo) {
    const fade = THREE.MathUtils.clamp((time - beats.tPhoto) / beats.photo, 0, 1);
    photo.setOpacity(fade * fade * (3 - 2 * fade), elapsed);
  }
  const greetStart = beats.tFinale;
  const greetEnd = beats.tFinale + beats.finale;
  let greet = 0;
  if (time >= greetStart && time <= greetEnd) {
    const fadeIn = Math.min(1, (time - greetStart) / 0.28);
    const fadeOut = Math.min(1, (greetEnd - time) / 0.45);
    greet = Math.min(fadeIn, fadeOut);
  }
  ui.setGreeting(greet);
  ui.setEnding(time >= beats.tNote - 0.05);
  composer.render();
}

window.addEventListener("resize", resize);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    storyWasPlaying = timeline.isActive();
    timeline.pause();
    ui.pauseMusic();
    return;
  }
  clock.getDelta();
  if (storyWasPlaying) timeline.resume();
  ui.resumeMusic();
});

ui.onStart(() => {
  ui.hideIntro(false);
  ui.showMute();
  ui.startMusic();
  timeline.play(0);
});

ui.onReplay(() => {
  ui.closeNote();
  ui.restartMusic();
  timeline.restart();
});

function bootScene() {
  if (sceneName === "intro") return;
  ui.hideIntro(true);
  ui.showMute();
  if (sceneName === "garden") {
    timeline.seek("garden");
    timeline.pause();
  } else {
    timeline.play(sceneName === "walk" ? "walk" : sceneName);
  }
  const unlock = () => {
    ui.startMusic();
    window.removeEventListener("pointerdown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
}

async function boot() {
  try {
    const urls = photoUrls.length ? photoUrls : (config.photo ? [assetUrl(config.photo)] : []);
    const [images] = await Promise.all([
      Promise.all(urls.map((url) => loadPhoto(url))),
      ui.musicReady,
      new Promise((resolve) => { setTimeout(resolve, 450); }),
    ]);
    photo = createAlbum(images.filter(Boolean), heart.layout);
    photo.meshes.forEach((mesh) => heart.group.add(mesh));
    resize();
    await renderer.compileAsync(scene, camera);
    ui.hideLoader();
    bootScene();
    clock.getDelta();
    requestAnimationFrame(loop);
  } catch (error) {
    console.error(error);
    ui.fail("This surprise needs WebGL.");
  }
}

boot();
