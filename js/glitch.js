// KAY1997 - Glitch Effects Engine
const GlitchEngine = (() => {
  let phase = 0;
  let glitchInterval = null;
  let corruptInterval = null;

  function setPhase(p) {
    phase = p;
    clearInterval(glitchInterval);
    clearInterval(corruptInterval);

    if (p >= 2) startPassiveGlitches(p);
    if (p >= 3) startTextCorruption();
  }

  // Screen glitch lines - идут по всему экрану
  function shake(level = 'light') {
    // Теперь это не тряска окон а глитч-линии по экрану
    const count = level === 'light' ? 2 : level === 'medium' ? 4 : 7;
    spawnGlitchLines(count);
    AudioEngine.playGlitch(level === 'light' ? 1 : level === 'medium' ? 2 : 3);
  }

  function spawnGlitchLines(count = 3) {
    const container = document.getElementById('glitch-lines');
    if (!container) return;
    container.innerHTML = '';
    container.classList.add('active');

    for (let i = 0; i < count; i++) {
      const line = document.createElement('div');
      line.className = i % 2 === 0 ? 'gline' : 'gline gline-cyan';
      line.style.top = (10 + Math.random() * 80) + '%';
      line.style.animationDelay = (Math.random() * 0.1) + 's';
      line.style.width = (40 + Math.random() * 60) + '%';
      line.style.left = (Math.random() * 30) + '%';
      container.appendChild(line);
    }

    // Хроматическая аберрация одновременно
    const chroma = document.getElementById('chromatic-overlay');
    if (chroma) {
      chroma.classList.add('active');
      setTimeout(() => chroma.classList.remove('active'), 300);
    }

    setTimeout(() => {
      container.classList.remove('active');
      container.innerHTML = '';
    }, 400);
  }

  // Chromatic aberration / screen tear
  function screenTear(duration = 300) {
    const overlay = document.getElementById('glitch-overlay');
    if (!overlay) return;
    overlay.classList.add('active');
    setTimeout(() => overlay.classList.remove('active'), duration);
  }

  // Red flash
  function redFlash(opacity = 0.15) {
    const flash = document.getElementById('red-flash');
    if (!flash) return;
    flash.style.opacity = opacity;
    flash.style.transition = 'opacity 0.05s';
    setTimeout(() => {
      flash.style.opacity = 0;
      flash.style.transition = 'opacity 0.3s';
    }, 80);
  }

  // Text corruption - randomly replace chars
  function corruptText(element, duration = 500) {
    if (!element) return;
    const original = element.textContent;
    const chars = '!@#$%^&*░▒▓█▄▀■□▪▫◘◙☺☻♦♣♠♥';
    let iterations = 0;
    const maxIter = Math.floor(duration / 50);

    const interval = setInterval(() => {
      element.textContent = original.split('').map((char, i) => {
        if (Math.random() < 0.15 && char !== ' ') {
          return chars[Math.floor(Math.random() * chars.length)];
        }
        return char;
      }).join('');

      iterations++;
      if (iterations >= maxIter) {
        clearInterval(interval);
        element.textContent = original;
      }
    }, 50);
  }

  // Glitch a specific message
  function glitchMessage(msgEl) {
    if (!msgEl) return;
    msgEl.classList.add('corrupt');
    screenTear(200);
    redFlash(0.1);
    setTimeout(() => msgEl.classList.remove('corrupt'), 300);
  }

  // Phase-based passive glitches
  function startPassiveGlitches(p) {
    const intervals = { 2: 12000, 3: 6000, 4: 3000 };
    const interval = intervals[p] || 8000;

    glitchInterval = setInterval(() => {
      const roll = Math.random();
      if (p === 2) {
        if (roll < 0.4) screenTear(150);
        else if (roll < 0.7) redFlash(0.08);
        else shake('light');
      } else if (p === 3) {
        if (roll < 0.3) { shake('medium'); screenTear(300); }
        else if (roll < 0.6) redFlash(0.15);
        else { screenTear(200); redFlash(0.1); }

        // Corrupt random chat message
        const msgs = document.querySelectorAll('.msg-kay');
        if (msgs.length > 0) {
          const randomMsg = msgs[Math.floor(Math.random() * msgs.length)];
          glitchMessage(randomMsg);
        }
      } else if (p >= 4) {
        shake('heavy');
        screenTear(400);
        redFlash(0.2);
        document.getElementById('static-noise')?.classList.add('active');
      }
    }, interval + Math.random() * interval * 0.5);
  }

  // Continuous text corruption in phase 3+
  function startTextCorruption() {
    corruptInterval = setInterval(() => {
      const timerEl = document.getElementById('timer-display');
      if (timerEl && Math.random() < 0.3) {
        corruptText(timerEl, 200);
      }
    }, 8000);
  }

  // Big glitch burst - for key moments
  function bigBurst() {
    spawnGlitchLines(8);
    screenTear(600);
    redFlash(0.25);
    AudioEngine.playGlitch(3);

    setTimeout(() => { spawnGlitchLines(5); screenTear(300); redFlash(0.15); }, 200);
    setTimeout(() => { spawnGlitchLines(3); }, 400);
    setTimeout(() => { screenTear(200); }, 600);
  }

  // Phase 3 window corruption
  function corruptWindows() {
    document.querySelectorAll('.win98-window').forEach(w => {
      w.classList.add('phase3-border');
    });
    document.getElementById('static-noise')?.classList.add('active');
  }

  // Notification glitch - when ghost panel gets message
  function notifGlitch() {
    screenTear(100);
    redFlash(0.05);
    AudioEngine.playPing();
  }

  return { setPhase, shake, screenTear, redFlash, corruptText, glitchMessage, bigBurst, corruptWindows, notifGlitch };
})();
