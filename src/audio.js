export function createSound(settings, notify, update, resolve) {
  const music = new Audio();
  const voice = new Audio();
  let context, gain, muteTimer, captions = [], sequence = 0;
  let wantsMusic = false;
  let voiceActive = false;
  music.loop = true;
  music.preload = 'none';
  voice.preload = 'none';
  for (const element of [music, voice]) element.setAttribute('playsinline', '');
  if (settings.background.available) music.src = resolve(settings.background.src);
  if (settings.confession.available) voice.src = resolve(settings.confession.src);

  function level(value, seconds) {
    if (!gain) return;
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(value, now + seconds);
  }

  function unlock() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!context && AudioContext) {
        context = new AudioContext();
        gain = context.createGain();
        gain.gain.value = 0;
        context.createMediaElementSource(music).connect(gain).connect(context.destination);
      }
      if (context?.state !== 'running') context?.resume().catch(() => {});
    } catch {
      gain = null;
    }
  }

  async function startMusic(manual = false) {
    if (!settings.background.available) {
      if (manual) notify('这份圣诞旋律还在路上。');
      return;
    }
    wantsMusic = true;
    if (voiceActive) { emit(); return; }
    clearTimeout(muteTimer);
    unlock();
    level(.43, .85);
    try {
      await music.play();
    } catch {
      if (!voiceActive) {
        wantsMusic = false;
        notify('轻点音乐按钮，就能打开圣诞旋律。');
      }
    }
    emit();
  }

  function pauseMusic(fade = false) {
    clearTimeout(muteTimer);
    const fading = fade && gain && context.state === 'running';
    level(0, fading ? .31 : .01);
    if (fading) muteTimer = setTimeout(() => music.pause(), 330);
    else music.pause();
  }

  function toggleMusic() {
    if (!wantsMusic) return startMusic(true);
    wantsMusic = false;
    pauseMusic(true);
    emit();
  }

  function emit() {
    const caption = captions.find(cue => voice.currentTime >= cue.start && voice.currentTime < cue.end)?.text || '';
    update({ wantsMusic, voiceActive, time: voice.currentTime || 0, duration: Number.isFinite(voice.duration) ? voice.duration : 0, caption });
  }

  function stopVoice(reset = false) {
    ++sequence;
    const wasActive = voiceActive;
    voiceActive = false;
    voice.pause();
    if (reset) voice.currentTime = 0;
    if (wasActive && wantsMusic) startMusic();
    emit();
  }

  async function playVoice(restart = false) {
    if (!settings.confession.available) {
      notify('这封声音信还在准备，可以先读读写给你的话。');
      return;
    }
    if (restart || voice.ended) voice.currentTime = 0;
    if (voiceActive && !restart) { stopVoice(); return; }
    const token = ++sequence;
    voiceActive = true;
    pauseMusic();
    try {
      await voice.play();
    } catch {
      if (token === sequence) {
        stopVoice();
        notify('这次没能播放声音信，可以再轻点一次。');
      }
    }
    emit();
  }

  if (settings.confession.hasSubtitles) {
    fetch(resolve(settings.confession.subtitles)).then(response => response.ok ? response.json() : []).then(data => {
      if (Array.isArray(data)) captions = data.filter(cue => Number.isFinite(cue.start) && Number.isFinite(cue.end) && typeof cue.text === 'string');
    }).catch(() => {});
  }
  for (const event of ['timeupdate', 'loadedmetadata', 'play', 'seeking']) voice.addEventListener(event, emit);
  voice.addEventListener('ended', () => stopVoice());
  voice.addEventListener('pause', () => { if (voiceActive && !voice.ended) stopVoice(); });
  voice.addEventListener('error', () => {
    if (!voiceActive) return;
    stopVoice();
    notify('声音信暂时无法播放。');
  });
  return { startMusic, toggleMusic, playVoice, stopVoice, seek(time) { voice.currentTime = time; }, music, voice };
}
