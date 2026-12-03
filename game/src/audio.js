// Small sounds, synthesized live with WebAudio: no audio files, no network, and
// nothing to load. Every sound is a short oscillator blip; the context is created
// on the first user gesture, so a headless screenshot run stays silent.

let ctx = null;
let muted = false;

/** Create the audio context on demand; safe to call before any gesture. */
export function ensureAudio() {
  if (ctx || typeof window === 'undefined') return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  } catch {
    ctx = null;
  }
}

export function setMuted(value) {
  muted = value;
}

/** Play one named blip: build, chop, click, join, leave, storm, wolf, season, gameover. */
export function playSound(name) {
  if (muted || !ctx) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const notes = {
      click: [[660, 0.05, 0.06]],
      build: [[392, 0.09, 0.12], [523, 0.09, 0.12], [659, 0.14, 0.14]],
      chop: [[220, 0.05, 0.08], [180, 0.05, 0.08]],
      join: [[523, 0.1, 0.1], [784, 0.16, 0.12]],
      leave: [[330, 0.14, 0.1], [247, 0.2, 0.1]],
      storm: [[110, 0.3, 0.12], [98, 0.3, 0.1]],
      wolf: [[196, 0.18, 0.1], [185, 0.24, 0.1]],
      season: [[440, 0.12, 0.1], [554, 0.12, 0.1], [659, 0.2, 0.12]],
      gameover: [[392, 0.2, 0.12], [311, 0.2, 0.12], [233, 0.4, 0.12]],
    }[name] || [[440, 0.06, 0.08]];
    for (const [freq, dur, vol] of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  } catch {
    // Sound is garnish: a failed blip never stops the game.
  }
}
