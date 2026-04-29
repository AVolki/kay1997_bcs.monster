// KAY1997 - Audio Engine
const AudioEngine = (() => {
  let ctx = null;
  let masterGain = null;
  let ambienceNode = null;
  let currentPhase = 0;

  function init() {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.6, ctx.currentTime);
      masterGain.connect(ctx.destination);
    } catch(e) {
      console.log('Audio not available');
    }
  }

  function resume() {
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  // White noise generator
  function createNoise(duration = 2, volume = 0.05, freq = null) {
    if (!ctx) return;
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);

    if (freq) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = 0.5;
      source.connect(filter);
      filter.connect(gain);
    } else {
      source.connect(gain);
    }

    gain.connect(masterGain);
    source.start();
    return { source, gain };
  }

  // Dial-up modem sound
  function playDialup() {
    if (!ctx) return;
    resume();
    const times = [0, 0.3, 0.8, 1.2, 1.8, 2.3, 2.9];
    const freqs = [1100, 2100, 1300, 2400, 980, 1760, 2200];

    times.forEach((t, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freqs[i];
      osc.type = 'sine';
      gain.gain.setValueAtTime(0, ctx.currentTime + t);
      gain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + t + 0.05);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + t + 0.25);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.3);
    });

    // Static bursts
    createNoise(0.1, 0.08, 1400);
    setTimeout(() => createNoise(0.15, 0.1, 1800), 600);
    setTimeout(() => createNoise(0.2, 0.12, 900), 1500);
  }

  // ICQ-style notification ping
  function playPing() {
    if (!ctx) return;
    resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(1100, ctx.currentTime + 0.1);
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  }

  // Low dread hum - background ambience
  function startAmbience(phase) {
    if (!ctx) return;
    resume();
    stopAmbience();
    currentPhase = phase;

    const freqMap = { 1: 40, 2: 35, 3: 28, 4: 20 };
    const volMap = { 1: 0.03, 2: 0.06, 3: 0.1, 4: 0.15 };

    ambienceNode = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    ambienceNode.frequency.value = freqMap[phase] || 40;
    ambienceNode.type = 'sawtooth';

    filter.type = 'lowpass';
    filter.frequency.value = 200;

    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(volMap[phase] || 0.03, ctx.currentTime + 2);

    ambienceNode.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    ambienceNode.start();

    // Subtle random crackles
    if (phase >= 2) {
      startCrackles(phase);
    }
  }

  let crackleInterval = null;
  function startCrackles(phase) {
    const interval = phase === 2 ? 8000 : phase === 3 ? 4000 : 2000;
    crackleInterval = setInterval(() => {
      createNoise(0.05, 0.04 * phase, 600 + Math.random() * 400);
    }, interval + Math.random() * interval);
  }

  function stopAmbience() {
    if (ambienceNode) {
      try { ambienceNode.stop(); } catch(e){}
      ambienceNode = null;
    }
    if (crackleInterval) {
      clearInterval(crackleInterval);
      crackleInterval = null;
    }
  }

  // Glitch sound burst
  function playGlitch(intensity = 1) {
    if (!ctx) return;
    resume();
    const vol = 0.05 * intensity;
    createNoise(0.1 * intensity, vol, 800);
    setTimeout(() => createNoise(0.05, vol * 0.5, 1600), 50);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(200 * intensity, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.1);
    osc.type = 'square';
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  }

  // Heartbeat for phase 4
  function playHeartbeat() {
    if (!ctx) return;
    resume();
    [0, 0.15].forEach(t => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 60;
      osc.type = 'sine';
      gain.gain.setValueAtTime(0, ctx.currentTime + t);
      gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.25);
    });
  }

  // Screamer sound - loud burst
  function playScreamer() {
    if (!ctx) return;
    resume();
    masterGain.gain.setValueAtTime(1.0, ctx.currentTime);
    createNoise(2, 0.4);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 1.5);
    osc.type = 'sawtooth';
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 2);
  }

  // Message type sound
  function playType() {
    if (!ctx) return;
    resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 300 + Math.random() * 100;
    osc.type = 'square';
    gain.gain.setValueAtTime(0.02, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  }

  return { init, resume, playDialup, playPing, startAmbience, stopAmbience, playGlitch, playHeartbeat, playScreamer, playType };
})();
