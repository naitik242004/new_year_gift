export function getQuality() {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const narrow = Math.min(window.innerWidth, window.innerHeight) <= 820;
  const phone = narrow || (coarse && window.innerWidth < 1100);
  const dprCap = phone ? 1.5 : 2;
  return {
    phone,
    pixelRatio: Math.min(window.devicePixelRatio || 1, dprCap),
    bloomScale: phone ? 0.5 : 0.7,
    fov: phone ? 68 : 58,
    sunflowers: phone ? 24 : 48,
    roses: phone ? 24 : 48,
    tulips: phone ? 24 : 48,
    grass: phone ? 1200 : 2400,
    fireflies: phone ? 50 : 100,
    petals: phone ? 120 : 240,
    lanternLights: phone ? 6 : 10,
    stars: phone ? 700 : 1400,
    heartPoints: phone ? 900 : 1700,
    fireworkScale: phone ? 0.55 : 1,
    antialias: !phone,
  };
}
