// Zero-G Kickoff — audio.js: every sound is synthesized with WebAudio.
// One clear job: bleeps, whistles, horns and crowd noise from oscillators and
// filtered noise. No audio files, no network, and silence until the player
// interacts, so a headless screenshot run stays quiet.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let cheerNodes = null;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, filterFreq, type = 'bandpass') {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime;
    const len = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(c.destination);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    // A kick: a short low thump that drops in pitch.
    kick() { tone(180, 0.12, 'sine', 0.5, 60); noise(0.06, 0.25, 900, 'lowpass'); },
    // A pass: a lighter click, higher than a kick.
    pass() { tone(420, 0.07, 'triangle', 0.3, 300); },
    // A boost pad: a rising sweep.
    boost() { tone(220, 0.35, 'sawtooth', 0.22, 880); },
    // A bounce off the energy shield: a soft metallic ping.
    shield() { tone(980, 0.09, 'sine', 0.16, 700); },
    // The referee's whistle: two quick blasts, or one long one at full time.
    whistle(long) {
      const c = ensure();
      if (!c || muted) return;
      const blow = (start, len) => {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = 'square';
        osc.frequency.value = 2350;
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.14, start + 0.02);
        g.gain.setValueAtTime(0.14, start + len - 0.03);
        g.gain.linearRampToValueAtTime(0.0001, start + len);
        osc.connect(g).connect(c.destination);
        osc.start(start);
        osc.stop(start + len + 0.02);
      };
      const t = c.currentTime;
      if (long) { blow(t, 0.7); blow(t + 0.85, 0.7); blow(t + 1.7, 1.1); }
      else { blow(t, 0.22); blow(t + 0.3, 0.35); }
    },
    // A goal: the air horn plus a rising crowd swell.
    goalHorn() {
      tone(220, 0.9, 'sawtooth', 0.3, 220);
      tone(277, 0.9, 'sawtooth', 0.22, 277);
      tone(330, 0.9, 'sawtooth', 0.22, 330);
      this.cheer(1.6);
    },
    // Crowd noise that swells, then fades. startCheer loops it softly.
    cheer(dur = 1.2) { noise(dur, 0.35, 700); },
    startCheer() {
      const c = ensure();
      if (!c || muted || cheerNodes) return;
      const len = c.sampleRate * 2;
      const buffer = c.createBuffer(1, len, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
      const src = c.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 600;
      const g = c.createGain();
      g.gain.value = 0.05;
      src.connect(filter).connect(g).connect(c.destination);
      src.start();
      cheerNodes = { src, g };
    },
    stopCheer() {
      if (!cheerNodes) return;
      try { cheerNodes.src.stop(); } catch { /* already stopped */ }
      cheerNodes = null;
    },
  };
}
