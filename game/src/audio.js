// Aurora Courier — synthesised sound, no audio files.
// One job: engine hum, wind and ring chimes from WebAudio oscillators,
// started on the first player gesture and silent until then.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    windGain: null,
    windSrc: null,
    muted: false,
    started: false,
  };

  audio.start = function start() {
    if (audio.started) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.ctx.destination);

      // Engine: two detuned saws through a lowpass, pitch follows RPM.
      audio.engineOsc = audio.ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc.frequency.value = 62;
      audio.engineOsc2 = audio.ctx.createOscillator();
      audio.engineOsc2.type = 'sawtooth';
      audio.engineOsc2.frequency.value = 93;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0.0;
      audio.engineOsc.connect(filter);
      audio.engineOsc2.connect(filter);
      filter.connect(audio.engineGain);
      audio.engineGain.connect(audio.master);
      audio.engineOsc.start();
      audio.engineOsc2.start();

      // Wind: looped filtered noise, gain follows airspeed.
      const len = audio.ctx.sampleRate * 2;
      const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      audio.windSrc = audio.ctx.createBufferSource();
      audio.windSrc.buffer = buf;
      audio.windSrc.loop = true;
      const windFilter = audio.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windFilter.Q.value = 0.6;
      audio.windGain = audio.ctx.createGain();
      audio.windGain.gain.value = 0.0;
      audio.windSrc.connect(windFilter);
      windFilter.connect(audio.windGain);
      audio.windGain.connect(audio.master);
      audio.windSrc.start();

      audio.started = true;
    } catch (e) {
      // No audio on this machine: the game plays silent, never crashes.
      audio.started = false;
    }
  };

  audio.update = function update(plane) {
    if (!audio.started || !audio.ctx) return;
    const t = audio.ctx.currentTime;
    const rpm = 0.5 + plane.throttle * 0.9 + plane.speed / 220;
    audio.engineOsc.frequency.setTargetAtTime(58 * rpm, t, 0.1);
    audio.engineOsc2.frequency.setTargetAtTime(87 * rpm, t, 0.1);
    const flying = plane.state === 'flying' ? 1 : 0.25;
    audio.engineGain.gain.setTargetAtTime(0.05 * flying, t, 0.2);
    audio.windGain.gain.setTargetAtTime(0.028 * (plane.speed / 74) * flying, t, 0.2);
  };

  audio.ringChime = function ringChime(combo) {
    if (!audio.started || !audio.ctx) return;
    const base = 523.25 * Math.pow(1.0595, Math.min(combo, 12));
    [0, 4, 7].forEach((step, i) => {
      const osc = audio.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = base * Math.pow(1.0595, step);
      const g = audio.ctx.createGain();
      const t0 = audio.ctx.currentTime + i * 0.07;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
      osc.connect(g);
      g.connect(audio.master);
      osc.start(t0);
      osc.stop(t0 + 1);
    });
  };

  audio.thud = function thud() {
    if (!audio.started || !audio.ctx) return;
    const osc = audio.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, audio.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(38, audio.ctx.currentTime + 0.25);
    const g = audio.ctx.createGain();
    g.gain.setValueAtTime(0.4, audio.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.ctx.currentTime + 0.35);
    osc.connect(g);
    g.connect(audio.master);
    osc.start();
    osc.stop(audio.ctx.currentTime + 0.4);
  };

  // A short rising fanfare for a delivered mail run.
  audio.fanfare = function fanfare() {
    if (!audio.started || !audio.ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = audio.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = audio.ctx.createGain();
      const t0 = audio.ctx.currentTime + i * 0.12;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.2, t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7);
      osc.connect(g);
      g.connect(audio.master);
      osc.start(t0);
      osc.stop(t0 + 0.8);
    });
  };

  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
    return audio.muted;
  };

  // One short warning beep for low fuel and terrain calls.
  audio.beep = function beep(freq) {
    if (!audio.started || !audio.ctx) return;
    const osc = audio.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = freq || 880;
    const g = audio.ctx.createGain();
    const t0 = audio.ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.08, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
    osc.connect(g);
    g.connect(audio.master);
    osc.start(t0);
    osc.stop(t0 + 0.2);
  };

  return audio;
}
