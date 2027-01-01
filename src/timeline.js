import gsap from "gsap";

export const SCENES = ["intro", "walk", "garden", "fireworks", "magic", "photo", "note"];

export function getBeats(walkDuration) {
  const walk = walkDuration;
  const clear = 1.4;
  const fireworks = 5;
  const finale = 2.6;
  const magic = 6.6;
  const photo = 2.4;
  const tClear = walk;
  const tFire = walk;
  const tFinale = tFire + fireworks;
  const tMagic = tFinale + finale;
  const tPhoto = tMagic + magic;
  const tNote = tPhoto + photo;
  return {
    walk, clear, fireworks, finale, magic, photo,
    tClear, tFire, tFinale, tMagic, tPhoto, tNote,
  };
}

export function createTimeline(rig, beats) {
  const tl = gsap.timeline({ paused: true });
  tl.addLabel("intro", 0);
  tl.addLabel("walk", 0);
  tl.fromTo(
    rig,
    { u: 0 },
    { u: 1, duration: beats.walk, ease: "none", immediateRender: false },
    0,
  );
  tl.addLabel("garden", beats.walk * 0.45);
  tl.fromTo(
    rig,
    { tilt: 0 },
    { tilt: 0.7, duration: beats.clear, ease: "power2.inOut", immediateRender: false },
    beats.tClear,
  );
  tl.addLabel("fireworks", beats.tFire);
  tl.to({}, { duration: beats.fireworks }, beats.tFire);
  tl.addLabel("finale", beats.tFinale);
  tl.to({}, { duration: beats.finale }, beats.tFinale);
  tl.addLabel("magic", beats.tMagic);
  tl.fromTo(
    rig,
    { tilt: 0.7 },
    { tilt: 0.14, duration: 1.8, ease: "power2.inOut", immediateRender: false },
    beats.tMagic,
  );
  tl.to({}, { duration: beats.magic }, beats.tMagic);
  tl.addLabel("photo", beats.tPhoto);
  tl.to({}, { duration: beats.photo }, beats.tPhoto);
  tl.addLabel("note", beats.tNote);
  tl.to({}, { duration: 0.4 }, beats.tNote);
  return tl;
}

export function readScene() {
  const value = new URLSearchParams(window.location.search).get("scene");
  return SCENES.includes(value) ? value : "intro";
}
