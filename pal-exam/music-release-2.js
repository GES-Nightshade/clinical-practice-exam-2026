(() => {
  "use strict";

  const settings = window.__EXAM_SETTINGS__ || {};
  const storageKey = "pal_exam_music_v1";
  const button = document.querySelector("#music-toggle");
  const label = document.querySelector("#music-toggle-label");

  let context = null;
  let master = null;
  let timer = null;
  let step = 0;
  let nextNoteTime = 0;
  let enabled = false;
  let trackAudio = null;
  const trackCache = new Map();
  let playlist = [];
  let trackIndex = 0;
  let currentTrack = "";
  let mode = "idle";
  let enabling = null;
  let lastPreference = readPreference() || "on";
  const blobPlaylist = new Map();

  const scale = [293.66, 349.23, 392, 440, 523.25, 587.33, 698.46, 783.99];
  const melody = [
    5, 4, 3, -1, 2, 3, 4, -1,
    3, 2, 1, 2, 3, -1, 4, 3,
    2, 3, 4, 5, 4, 3, 2, -1,
    1, 2, 3, 2, 1, -1, 0, -1,
  ];

  function readPreference() {
    try {
      return localStorage.getItem(storageKey);
    } catch (error) {
      return null;
    }
  }

  function writePreference(value) {
    lastPreference = value;
    try {
      localStorage.setItem(storageKey, value);
    } catch (error) {
      console.warn("Music preference unavailable", error);
    }
  }

  function updateButton() {
    if (!button || !label) return;
    button.setAttribute("aria-pressed", String(enabled));
    button.classList.toggle("is-playing", enabled);
    label.textContent = enabled ? "关闭仙乐" : "开启仙乐";
  }

  function ensureContext() {
    if (context) return context;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error("Web Audio is unavailable");
    context = new AudioContextClass();
    master = context.createGain();
    master.gain.value = 0.18;
    master.connect(context.destination);
    return context;
  }

  function playTone(frequency, startAt, duration, type, volume, pan = 0) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const panner = context.createStereoPanner?.() || null;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startAt);
    envelope.gain.setValueAtTime(0.0001, startAt);
    envelope.gain.exponentialRampToValueAtTime(Math.max(volume, 0.0002), startAt + 0.06);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(envelope);
    if (panner) {
      panner.pan.value = pan;
      envelope.connect(panner);
      panner.connect(master);
    } else {
      envelope.connect(master);
    }
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.08);
  }

  function scheduleNote(at) {
    const noteIndex = melody[step % melody.length];
    if (noteIndex >= scale.length) return;

    if (noteIndex >= 0) {
      const frequency = scale[noteIndex];
      playTone(frequency, at, 1.55, "triangle", 0.055, -0.18);
      playTone(frequency * 2, at + 0.018, 1.05, "sine", 0.018, 0.22);
    }

    if (step % 8 === 0) {
      playTone(scale[0] / 2, at, 4.4, "sine", 0.035, -0.08);
      playTone(scale[2] / 2, at + 0.12, 4.1, "sine", 0.022, 0.12);
    }

    if (step % 4 === 2) {
      playTone(scale[(noteIndex + 3 + scale.length) % scale.length], at + 0.31, 0.72, "sine", 0.014, 0.35);
    }
  }

  function scheduleSynth() {
    if (!context || !enabled) return;
    while (nextNoteTime < context.currentTime + 1.1) {
      scheduleNote(nextNoteTime);
      nextNoteTime += 0.72;
      step += 1;
    }
  }

  async function startSynth() {
    ensureContext();
    await Promise.race([
      context.resume(),
      new Promise((resolve) => window.setTimeout(resolve, 350)),
    ]);
    mode = "synth";
    currentTrack = "";
    if (master) master.gain.setTargetAtTime(0.18, context.currentTime, 0.1);
    step = 0;
    nextNoteTime = context.currentTime + 0.08;
    scheduleSynth();
    window.clearInterval(timer);
    timer = window.setInterval(scheduleSynth, 260);
  }

  function dataUrlToBlobUrl(dataUrl) {
    if (blobPlaylist.has(dataUrl)) return blobPlaylist.get(dataUrl);
    const comma = dataUrl.indexOf(",");
    if (comma < 0) return dataUrl;
    const mimeMatch = dataUrl.slice(0, comma).match(/^data:([^;,]+)/i);
    const binary = atob(dataUrl.slice(comma + 1));
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    const blobUrl = URL.createObjectURL(
      new Blob([bytes], { type: mimeMatch?.[1] || "audio/mpeg" }),
    );
    blobPlaylist.set(dataUrl, blobUrl);
    return blobUrl;
  }

  function configuredPlaylist() {
    if (Array.isArray(window.__PAL_MUSIC_DATA__) && window.__PAL_MUSIC_DATA__.length) {
      return window.__PAL_MUSIC_DATA__
        .map((track) => track?.url)
        .filter((url) => typeof url === "string" && url)
        .map((url) => (url.startsWith("data:") ? dataUrlToBlobUrl(url) : url));
    }
    const candidates = [];
    if (typeof settings.musicUrl === "string" && settings.musicUrl.trim()) {
      candidates.push(settings.musicUrl.trim());
    }
    if (Array.isArray(settings.musicUrls)) {
      for (const value of settings.musicUrls) {
        if (typeof value === "string" && value.trim()) candidates.push(value.trim());
      }
    }
    return [...new Set(candidates)];
  }

  function getCachedTrack(musicUrl) {
    let audio = trackCache.get(musicUrl);
    if (!audio) {
      audio = new Audio(musicUrl);
      audio.preload = "auto";
      audio.volume = 0.38;
      audio.load();
      trackCache.set(musicUrl, audio);
    }
    return audio;
  }

  function preloadTrack(musicUrl) {
    if (!musicUrl || trackCache.has(musicUrl)) return;
    getCachedTrack(musicUrl);
  }

  function preloadNextTrack(currentIndex) {
    if (playlist.length < 2) return;
    const nextIndex = (currentIndex + 1) % playlist.length;
    preloadTrack(playlist[nextIndex]);
  }

  function waitForBufferedAudio(audio, timeoutMs = 8000) {
    return new Promise((resolve) => {
      if (audio.readyState >= 3) {
        resolve();
        return;
      }

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        audio.removeEventListener("canplay", finish);
        audio.removeEventListener("canplaythrough", finish);
        audio.removeEventListener("error", finish);
        resolve();
      };
      const timer = window.setTimeout(finish, timeoutMs);
      audio.addEventListener("canplay", finish);
      audio.addEventListener("canplaythrough", finish);
      audio.addEventListener("error", finish, { once: true });
    });
  }

  async function tryTrackAt(index) {
    const musicUrl = playlist[index];
    if (!musicUrl) return false;
    try {
      if (trackAudio && trackAudio !== trackCache.get(musicUrl)) {
        trackAudio.pause();
      }
      trackAudio = getCachedTrack(musicUrl);
      trackAudio.loop = playlist.length === 1;
      trackAudio.addEventListener(
        "ended",
        () => {
          if (!enabled || playlist.length < 2) return;
          trackIndex = (trackIndex + 1) % playlist.length;
          tryTrackAt(trackIndex).catch(() => startSynth());
        },
        { once: true },
      );
      await waitForBufferedAudio(trackAudio, 8000);
      trackAudio.currentTime = 0;
      await Promise.race([
        trackAudio.play(),
        new Promise((resolve, reject) => {
          window.setTimeout(() => {
            if (mode === "track") {
              resolve();
              return;
            }
            trackAudio?.pause();
            reject(new Error("Track startup timed out"));
          }, 10000);
        }),
      ]);
      mode = "track";
      currentTrack = musicUrl;
      window.setTimeout(() => preloadNextTrack(index), 1200);
      return true;
    } catch (error) {
      return false;
    }
  }

  async function startConfiguredTrack() {
    playlist = configuredPlaylist();
    if (!playlist.length) return false;
    for (let index = 0; index < playlist.length; index += 1) {
      trackIndex = index;
      if (await tryTrackAt(index)) return true;
    }
    trackAudio = null;
    console.warn("Configured tracks unavailable; using original ambient music");
    return false;
  }

  function enable({ persist = true } = {}) {
    if (enabled) return true;
    if (enabling) return enabling;
    enabling = (async () => {
      try {
        const usesTrack = await startConfiguredTrack();
        if (!usesTrack) await startSynth();
        enabled = true;
        if (persist) writePreference("on");
        updateButton();
        return true;
      } catch (error) {
        console.warn("Background music unavailable", error);
        enabled = false;
        updateButton();
        return false;
      } finally {
        enabling = null;
      }
    })();
    return enabling;
  }

  function disable({ persist = true } = {}) {
    enabled = false;
    window.clearInterval(timer);
    timer = null;
    if (trackAudio) {
      trackAudio.pause();
    }
    if (context && master) {
      master.gain.setTargetAtTime(0.0001, context.currentTime, 0.08);
    }
    mode = "idle";
    currentTrack = "";
    if (persist) writePreference("off");
    updateButton();
  }

  function toggle() {
    if (enabled) disable();
    else enable();
  }

  function enableForExam() {
    if (lastPreference === "off") return false;
    return enable();
  }

  button?.addEventListener("click", toggle);

  if (lastPreference === "on") {
    const startAfterInteraction = (event) => {
      if (event.target instanceof Element && event.target.closest("#music-toggle")) return;
      enable({ persist: false });
    };
    window.addEventListener("pointerdown", startAfterInteraction, { once: true, passive: true });
    window.addEventListener("keydown", startAfterInteraction, { once: true });
  }

  window.PalMusic = Object.freeze({
    enable,
    enableForExam,
    disable,
    toggle,
    isEnabled: () => enabled,
    getState: () => ({ enabled, mode, currentTrack, playlist: [...playlist] }),
  });

  updateButton();
})();
