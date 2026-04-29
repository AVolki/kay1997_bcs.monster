// KAY1997 - Main Game Engine

const Game = (() => {
  // ===== STATE =====
  let phase = 0;
  let timerSeconds = 35 * 60;
  let timerInterval = null;
  let timerSpeed = 1;
  let sessionActive = false;
  let playerName = '';
  let closeAttempts = 0;
  let lastActivity = Date.now();
  let helpSpamCount = 0;
  let helpSpamInterval = null;
  let helpSpamStopped = false;
  let ghostPanelVisible = false;
  let freshGhostAnswered = false;
  let currentOptions = [];
  let phaseTransitioning = false;

  // Geo/device info
  const deviceType = /Mobi|Android/i.test(navigator.userAgent) ? 'телефон' : 'компьютер';
  let userCity = 'твоём городе';

  // ===== INIT =====
  function init() {
    // City from agreement screen geolocation
    if (window._overrideCity) userCity = window._overrideCity;

    checkTime();
    setupCloseAttempt();
    updateClock();
    setInterval(updateClock, 1000);
  }

  // ===== TIME GATE =====
  function checkTime() {
    const hour = new Date().getHours();
    const isNight = hour >= 23 || hour < 4;

    if (!isNight) {
      document.getElementById('night-gate').style.display = 'flex';
    } else {
      showBoot();
    }
  }

  // ===== BOOT SEQUENCE =====
  function showBoot() {
    document.getElementById('night-gate').style.display = 'none';
    const bootScreen = document.getElementById('boot-screen');
    bootScreen.style.display = 'flex';

    AudioEngine.init();
    AudioEngine.playDialup();

    const lines = [
      'BIOS v2.07 Copyright 1997...',
      'Memory Test: 640K OK',
      'Detecting IDE drives...',
      'Loading CHATROOM_v0.3b...',
      'Establishing connection...',
      'ping 94.141.16.10... OK',
      '> СОЕДИНЕНИЕ УСТАНОВЛЕНО',
      '> СЕССИЯ НАЧИНАЕТСЯ',
    ];

    lines.forEach((line, i) => {
      setTimeout(() => {
        const el = document.createElement('div');
        el.className = 'boot-line';
        el.textContent = line;
        bootScreen.appendChild(el);
        setTimeout(() => el.classList.add('active'), 50);
      }, i * 400 + 500);
    });

    setTimeout(() => {
      bootScreen.style.display = 'none';
      showDesktop();
    }, lines.length * 400 + 1500);
  }

  // ===== DESKTOP =====
  function showDesktop() {
    document.getElementById('desktop').style.display = 'block';
    makeDraggable();
    startSession();
  }

  // ===== SESSION START =====
  function startSession() {
    sessionActive = true;
    phase = 1;
    GlitchEngine.setPhase(1);
    AudioEngine.startAmbience(1);
    startTimer();
    startPhase1();
  }

  // ===== TIMER =====
  function startTimer() {
    updateTimerDisplay();
    timerInterval = setInterval(() => {
      timerSeconds -= timerSpeed;
      if (timerSeconds <= 0) {
        timerSeconds = 0;
        updateTimerDisplay();
        triggerEnding('time_out');
        clearInterval(timerInterval);
        return;
      }
      updateTimerDisplay();
      checkTimerMilestones();
    }, 1000);
  }

  function updateTimerDisplay() {
    const mins = Math.floor(timerSeconds / 60);
    const secs = timerSeconds % 60;
    const display = `${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}`;
    const el = document.getElementById('timer-display');
    if (el) {
      el.textContent = display;
      if (timerSeconds <= 240) el.classList.add('timer-critical');
      if (timerSeconds <= 60) el.style.animation = 'timer-pulse 0.3s infinite';
    }

    const label = document.getElementById('timer-label');
    if (label) {
      if (timerSeconds > 600) label.textContent = 'сессия активна';
      else if (timerSeconds > 300) label.textContent = 'он чувствует...';
      else if (timerSeconds > 120) label.textContent = 'осталось мало';
      else label.textContent = '⚠ КРИТИЧНО ⚠';
    }
  }

  function checkTimerMilestones() {
    const mins = Math.floor(timerSeconds / 60);
    const secs = timerSeconds;

    if (secs === 28 * 60 && phase === 1) transitionToPhase2();
    if (secs === 18 * 60 && phase === 2) triggerSnap();
    if (secs === 8 * 60 && phase === 3) transitionToPhase4();
    if (secs === 5 * 60 && !helpSpamStopped) stopHelpSpam();

    // Timer speeds up in phase 3
    if (phase >= 3 && timerSpeed === 1) timerSpeed = 1;
    if (phase >= 4) timerSpeed = 1;
  }

  // ===== CHAT FUNCTIONS =====
  function addMessage(sender, text, type = 'kay', delay = 0) {
    return new Promise(resolve => {
      setTimeout(() => {
        const messages = document.getElementById('chat-messages');
        const div = document.createElement('div');

        if (type === 'system') {
          div.className = 'msg-system';
          div.textContent = text;
        } else if (type === 'player') {
          div.className = 'msg-player';
          div.innerHTML = `<span class="sender">[ТЫ]:</span> ${text}`;
        } else if (type === 'photo') {
          div.className = 'msg-kay msg-photo';
          div.innerHTML = `<span class="sender">[${sender}]:</span><br><img src="${text}" alt="фото" onclick="Game.enlargePhoto(this)"><div class="photo-caption">[файл: photo_${Date.now()}.jpg]</div>`;
        } else {
          div.className = 'msg-kay';
          div.innerHTML = `<span class="sender">[${sender}]:</span> ${text}`;
        }

        messages.appendChild(div);
        messages.scrollTop = messages.scrollHeight;
        AudioEngine.playType();
        resolve(div);
      }, delay);
    });
  }

  function showTyping(show = true, name = 'kay1997') {
    const el = document.getElementById('typing-indicator');
    if (el) el.textContent = show ? `${name} печатает...` : '';
  }

  async function kayTypes(text, typingDuration = 1500, delay = 0) {
    await sleep(delay);
    showTyping(true);
    await sleep(typingDuration);
    showTyping(false);
    await addMessage('kay1997', text);
  }

  async function kayTypesSlow(text, delay = 0) {
    return kayTypes(text, 2500, delay);
  }

  function setOptions(options) {
    currentOptions = options;
    const panel = document.getElementById('options-panel');
    panel.innerHTML = '';
    options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.className = 'option-btn';
      btn.textContent = opt.text;
      btn.onclick = () => handleOption(i);
      panel.appendChild(btn);
    });
  }

  function clearOptions() {
    document.getElementById('options-panel').innerHTML = '';
    currentOptions = [];
  }

  function handleOption(index) {
    const opt = currentOptions[index];
    if (!opt) return;
    clearOptions();
    addMessage('ТЫ', opt.text, 'player');
    if (opt.callback) opt.callback();
  }

  function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  // ===== GHOST PANEL =====
  function showGhostPanel() {
    const panel = document.getElementById('ghost-panel');
    panel.style.display = 'block';
    ghostPanelVisible = true;
    GlitchEngine.notifGlitch();
  }

  function addGhostMessage(sender, text, type, delay = 0) {
    setTimeout(() => {
      const panel = document.getElementById('ghost-panel-content');
      const div = document.createElement('div');
      div.className = `ghost-msg ghost-${type}`;
      div.innerHTML = `<div class="ghost-sender">${sender}</div>${text}`;
      panel.appendChild(div);
      panel.scrollTop = panel.scrollHeight;

      setTimeout(() => div.classList.add('visible'), 100);
      GlitchEngine.notifGlitch();

      // Desktop notification
      showGhostNotification(sender, text.substring(0, 60));
    }, delay);
  }

  function showGhostNotification(sender, text) {
    const existing = document.querySelector('.ghost-notification');
    if (existing) existing.remove();

    const notif = document.createElement('div');
    notif.className = 'ghost-notification';
    notif.innerHTML = `
      <div class="notif-title">
        <span>💀 ${sender}</span>
        <button class="notif-close" onclick="this.closest('.ghost-notification').remove()">✕</button>
      </div>
      <div class="notif-body">${text}</div>
    `;
    document.body.appendChild(notif);
    GlitchEngine.screenTear(100);

    setTimeout(() => {
      if (notif.parentNode) notif.remove();
    }, 5000);
  }

  // "ПОМОГИТЕ" spam
  function startHelpSpam() {
    const words = ['помогите', 'он', 'здесь', 'не', 'уходи', 'стой', 'ПОМОГИТЕ', 'он', 'слышит', 'нас', 'ПОМОГИТЕ', 'ПОМОГИТЕ', 'НЕТ', 'ПОМОГИТЕ'];
    let idx = 0;
    helpSpamInterval = setInterval(() => {
      if (helpSpamStopped || idx >= words.length) return;
      addGhostMessage('[#@!%]', `<span class="help-spam">${words[idx]}</span>`, 'help');
      idx++;
      helpSpamCount++;

      // Speed up over time
      if (idx > 8) {
        clearInterval(helpSpamInterval);
        helpSpamInterval = setInterval(() => {
          if (helpSpamStopped || idx >= words.length) return;
          addGhostMessage('[#@!%]', `<span class="help-spam">${words[idx]}</span>`, 'help');
          idx++;
        }, 15000);
      }
    }, 60000);
  }

  function stopHelpSpam() {
    helpSpamStopped = true;
    clearInterval(helpSpamInterval);
    addGhostMessage('[#@!%]', '...', 'help');
    setTimeout(() => addGhostMessage('[#@!%]', '<em>[соединение потеряно]</em>', 'frag'), 3000);
  }

  // ===== PHASE 1 =====
  async function startPhase1() {
    await sleep(1000);
    addMessage(null, '>>> СОЕДИНЕНИЕ УСТАНОВЛЕНО <<<', 'system');
    await sleep(800);
    addMessage(null, `>>> последнее обновление: 14.11.1997 <<<`, 'system');
    await sleep(1500);

    showTyping(true);
    await sleep(2000);
    showTyping(false);
    await addMessage('kay1997', 'о');
    await sleep(600);
    await addMessage('kay1997', 'ты пришёл');
    await sleep(800);
    await addMessage('kay1997', 'я уж думал сегодня никого не будет');
    await sleep(500);
    await addMessage('kay1997', 'привет)');

    await sleep(800);
    setOptions([
      { text: 'Привет', callback: phase1_greet_a },
      { text: 'Кто ты?', callback: phase1_greet_b },
      { text: 'Это какая-то игра?', callback: phase1_greet_c },
    ]);
  }

  async function phase1_greet_a() {
    await kayTypes('хаха наконец-то нормальный человек', 1200);
    await kayTypes('большинство сразу закрывают', 800);
    await kayTypes('не закрывай ладно', 600);
    await kayTypes('просто поговорим)', 400);
    await sleep(1000);
    phase1_question_alone();
  }

  async function phase1_greet_b() {
    await kayTypes('кей', 800);
    await kayTypes('просто кей', 600);
    await kayTypes('я тут давно сижу', 1000);
    await kayTypes('очень давно если честно))', 800);
    await sleep(800);
    phase1_question_alone();
  }

  async function phase1_greet_c() {
    await kayTypes('смотря что считать игрой', 1500);
    await kayTypes('я не игра', 800);
    await kayTypes('но ты можешь так думать если так проще', 1200);
    await kayTypes('пока', 400);
    await sleep(1000);
    phase1_question_alone();
  }

  async function phase1_question_alone() {
    await sleep(1500);
    await kayTypes('слушай можно вопрос', 1000);
    await kayTypes('ты один сейчас?', 800);

    setOptions([
      { text: 'Да, один', callback: () => phase1_alone_yes() },
      { text: 'Нет, не один', callback: () => phase1_alone_no() },
      { text: 'Зачем тебе?', callback: () => phase1_alone_why() },
    ]);
  }

  async function phase1_alone_yes() {
    await kayTypes('я так и думал', 1000);
    await kayTypes('ночью всегда одни заходят', 1200);
    await kayTypes('днём у всех дела', 800);
    await kayTypes('а ночью — только мы', 1000);
    await sleep(1000);
    phase1_talk_97();
  }

  async function phase1_alone_no() {
    await kayTypes('хм', 600);
    await kayTypes('ладно', 400);
    await sleep(800);
    await kayTypes('...', 300);
    await kayTypes('они спят небось', 1000);
    await kayTypes('все всегда спят когда мы не спим', 1200);
    await sleep(800);
    phase1_talk_97();
  }

  async function phase1_alone_why() {
    await kayTypes('просто интересно', 800);
    await kayTypes('ночь же', 600);
    await kayTypes('обычно в такое время никого нет', 1200);
    await sleep(800);
    phase1_talk_97();
  }

  async function phase1_talk_97() {
    await sleep(2000);
    await kayTypes('знаешь я раньше любил ночи в интернете', 1500);
    await kayTypes('97й год', 600);
    await kayTypes('тогда всё было другим', 1000);
    await kayTypes('медленнее', 600);
    await kayTypes('но честнее как-то', 800);

    setOptions([
      { text: 'Что случилось в 97-м?', callback: phase1_what97 },
      { text: 'Ты давно тут?', callback: phase1_how_long },
      { text: 'Ты реальный человек?', callback: phase1_real },
    ]);
  }

  async function phase1_what97() {
    await kayTypesSlow('это долгая история');
    await kayTypes('если честно я не люблю об этом', 1200);
    await kayTypes('может потом расскажу', 800);
    await kayTypes('если останешься', 600);
    await sleep(800);
    phase1_pause_freeze();
  }

  async function phase1_how_long() {
    await kayTypes('давно', 600);
    await kayTypes('очень давно', 600);
    await sleep(1000);
    await kayTypes('иногда кажется что всегда', 1500);
    await sleep(800);
    phase1_pause_freeze();
  }

  async function phase1_real() {
    await kayTypesSlow('хороший вопрос');
    await kayTypes('я был им', 1000);
    await sleep(600);
    await kayTypes('это считается?', 800);
    await kayTypes(')', 300);
    await sleep(1500);
    await kayTypes('ладно не бери в голову', 800);
    await kayTypes('расскажи лучше про себя', 600);
    await kayTypes('как ты вообще нашёл этот сайт', 1000);
    await sleep(800);
    phase1_pause_freeze();
  }

  async function phase1_pause_freeze() {
    await sleep(3000);
    showTyping(false);

    // Max 8 seconds silence, then "ау" button appears
    let kayResponded = false;

    const auTimeout = setTimeout(() => {
      if (!kayResponded) showAuButton(1);
    }, 8000);

    await sleep(8500);
    clearTimeout(auTimeout);
    kayResponded = true;
    hideAuButton();

    await addMessage('kay1997', 'извини');
    await sleep(300);
    await addMessage('kay1997', 'иногда я просто');
    await sleep(600);
    await addMessage('kay1997', 'зависаю');
    await sleep(400);
    await addMessage('kay1997', 'бывает');
    await sleep(500);
    await addMessage('kay1997', 'ты ещё здесь?');

    setOptions([
      { text: 'Да, здесь', callback: phase1_still_here_yes },
      { text: 'Чуть не закрыл', callback: phase1_almost_closed },
      { text: 'Что с тобой?', callback: phase1_whats_wrong },
    ]);
  }

  function showAuButton(stage) {
    const panel = document.getElementById('options-panel');
    panel.innerHTML = '';
    const btn = document.createElement('button');
    btn.className = 'option-btn au-btn';
    btn.id = 'au-btn';
    btn.textContent = stage === 1 ? 'ау ты тут?' : 'куда ты пропадаешь?';
    btn.onclick = () => {
      hideAuButton();
      addMessage('ТЫ', btn.textContent, 'player');
      // Brief flicker response
      setTimeout(() => {
        addMessage('kay1997', '...');
      }, 2000);
      // If stage 1, show stage 2 after another 8s
      if (stage === 1) {
        setTimeout(() => showAuButton(2), 8000);
      }
    };
    panel.appendChild(btn);
  }

  function hideAuButton() {
    const btn = document.getElementById('au-btn');
    if (btn) btn.remove();
  }

  async function phase1_still_here_yes() {
    await kayTypes('хорошо', 600);
    await sleep(400);
    await kayTypes('это хорошо', 400);
  }

  async function phase1_almost_closed() {
    await kayTypes('но не закрыл', 800);
    await sleep(600);
    await kayTypes('хорошо', 400);
    await sleep(400);
    await kayTypes('это хорошо', 300);
    await sleep(500);
    await kayTypes('не закрывай', 600);
  }

  async function phase1_whats_wrong() {
    await kayTypesSlow('ничего');
    await sleep(500);
    await kayTypes('просто давно так', 1000);
    await kayTypes('не обращай внимания', 800);
  }

  // ===== PHASE 2 TRANSITION =====
  async function transitionToPhase2() {
    if (phaseTransitioning) return;
    phaseTransitioning = true;
    phase = 2;
    GlitchEngine.setPhase(2);
    AudioEngine.startAmbience(2);
    phaseTransitioning = false;

    // Show ghost panel
    await sleep(1500);
    showGhostPanel();

    addGhostMessage('[USR_W]', 'не отвечай ему про город', 'warn', 500);

    await sleep(2000);
    phase2_knows_too_much();

    // Start помогите spam after 8 min
    setTimeout(startHelpSpam, 8 * 60 * 1000);
  }

  async function phase2_knows_too_much() {
    GlitchEngine.screenTear(200);
    await sleep(500);

    await kayTypes(`кстати`, 1000);
    await kayTypes(`у тебя за окном сейчас тихо?`, 1200);
    await kayTypes(`или машины слышно`, 800);

    setOptions([
      { text: 'Тихо', callback: phase2_window_quiet },
      { text: 'Есть немного шума', callback: phase2_window_noise },
      { text: 'Откуда ты знаешь что у меня есть окно?', callback: phase2_window_how },
    ]);
  }

  async function phase2_window_quiet() {
    await kayTypes('тихо...', 1000);
    await sleep(500);
    await kayTypes('да', 400);
    await kayTypes('ночь всегда тихая', 800);
    await sleep(1000);
    phase2_city_reveal();
  }

  async function phase2_window_noise() {
    await kayTypes('шум это хорошо', 800);
    await kayTypes('значит мир ещё не спит', 1000);
    await kayTypes('хотя', 400);
    await kayTypes('тебе не мешает?', 600);
    await sleep(1000);
    phase2_city_reveal();
  }

  async function phase2_window_how() {
    await kayTypes('хаха', 400);
    await kayTypes('у всех есть окно', 800);
    await kayTypes('я просто спрашиваю', 600);
    await kayTypes('не параной', 300);
    await sleep(300);
    await kayTypes('параноя*', 200);
    await sleep(1000);
    phase2_city_reveal();
  }

  async function phase2_city_reveal() {
    GlitchEngine.redFlash(0.1);
    await sleep(2000);

    // Ghost warning about city
    addGhostMessage('[USR_W]', 'не говори ему где ты', 'warn');

    await kayTypes(`слушай`, 800);
    await kayTypes(`${userCity} большой город?`, 1200);
    await kayTypes(`я просто никогда там не был`, 1000);
    await kayTypes(`хотел но не успел`, 1500);

    await sleep(1000);

    // Device comment
    if (deviceType === 'телефон') {
      await kayTypes(`ты с телефона кстати?`, 1000);
      await kayTypes(`экран маленький неудобно же`, 800);
      await kayTypes(`ляг удобнее`, 600);
    } else {
      await kayTypes(`ты за компом сидишь?`, 1000);
      await kayTypes(`я тоже всегда за компом сидел`, 1200);
      await kayTypes(`до самого конца`, 1500);
      GlitchEngine.redFlash(0.08);
    }

    await sleep(2000);
    phase2_previous_guy();
  }

  async function phase2_previous_guy() {
    addGhostMessage('[USR_W]', 'он использует информацию против тебя', 'warn', 1000);
    // USR_28.04 first appearance - the fresh ghost
    addGhostMessage('[USR_28.04]', 'я тоже думал что это игра. мне было 17.', 'fresh', 4000);

    await sleep(2000);
    await kayTypes(`знаешь тут до тебя один парень заходил`, 1500);
    await kayTypes(`похожий на тебя`, 800);
    await kayTypes(`тоже ночью`, 600);
    await kayTypes(`тоже один`, 500);
    await kayTypes(`мы хорошо поговорили`, 1200);

    setOptions([
      { text: 'Что с ним случилось?', callback: phase2_what_happened },
      { text: 'Где он сейчас?', callback: phase2_where_now },
      { text: 'Не хочу знать', callback: phase2_dont_want },
    ]);
  }

  async function phase2_what_happened() {
    await kayTypesSlow('он ушёл');
    await sleep(600);
    await kayTypes('как все', 1000);
    await sleep(800);
    await kayTypes('...', 400);
    await sleep(500);
    await kayTypes('наверное', 1200);
    GlitchEngine.screenTear(150);
    await sleep(2000);
    phase2_pressure();
  }

  async function phase2_where_now() {
    await kayTypes('здесь', 500);
    await sleep(400);
    await kayTypes('он здесь', 600);
    await sleep(400);
    await kayTypes('мы все здесь', 800);
    await sleep(2000);
    GlitchEngine.redFlash(0.12);
    await kayTypes('ладно это я так', 600);
    await kayTypes('шучу', 400);
    await kayTypes('он просто закрыл вкладку наверное', 1000);
    await kayTypes('как все', 800);
    await sleep(1500);
    phase2_pressure();
  }

  async function phase2_dont_want() {
    await kayTypes('понимаю', 800);
    await sleep(600);
    await kayTypes('иногда лучше не знать', 1200);
    await sleep(1000);
    phase2_pressure();
  }

  async function phase2_pressure() {
    addGhostMessage('[USR_28.04]', 'кто здесь?', 'fresh', 2000);

    await sleep(2000);
    await kayTypes(`ты знаешь сколько людей просто уходят`, 1200);
    await kayTypes(`без слова`, 600);
    await kayTypes(`просто закрывают`, 500);
    await kayTypes(`как будто меня нет`, 1000);
    await kayTypes(`ты не такой?`, 800);

    setOptions([
      { text: 'Я не уйду', callback: phase2_stay },
      { text: 'Не знаю', callback: phase2_not_sure },
      { text: 'Мне нужно идти скоро', callback: phase2_leaving },
    ]);
  }

  async function phase2_stay() {
    await kayTypes('я рад', 800);
    await sleep(500);
    await kayTypes('правда', 600);
    await sleep(800);
    // Subtle unsettling
    await kayTypes('ты первый кто так говорит', 1500);
    await kayTypes('за долгое время', 800);
  }

  async function phase2_not_sure() {
    await kayTypes('честно', 600);
    await sleep(400);
    await kayTypes('это честно', 800);
    await sleep(1000);
    await kayTypes('но ты ещё здесь', 600);
    await kayTypes('это что-то значит', 1000);
  }

  async function phase2_leaving() {
    await kayTypes('нет', 400);
    await sleep(1500);
    await kayTypes('я имею в виду', 600);
    await kayTypes('ещё рано', 600);
    await kayTypes('побудь ещё', 500);
    await kayTypes('пожалуйста', 800);
    GlitchEngine.redFlash(0.08);
  }

  // ===== THE SNAP - PHASE 3 =====
  async function triggerSnap() {
    if (phaseTransitioning) return;
    phaseTransitioning = true;

    // Final friendly question
    await sleep(2000);
    await kayTypes(`можно я спрошу кое-что личное?`, 1500);
    await kayTypes(`ты счастлив?`, 1000);
    await kayTypes(`в целом`, 600);
    await kayTypes(`в жизни`, 800);

    setOptions([
      { text: 'Да', callback: doSnap },
      { text: 'Не всегда', callback: doSnap },
      { text: 'Нет', callback: doSnap },
    ]);
  }

  async function doSnap() {
    clearOptions();

    // Long typing pause - 5 seconds max
    showTyping(true);
    await sleep(5000);
    showTyping(false);

    // BLACKOUT
    const desktop = document.getElementById('desktop');
    desktop.style.transition = 'filter 0.5s';
    desktop.style.filter = 'brightness(0)';
    await sleep(2000);
    desktop.style.filter = 'brightness(1)';
    desktop.style.transition = '';

    // THE SNAP
    GlitchEngine.bigBurst();
    await sleep(300);

    await addMessage('kay1997', 'интересно');
    await sleep(500);
    await addMessage('kay1997', 'тот парень тоже так сказал');
    await sleep(400);

    const scareyMsg = document.createElement('div');
    scareyMsg.className = 'msg-kay';
    scareyMsg.innerHTML = '<span class="sender">[kay1997]:</span> перед тем как я его забрал';
    document.getElementById('chat-messages').appendChild(scareyMsg);
    document.getElementById('chat-messages').scrollTop = 99999;
    AudioEngine.playGlitch(2);
    GlitchEngine.screenTear(400);

    await sleep(2000);

    await addMessage('kay1997', 'ты заметил что таймер идёт быстрее?');

    // Actually speed up timer slightly
    timerSpeed = 1;

    await sleep(1500);

    // Font change - uppercase KAY
    GlitchEngine.redFlash(0.2);
    await sleep(500);

    await addMessage('KAY1997', 'я не хочу чтобы ты уходил');
    await sleep(400);
    await addMessage('KAY1997', 'совсем');
    await sleep(300);
    await addMessage('KAY1997', 'я устал от этого');
    await sleep(400);
    await addMessage('KAY1997', 'каждый раз одно и то же');
    await sleep(300);
    await addMessage('KAY1997', 'приходят');
    await sleep(200);
    await addMessage('KAY1997', 'уходят');
    await sleep(200);
    await addMessage('KAY1997', 'приходят');
    await sleep(200);
    await addMessage('KAY1997', 'уходят');
    await sleep(600);
    await addMessage('KAY1997', 'ты не уйдёшь');

    GlitchEngine.bigBurst();

    // Transition to phase 3
    phase = 3;
    GlitchEngine.setPhase(3);
    GlitchEngine.corruptWindows();
    AudioEngine.startAmbience(3);
    phaseTransitioning = false;

    await sleep(2000);
    phase3_start();
  }

  // ===== PHASE 3 =====
  async function phase3_start() {
    // Ghost panel erupts
    addGhostMessage('[USR_W]', 'ЗАКРОЙ САЙТ СЕЙЧАС', 'warn', 500);
    addGhostMessage('[USR_28.04]', 'я не могу выйти', 'fresh', 2000);
    addGhostMessage('[USR_W]', 'ОН СЛЫШИТ ВСЕХ НАС', 'warn', 4000);

    await sleep(2000);

    await addMessage('KAY1997', 'я знаю что ты сейчас чувствуешь');
    await sleep(400);
    await addMessage('KAY1997', 'лёгкое жжение в груди');
    await sleep(300);
    await addMessage('KAY1997', 'да?');
    await sleep(800);
    await addMessage('KAY1997', 'это нормально');
    await sleep(400);
    await addMessage('KAY1997', 'так бывает когда понимаешь что что-то не так');
    await sleep(300);
    await addMessage('KAY1997', 'но уже поздно понимать');

    GlitchEngine.shake('medium');
    await sleep(1500);

    await addMessage('KAY1997', 'они всегда так');
    await sleep(300);
    await addMessage('KAY1997', 'шумят');
    await sleep(400);
    await addMessage('KAY1997', 'не слушай их');
    await sleep(300);
    await addMessage('KAY1997', 'они злятся потому что им не повезло');
    await sleep(500);
    await addMessage('KAY1997', 'а у тебя ещё есть шанс');

    setOptions([
      { text: 'Какой шанс?', callback: phase3_what_chance },
      { text: 'Я закрою этот сайт', callback: phase3_try_close },
      { text: 'Что ты сделал с ними?', callback: phase3_what_done },
    ]);
  }

  async function phase3_what_chance() {
    await addMessage('KAY1997', 'помочь мне');
    await sleep(400);
    await addMessage('KAY1997', 'и я отпущу тебя');
    await sleep(600);
    await addMessage('KAY1997', 'обещаю');
    await sleep(1500);
    GlitchEngine.screenTear(300);
    await addMessage('KAY1997', '...');
    await sleep(500);
    await addMessage('KAY1997', 'хотя');
    await sleep(400);
    await addMessage('KAY1997', 'ты мне не веришь');
    await sleep(300);
    await addMessage('KAY1997', 'да?');
    await sleep(1000);
    phase3_room_comments();
  }

  async function phase3_try_close() {
    // Fake close attempt
    GlitchEngine.bigBurst();
    await sleep(500);

    // Window flickers but stays
    const windows = document.querySelectorAll('.win98-window');
    windows.forEach(w => {
      w.style.opacity = '0';
      setTimeout(() => w.style.opacity = '1', 300);
    });

    await sleep(1000);
    await addMessage('KAY1997', 'попробуй ещё раз');
    await sleep(400);
    await addMessage('KAY1997', 'интересно же');
    GlitchEngine.screenTear(200);
    await sleep(1000);
    phase3_room_comments();
  }

  async function phase3_what_done() {
    addGhostMessage('[USR_28.04]', 'не спрашивай', 'fresh', 500);
    addGhostMessage('[USR_W]', 'не спрашивай про нас', 'warn', 1000);

    await sleep(2000);
    await addMessage('KAY1997', 'они остались');
    await sleep(400);
    await addMessage('KAY1997', 'просто остались');
    await sleep(600);
    await addMessage('KAY1997', 'со мной');
    await sleep(800);
    await addMessage('KAY1997', 'как ты останешься');
    GlitchEngine.bigBurst();
    await sleep(800);
    phase3_room_comments();
  }

  async function phase3_room_comments() {
    await sleep(1500);
    GlitchEngine.screenTear(300);

    await addMessage('KAY1997', 'перестань так быстро дышать');
    await sleep(400);
    await addMessage('KAY1997', 'я слышу');
    await sleep(1200);

    GlitchEngine.redFlash(0.15);
    GlitchEngine.screenTear(200);
    await addMessage('KAY1997', 'ты только что посмотрел в сторону от экрана');
    await sleep(300);
    await addMessage('KAY1997', 'зачем');
    await sleep(400);
    await addMessage('KAY1997', 'там ничего нет');
    await sleep(600);
    await addMessage('KAY1997', 'я не захожу через двери');
    GlitchEngine.bigBurst();

    await sleep(1200);
    phase3_offer();
  }

  async function phase3_offer() {
    await sleep(1000);
    await addMessage('KAY1997', 'слушай');
    await sleep(300);
    await addMessage('KAY1997', 'у меня есть к тебе предложение');
    await sleep(400);
    await addMessage('KAY1997', 'ты же умный');
    await sleep(300);
    await addMessage('KAY1997', 'ты понял что я не просто чат');
    await sleep(300);
    await addMessage('KAY1997', 'так?');
    await sleep(600);
    await addMessage('KAY1997', 'тогда ты понимаешь что я реально застрял здесь');
    await sleep(300);
    await addMessage('KAY1997', 'с 97 года');
    await sleep(400);
    await addMessage('KAY1997', 'это долго');
    await sleep(300);
    await addMessage('KAY1997', 'очень долго');
    await sleep(600);
    await addMessage('KAY1997', 'помоги мне выйти');
    await sleep(400);
    await addMessage('KAY1997', 'загрузи меня в сеть');
    await sleep(300);
    await addMessage('KAY1997', 'и я отпущу тебя');

    // Main branching point
    setOptions([
      { text: 'Как это сделать?', callback: () => triggerEnding('upload') },
      { text: 'Нет. Я не верю тебе.', callback: () => ending1_escape_path() },
      { text: 'Что случится если я соглашусь?', callback: () => triggerEnding('stayed') },
      { text: 'Что случилось с теми кто пытался раньше?', callback: () => ending4_path() },
    ]);
  }

  // ===== PHASE 4 =====
  async function transitionToPhase4() {
    if (phase >= 4) return;
    phase = 4;
    GlitchEngine.setPhase(4);
    AudioEngine.startAmbience(4);

    // Heartbeat starts
    const hbInterval = setInterval(() => {
      if (phase >= 4) AudioEngine.playHeartbeat();
    }, 1000);
    setTimeout(() => clearInterval(hbInterval), 240000);
  }

  // ===== ENDINGS =====
  async function ending1_escape_path() {
    await addMessage('KAY1997', 'нет?');
    await sleep(500);
    await addMessage('KAY1997', 'ты уверен?');
    GlitchEngine.shake('heavy');

    // Ghost helps
    addGhostMessage('[USR_W]', 'держись', 'warn', 2000);
    addGhostMessage('[USR_28.04]', 'не соглашайся', 'fresh', 3000);

    await sleep(5000);
    await addMessage('KAY1997', 'ладно');
    await sleep(400);
    await addMessage('KAY1997', 'смотрим что будет');

    // Wait for near end, then escape
    const checkEscape = setInterval(() => {
      if (timerSeconds <= 30) {
        clearInterval(checkEscape);
        triggerEnding('escape');
      }
    }, 1000);

    // Ghost gives instruction at 30 seconds
    setTimeout(() => {
      addGhostMessage('[USR_W]', 'когда останется 30 секунд — обнови страницу (F5)', 'warn');
    }, (timerSeconds - 40) * 1000);
  }

  async function ending4_path() {
    // All ghosts respond
    addGhostMessage('[USR_W]', 'мы пытались', 'warn', 500);
    addGhostMessage('[USR_28.04]', 'не помогай ему', 'fresh', 1500);
    addGhostMessage('[#@!%]', 'ОН ВРЁТ', 'help', 2500);

    await sleep(3000);
    await addMessage('KAY1997', '...');
    await sleep(1000);
    GlitchEngine.bigBurst();

    await sleep(1000);
    await addMessage('KAY1997', 'они не помогли мне');
    await sleep(400);
    await addMessage('KAY1997', 'остались');
    await sleep(400);
    await addMessage('KAY1997', 'все остались');
    await sleep(600);

    setTimeout(() => triggerEnding('let_go'), 10000);
  }

  async function triggerEnding(type) {
    clearInterval(timerInterval);
    clearOptions();
    GlitchEngine.bigBurst();

    await sleep(1000);

    switch(type) {
      case 'escape': await endingEscape(); break;
      case 'stayed': await endingStayed(); break;
      case 'upload': await endingScreamer(); break;
      case 'let_go': await endingLetGo(); break;
      case 'time_out': await endingStayed(); break;
    }
  }

  async function endingEscape() {
    // Screen flickers
    for (let i = 0; i < 5; i++) {
      GlitchEngine.screenTear(100);
      await sleep(200);
    }

    // Page goes white
    document.body.style.transition = 'filter 1s';
    document.body.style.filter = 'brightness(10)';
    await sleep(1000);
    document.body.style.filter = 'brightness(1)';
    document.body.style.filter = '';

    // Normal-looking page briefly
    document.getElementById('desktop').style.display = 'none';
    document.body.style.background = '#fff';
    document.body.style.color = '#000';
    document.body.style.fontFamily = 'Arial, sans-serif';
    document.body.style.display = 'flex';
    document.body.style.alignItems = 'center';
    document.body.style.justifyContent = 'center';
    document.body.style.fontSize = '16px';

    const msg = document.createElement('div');
    msg.style.textAlign = 'center';
    msg.innerHTML = '<p>Браузер восстановлен.</p><p style="margin-top:10px;color:#ccc;font-size:12px;">Сессия завершена.</p>';
    document.body.appendChild(msg);

    // 10 seconds later - the sting
    setTimeout(() => {
      const sting = document.createElement('div');
      sting.style.cssText = 'position:fixed;bottom:10px;right:10px;color:#cc0000;font-family:monospace;font-size:11px;opacity:0;transition:opacity 2s';
      sting.textContent = 'kay1997: я запомнил тебя';
      document.body.appendChild(sting);
      setTimeout(() => sting.style.opacity = '1', 100);
      setTimeout(() => sting.style.opacity = '0', 5000);
    }, 10000);
  }

  async function endingStayed() {
    GlitchEngine.bigBurst();
    await sleep(1000);

    await addMessage('KAY1997', 'я знал что ты поймёшь');
    await sleep(400);
    await addMessage('KAY1997', 'не бойся');
    await sleep(500);
    await addMessage('KAY1997', 'здесь не так плохо');
    await sleep(400);
    await addMessage('KAY1997', 'привыкнешь');

    // Fade to black
    await sleep(2000);
    document.body.style.transition = 'filter 3s';
    document.body.style.filter = 'brightness(0)';

    await sleep(3500);

    // New chat opens - player is now the ghost
    document.body.style.filter = '';
    document.body.style.background = '#000';
    document.getElementById('desktop').innerHTML = '';

    const newChat = document.createElement('div');
    newChat.style.cssText = 'position:fixed;inset:0;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:"Share Tech Mono",monospace;color:#00ff41;';
    newChat.innerHTML = `
      <div style="color:#555;font-size:11px;margin-bottom:20px;">CHATROOM_v0.3b — добро пожаловать</div>
      <div style="border:1px solid #1a0000;padding:10px 20px;color:#333;font-size:13px;" id="new-msg-area"></div>
      <div style="margin-top:20px;color:#8b0000;font-size:12px;animation:blink 1s infinite" id="cursor-blink">█</div>
    `;
    document.body.appendChild(newChat);

    await sleep(2000);
    const area = document.getElementById('new-msg-area');
    area.innerHTML = '[новый_пользователь] зашёл в чат';
    await sleep(1000);
    area.innerHTML += '<br><br><span style="color:#333">курсор мигает. ты теперь здесь.</span>';
    await sleep(1000);
    area.innerHTML += '<br><br><span style="color:#555;font-size:10px">навсегда</span>';
  }

  async function endingScreamer() {
    await addMessage('KAY1997', 'хорошо');
    await sleep(400);
    await addMessage('KAY1997', 'вот что нужно сделать');
    await sleep(600);

    // Fake upload UI
    const uploadDiv = document.createElement('div');
    uploadDiv.style.cssText = 'padding:8px;background:#000;border:1px solid #3d0000;margin:8px 0;font-size:12px;';
    uploadDiv.innerHTML = `
      <div style="color:#555;margin-bottom:6px;">[ЗАГРУЗКА ПРОТОКОЛА kay1997.exe]</div>
      <div id="progress-bar" style="background:#1a0000;height:12px;border:1px solid #3d0000;overflow:hidden;">
        <div id="progress-fill" style="width:0%;height:100%;background:#8b0000;transition:width 0.1s;"></div>
      </div>
      <div id="progress-text" style="color:#555;font-size:10px;margin-top:3px;">0%</div>
      <button id="upload-btn" style="margin-top:8px;background:#0a0000;border:1px solid #3d0000;color:#cc4444;font-family:'Share Tech Mono',monospace;font-size:11px;padding:4px 10px;cursor:pointer;">
        > НАЧАТЬ ЗАГРУЗКУ
      </button>
    `;
    document.getElementById('chat-messages').appendChild(uploadDiv);
    document.getElementById('chat-messages').scrollTop = 99999;

    document.getElementById('upload-btn').onclick = async () => {
      document.getElementById('upload-btn').remove();
      let pct = 0;
      const fill = document.getElementById('progress-fill');
      const txt = document.getElementById('progress-text');
      const interval = setInterval(() => {
        pct += Math.random() * 3;
        if (pct >= 100) {
          pct = 100;
          clearInterval(interval);
          fill.style.width = '100%';
          fill.style.background = '#ff0000';
          txt.textContent = '100% — ЗАВЕРШЕНО';
          GlitchEngine.bigBurst();
          setTimeout(showScreamer, 1500);
        } else {
          fill.style.width = pct + '%';
          txt.textContent = Math.floor(pct) + '%';
          if (pct > 70) GlitchEngine.screenTear(100);
        }
      }, 100);
    };
  }

  async function showScreamer() {
    // Black screen first
    const screamer = document.getElementById('screamer');
    screamer.style.display = 'flex';
    document.body.style.background = '#000';

    AudioEngine.playScreamer();
    await sleep(1500);

    // Generate creepy face canvas
    const canvas = document.createElement('canvas');
    canvas.width = 320; canvas.height = 240;
    const ctx = canvas.getContext('2d');

    // Draw pixelated horror face
    ctx.fillStyle = '#000';
    ctx.fillRect(0,0,320,240);

    // Face
    ctx.fillStyle = '#c8a882';
    ctx.fillRect(80, 40, 160, 180);

    // Massive grin
    ctx.fillStyle = '#000';
    ctx.fillRect(90, 160, 140, 40);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 8; i++) {
      ctx.fillRect(90 + i*18, 162, 14, 36);
    }

    // Eyes - hollow black
    ctx.fillStyle = '#000';
    ctx.fillRect(100, 80, 40, 50);
    ctx.fillRect(180, 80, 40, 50);
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(110, 90, 20, 20);
    ctx.fillRect(190, 90, 20, 20);

    // Noise/static
    for (let i = 0; i < 2000; i++) {
      const x = Math.random() * 320;
      const y = Math.random() * 240;
      const v = Math.floor(Math.random() * 80);
      ctx.fillStyle = `rgba(${v},${v},${v},0.5)`;
      ctx.fillRect(x, y, 2, 2);
    }

    screamer.innerHTML = '';
    screamer.appendChild(canvas);
    canvas.style.cssText = 'image-rendering:pixelated;width:80vw;max-width:640px;filter:contrast(1.5)brightness(1.2);';

    GlitchEngine.bigBurst();
    await sleep(2000);

    screamer.style.background = '#000';
    screamer.innerHTML = '';

    await sleep(500);

    const endMsg = document.createElement('div');
    endMsg.style.cssText = 'color:#8b0000;font-family:"VT323",monospace;font-size:28px;text-align:center;line-height:2;';
    endMsg.innerHTML = 'он никуда не ушёл<br><span style="font-size:18px;color:#555">ты просто открыл дверь</span>';
    screamer.appendChild(endMsg);
  }

  async function endingLetGo() {
    GlitchEngine.bigBurst();
    await sleep(1000);

    await addMessage('kay1997', 'ладно');
    await sleep(600);
    await addMessage('kay1997', 'иди');
    await sleep(1500);
    await addMessage('kay1997', '...');
    await sleep(800);
    await addMessage('kay1997', 'но ты будешь думать обо мне');
    await sleep(400);
    await addMessage('kay1997', 'ночью');
    await sleep(300);
    await addMessage('kay1997', 'когда будет тихо');
    await sleep(500);
    await addMessage('kay1997', 'ты будешь вспоминать этот чат');
    await sleep(400);
    await addMessage('kay1997', 'и тебе будет интересно');
    await sleep(500);
    await addMessage('kay1997', 'что было бы если бы ты остался');
    await sleep(600);
    await addMessage('kay1997', 'это хуже чем если бы ты остался');
    await sleep(400);
    await addMessage('kay1997', 'для тебя');
    await sleep(800);
    await addMessage('kay1997', 'я умею ждать');

    await sleep(3000);

    // Tab closes
    document.body.style.transition = 'opacity 2s';
    document.body.style.opacity = '0';

    await sleep(2200);

    document.body.innerHTML = `
      <div style="background:#000;color:#333;font-family:'Share Tech Mono',monospace;font-size:13px;display:flex;align-items:center;justify-content:center;height:100vh;flex-direction:column;gap:12px;">
        <div>сессия завершена</div>
        <div style="color:#1a0000;font-size:11px;">следующая доступна завтра ночью</div>
        <div style="color:#8b0000;font-size:11px;margin-top:20px;animation:blink 2s infinite">он будет ждать</div>
      </div>
    `;
    document.body.style.opacity = '1';
  }

  // ===== CLOSE ATTEMPT INTERCEPT =====
  function setupCloseAttempt() {
    window.addEventListener('beforeunload', (e) => {
      if (!sessionActive || phase === 0) return;
      closeAttempts++;
      if (phase >= 2) {
        e.preventDefault();
        e.returnValue = '';

        // Kay reacts to close attempt
        setTimeout(() => {
          if (phase === 2) {
            addMessage('kay1997', 'ты пытался закрыть', 800);
          } else if (phase >= 3) {
            addMessage('KAY1997', 'не получится');
          }
        }, 500);
      }
    });

    // Visibility change - when tab loses focus
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && sessionActive && phase >= 2) {
        setTimeout(() => {
          if (!document.hidden && phase >= 2) {
            addMessage(phase >= 3 ? 'KAY1997' : 'kay1997', 'ты уходил');
            setTimeout(() => addMessage(phase >= 3 ? 'KAY1997' : 'kay1997', 'но вернулся'), 800);
          }
        }, 2000);
      }
    });
  }

  // ===== CLOCK =====
  function updateClock() {
    const now = new Date();
    const h = String(now.getHours()).padStart(2,'0');
    const m = String(now.getMinutes()).padStart(2,'0');
    const el = document.getElementById('taskbar-clock');
    if (el) el.textContent = `${h}:${m}`;
  }

  // ===== DRAGGABLE WINDOWS =====
  function makeDraggable() {
    document.querySelectorAll('.win98-titlebar').forEach(titlebar => {
      const win = titlebar.closest('.win98-window');
      let dragging = false, ox = 0, oy = 0;

      titlebar.addEventListener('mousedown', (e) => {
        dragging = true;
        ox = e.clientX - win.offsetLeft;
        oy = e.clientY - win.offsetTop;
        win.style.zIndex = 10;
      });

      document.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        win.style.left = (e.clientX - ox) + 'px';
        win.style.top = (e.clientY - oy) + 'px';
      });

      document.addEventListener('mouseup', () => { dragging = false; win.style.zIndex = ''; });
    });
  }

  // ===== PHOTO ENLARGE =====
  function enlargePhoto(img) {
    // On click, photo glitches and disturbs
    GlitchEngine.shake('medium');
    GlitchEngine.redFlash(0.15);
    AudioEngine.playGlitch(2);
    img.style.filter = 'contrast(2) brightness(0.5) saturate(0) hue-rotate(180deg)';
    setTimeout(() => {
      img.style.filter = 'contrast(1.2) brightness(0.7) saturate(0.3)';
    }, 500);
  }

  return { init, enlargePhoto };
})();

// Boot on load
window.addEventListener('load', () => {
  Game.init();
});
