export function assetUrl(file) {
  if (!file) return "";
  const base = import.meta.env.BASE_URL || "./";
  return `${base}${String(file).replace(/^\//, "")}`;
}

export function prepareMusic(url) {
  if (!url) {
    return { audio: null, ready: Promise.resolve(), broken: () => true };
  }
  const audio = new Audio();
  audio.loop = true;
  audio.preload = "auto";
  audio.setAttribute("playsinline", "");
  let broken = false;
  const ready = new Promise((resolve) => {
    const finish = () => resolve();
    const timer = setTimeout(finish, 2000);
    audio.addEventListener("canplaythrough", () => {
      clearTimeout(timer);
      finish();
    }, { once: true });
    audio.addEventListener("error", () => {
      broken = true;
      clearTimeout(timer);
      finish();
    }, { once: true });
    audio.src = url;
  });
  return { audio, ready, broken: () => broken };
}

export function createUI(config) {
  const name = document.getElementById("her-name");
  const loader = document.getElementById("loader");
  const loaderText = document.getElementById("loader-text");
  const intro = document.getElementById("intro");
  const start = document.getElementById("start");
  const mute = document.getElementById("mute");
  const banner = document.getElementById("year-banner");
  const end = document.getElementById("end");
  const noteOpen = document.getElementById("note-open");
  const replay = document.getElementById("replay");
  const note = document.getElementById("note");
  const noteClose = document.getElementById("note-close");
  const noteTitle = document.getElementById("note-title");
  const noteBody = document.getElementById("note-body");

  name.textContent = config.herName;
  noteTitle.textContent = config.noteTitle;
  document.title = config.herName;

  let musicOn = false;
  let ending = false;
  let typing = false;
  let stick = true;
  const music = prepareMusic(assetUrl(config.music));

  noteBody.addEventListener("scroll", () => {
    stick = noteBody.scrollHeight - noteBody.scrollTop - noteBody.clientHeight < 28;
  });

  function typeNote() {
    if (typing) return;
    typing = true;
    const text = config.noteText || "";
    const step = text.length > 700 ? 3 : text.length > 320 ? 2 : 1;
    let index = 0;
    const timer = setInterval(() => {
      index = Math.min(text.length, index + step);
      noteBody.textContent = text.slice(0, index);
      if (stick) noteBody.scrollTop = noteBody.scrollHeight;
      if (index >= text.length) clearInterval(timer);
    }, 24);
  }

  function openNote() {
    note.hidden = false;
    typeNote();
  }

  function closeNote() {
    note.hidden = true;
  }

  async function startMusic() {
    if (!music.audio || music.broken()) return false;
    try {
      await music.audio.play();
      musicOn = true;
      mute.textContent = "Mute";
      return true;
    } catch {
      musicOn = false;
      mute.textContent = "Sound";
      return false;
    }
  }

  mute.addEventListener("click", async () => {
    if (!music.audio || music.broken()) return;
    if (musicOn) {
      music.audio.pause();
      musicOn = false;
      mute.textContent = "Sound";
      return;
    }
    await startMusic();
  });

  noteOpen.addEventListener("click", () => {
    if (note.hidden) openNote();
    else closeNote();
  });
  noteClose.addEventListener("click", closeNote);

  return {
    musicReady: music.ready,
    onStart(handler) { start.addEventListener("click", handler); },
    onReplay(handler) { replay.addEventListener("click", handler); },
    fail(message) { loaderText.textContent = message; },
    hideLoader() {
      loader.classList.add("out");
      setTimeout(() => { loader.hidden = true; }, 720);
    },
    hideIntro(immediate) {
      if (immediate) {
        intro.hidden = true;
        return;
      }
      intro.classList.add("out");
      setTimeout(() => { intro.hidden = true; }, 720);
    },
    showMute() { mute.hidden = false; },
    setGreeting(opacity) {
      banner.hidden = opacity <= 0.02;
      banner.style.opacity = String(opacity);
    },
    setEnding(on) {
      if (on === ending) return;
      ending = on;
      end.hidden = !on;
      if (!on) closeNote();
    },
    closeNote,
    startMusic,
    pauseMusic() {
      if (musicOn && music.audio) music.audio.pause();
    },
    resumeMusic() {
      if (musicOn && music.audio) music.audio.play().catch(() => {});
    },
    restartMusic() {
      if (!music.audio || music.broken()) return;
      music.audio.currentTime = 0;
      startMusic();
    },
  };
}
