import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import './style.css';
import { createScene } from './scene.js';
import { createSound } from './audio.js';
import { cameraControl } from './gestures.js';
import { togetherDays, dateAt, wrap } from './logic.js';

const app = document.querySelector('#app');
const safe = (text = '') => String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const asset = path => path?.startsWith('assets/') ? import.meta.env.BASE_URL + path.split('/').map(encodeURIComponent).join('/') : '';
const dots = date => date.replaceAll('-', '.');
const time = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const motion = matchMedia('(prefers-reduced-motion: reduce)');

async function setup() {
  const response = await fetch(import.meta.env.BASE_URL + 'config.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('config unavailable');
  const config = await response.json();
  const { people, photos, highlights, anniversary, giftDate } = config;
  const { sender, senderNickname, recipient, recipientNickname, initials } = people;
  const nicknames = `${senderNickname} ♡ ${recipientNickname}`;
  const names = `${sender} ♡ ${recipient}`;
  const giftDays = togetherDays(anniversary, giftDate);
  const byId = id => photos.find(photo => photo.id === id);
  const photoMarkup = (photo, small = false, lazy = true) => {
    if (!photo) return '<span class="missing-photo">♡</span>';
    const url = asset(small ? photo.thumb || photo.src : photo.preview || photo.src);
    if (!url) return '<span class="missing-photo">♡</span>';
    return `<img src="${safe(url)}" alt="${safe(photo.title)}" ${lazy ? 'loading="lazy"' : ''} decoding="async">`;
  };
  const featured = id => {
    const photo = byId(id);
    return photo ? `<figure class="featured"><div>${photoMarkup(photo, false, false)}</div><figcaption>${safe(photo.caption)}</figcaption></figure>` : '';
  };
  const button = (action, label, className = 'quiet') => `<button type="button" class="${className}" data-action="${action}">${label}</button>`;
  const photoButton = photo => `<button type="button" class="polaroid" data-photo="${safe(photo.id)}" aria-label="查看${safe(photo.title)}">${photoMarkup(photo, true)}<span class="photo-expand" aria-hidden="true">↗</span></button>`;
  const tool = (action, symbol, label, hint) => `<button type="button" class="tool" data-action="${action}" aria-label="${hint}"><span class="tool-icon" aria-hidden="true">${symbol}</span><span class="tool-label">${label}</span></button>`;
  document.title = config.title;
  app.innerHTML = `
    <header class="site-header">
      <span class="wordmark"><i aria-hidden="true">✧</i>${safe(config.englishTitle)}</span>
      <time datetime="${safe(giftDate)}">${dots(giftDate)}</time>
    </header>
    <main class="layout" data-act="opening">
      <section class="stage" data-scene="opening" aria-label="圣诞互动场景">
        <div class="stage-dust" aria-hidden="true"></div>
        <div class="scene-vignette" aria-hidden="true"></div>
        <canvas aria-hidden="true"></canvas>
        <div class="stage-heading opening-heading" data-stage="opening">
          <h1>Merry <em>Christmas</em></h1>
        </div>
        <div class="stage-heading tree-heading" data-stage="tree" hidden><h2>Merry <em>Christmas</em></h2></div>
        <div class="stage-heading galaxy-heading" data-stage="galaxy" hidden>
          <h2>回忆星河</h2>
          <p class="scene-hint">点击照片，重温那个瞬间</p>
        </div>
        <div class="stage-heading heart-heading" data-stage="heart" hidden>
          <h2>${safe(initials)}</h2>
        </div>
        <div class="stage-heading credits-heading" data-stage="credits" hidden>
          <h2>${safe(nicknames)}</h2>
        </div>
        <div class="floor-glow" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="fallback-tree" aria-hidden="true"><span>✦</span><i></i><i></i><i></i><b></b></div>
        <div class="fallback-heart" aria-hidden="true">♥</div>
        <div class="fallback-fireworks" aria-hidden="true">✷　✺</div>
        <div class="gift-area" data-stage="opening">
          <i class="gift-orbit" aria-hidden="true"></i>
          <span class="gift-star s1" aria-hidden="true">✦</span><span class="gift-star s2" aria-hidden="true">✦</span><span class="gift-star s3" aria-hidden="true">✦</span><span class="gift-star s4" aria-hidden="true">✧</span>
          <button class="gift" type="button" aria-label="打开礼物盒" data-action="open">
            <span class="gift-art"><span class="gift-shadow"></span><span class="gift-box"><i></i></span>
            <span class="gift-lid"><i></i><span class="bow"><b></b><b></b><i></i><i></i></span></span></span>
          </button>
        </div>
        <div class="opening-photo" hidden>${featured(highlights.opening)}</div>
        <div class="world-photos" hidden>${photos.map(photoButton).join('')}</div>
        <button type="button" class="top-heart" data-action="top" data-stage="tree" aria-label="树顶爱心" hidden></button>
        <button type="button" class="stage-extras" data-action="extras" data-stage="tree" aria-label="树上的彩蛋" hidden>⋯</button>
        <div class="tree-caption" data-stage="tree" hidden>
          <p class="scene-hint">轻拖转动树，点照片查看</p>
          <p class="tree-couple">${safe(nicknames)}</p>
          <p class="tree-names">${safe(names)}</p>
          <p class="tree-date">Since ${dots(anniversary)} <span aria-hidden="true">·</span> 相爱第 <b id="day-number">${giftDays}</b> 天</p>
        </div>
        <div class="orbit-controls" data-stage="galaxy" hidden>
          ${button('left', '‹<span class="sr">向左旋转</span>', 'orbit-arrow')}
          ${button('album', '查看全部照片', 'orbit-count')}
          ${button('right', '›<span class="sr">向右旋转</span>', 'orbit-arrow')}
        </div>
        <div class="camera-preview" hidden><video muted playsinline autoplay></video><button type="button" data-action="stop-camera" aria-label="关闭相机">×</button></div>
      </section>
      <div class="story" aria-label="我们的圣诞故事">
        <div class="chapter opening-chapter" data-chapter="opening">
          <p id="opening-line">给${safe(recipientNickname)}的一份圣诞礼物</p>
          ${button('open', '拆开我的圣诞礼物 <span aria-hidden="true">✧</span>', 'primary')}
        </div>
        <div class="chapter heart-chapter" data-chapter="heart" hidden>
          <p>${safe(nicknames)}</p>
          ${button('letter', `拆开${safe(senderNickname)}的情书 <span aria-hidden="true">♡</span>`, 'primary')}
          <div class="final-actions">${button('voice', `听听${safe(senderNickname)}的声音`)}${button('fireworks', '再看一次烟花')}${button('tree', '回到圣诞树')}</div>
        </div>
        <div class="chapter heart-chapter" data-chapter="credits" hidden>
          <h2 id="credits-title">${safe(config.title)}。</h2>
          <p id="credits-line">${safe(nicknames)}</p>
          ${button('replay', '再看一次我们的故事 <span aria-hidden="true">✧</span>', 'primary')}
          <div class="final-actions">${button('voice', `再听一次${safe(senderNickname)}的声音`)}</div>
        </div>
      </div>
      <nav class="toolrail" aria-label="圣诞礼物互动" hidden>
        ${tool('music', '♫', '音乐', '打开圣诞旋律')}
        ${tool('galaxy', '▧', '回忆', '打开我们的回忆')}
        ${config.gestures.enabled ? tool('guide', '✧', '手势', '试试圣诞魔法') : ''}
        ${tool('timeline', '◷', '时间轴', '看看我们的故事')}
        ${tool('finale', '♡', '惊喜', '还有最后一个惊喜')}
      </nav>
    </main>
    <div class="toast" role="status" aria-live="polite" hidden></div>
    <div class="modal" hidden role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <section class="sheet" tabindex="-1"></section>
    </div>
    <span id="camera-status" class="sr" role="status"></span>`;
  app.setAttribute('aria-busy', 'false');

  const q = selector => app.querySelector(selector);
  const layout = q('.layout');
  const stage = q('.stage');
  const modal = q('.modal');
  const sheet = q('.sheet');
  const toast = q('.toast');
  let current = 'opening', transitioning = false, toastTimer, transitionTimers = [], topClicks = 0, heartClicks = 0;
  let modalKind = '', photoIndex = 0, restoreFocus, fromAlbum = false;
  let currentSound = { wantsMusic: false, voiceActive: false, time: 0, duration: 0, caption: '' };
  const refreshDays = () => { q('#day-number').textContent = togetherDays(anniversary, dateAt(config.timeZone)); };
  refreshDays();
  setInterval(refreshDays, 60_000);
  document.addEventListener('visibilitychange', refreshDays);
  app.addEventListener('error', event => {
    if (event.target instanceof HTMLImageElement) event.target.classList.add('image-error');
  }, true);
  function notify(message) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = setTimeout(() => { toast.hidden = true; }, 4400);
  }
  function sequence(lines, delay, show, finish) {
    transitionTimers.forEach(clearTimeout);
    lines.forEach((line, index) => {
      if (index === 0) show(line);
      else transitionTimers.push(setTimeout(() => show(line), delay * index));
    });
    transitionTimers.push(setTimeout(() => {
      transitionTimers = [];
      finish();
    }, delay * lines.length));
  }
  function drawSound(state) {
    currentSound = state;
    const music = q('[data-action=music]');
    music.setAttribute('aria-label', state.wantsMusic ? '安静一小会儿' : '打开圣诞旋律');
    music.setAttribute('aria-pressed', String(state.wantsMusic));
    stage.classList.toggle('listening', state.voiceActive);
    if (modalKind === 'voice' && q('#voice-progress')) {
      sheet.classList.toggle('voice-playing', state.voiceActive);
      q('[data-action=play-voice]').textContent = state.voiceActive ? '暂停声音信' : `听听${senderNickname}的声音`;
      const progress = q('#voice-progress');
      progress.max = state.duration;
      if (document.activeElement !== progress || !progress.matches(':active')) progress.value = state.time;
      q('#voice-time').textContent = `${time(state.time)} / ${time(state.duration)}`;
      q('#caption').textContent = state.caption;
    }
  }
  const sound = createSound(config.audio, notify, drawSound, asset);
  const scene = createScene(stage, q('.world-photos'), { ...config.visual, treeIds: highlights.tree }, id => showPhoto(id, false));
  const video = q('video');
  const camera = cameraControl(video, {
    rotate: amount => { if (!modalKind && ['tree', 'galaxy'].includes(current)) scene.rotate(amount); },
    gesture: gesture => {
      if (modalKind || transitioning || !['tree', 'galaxy'].includes(current)) return;
      if (gesture === 'fist') setAct('tree');
      if (gesture === 'open') setAct('galaxy');
      if (gesture === 'pinch' && current === 'galaxy') {
        const id = scene.focusPhoto() || photos[0]?.id;
        if (id) showPhoto(id, false);
      }
      if (gesture === 'heart') finale();
    },
    state: state => {
      q('#camera-status').textContent = { off: '相机已关闭', loading: '正在准备相机', on: '相机已开启', unavailable: '相机不可用' }[state];
      q('.camera-preview').hidden = !['loading', 'on'].includes(state);
      q('.camera-preview').classList.toggle('camera-loading', state === 'loading');
      const guide = q('[data-action=guide]');
      if (guide) {
        const engaged = state === 'on' || state === 'loading';
        guide.setAttribute('aria-label', engaged ? '用手指也可以' : '试试圣诞魔法');
        guide.setAttribute('aria-pressed', String(engaged));
      }
      if (state === 'unavailable') {
        const inWeChat = /MicroMessenger/i.test(navigator.userAgent);
        notify(inWeChat ? '可在 Safari 中开启相机，也可以继续用手指。' : '不用摄像头也没关系，我们的故事不会少掉任何一页。');
      }
    },
  });

  function setAct(act) {
    if (current === act) return;
    current = act;
    layout.dataset.act = act;
    stage.dataset.scene = act === 'credits' ? 'heart' : act;
    for (const section of app.querySelectorAll('[data-stage]')) section.hidden = section.dataset.stage !== act;
    for (const chapter of app.querySelectorAll('[data-chapter]')) chapter.hidden = chapter.dataset.chapter !== act;
    q('.toolrail').hidden = !['tree', 'galaxy'].includes(act);
    const memories = q('.toolrail .tool:nth-child(2)');
    memories.dataset.action = act === 'galaxy' ? 'tree' : 'galaxy';
    memories.setAttribute('aria-label', act === 'galaxy' ? '把回忆挂回树上' : '打开我们的回忆');
    memories.setAttribute('aria-pressed', String(act === 'galaxy'));
    memories.querySelector('.tool-label').textContent = act === 'galaxy' ? '回到树' : '回忆';
    if (!['heart', 'credits'].includes(act)) stage.classList.remove('firework-play');
    scene.mode(act === 'credits' ? 'heart' : act);
  }

  function opening() {
    if (transitioning || current !== 'opening') return;
    transitioning = true;
    sound.startMusic();
    stage.classList.add('unwrapped');
    scene.burst('gift');
    q('.opening-photo').hidden = false;
    const line = q('#opening-line');
    q('.chapter [data-action=open]').disabled = true;
    const duration = motion.matches ? 180 : 590;
    sequence(config.openingLines, duration, text => { line.textContent = text; }, () => {
      transitioning = false;
      q('.opening-photo').hidden = true;
      setAct('tree');
    });
    transitionTimers.push(setTimeout(() => {
      stage.classList.add('forming');
      scene.mode('tree');
    }, motion.matches ? 160 : 620));
  }

  function openSheet(kind, title, content, extra = '') {
    if (!modalKind) restoreFocus = document.activeElement;
    if (modalKind === 'voice' && kind !== 'voice') sound.stopVoice();
    modalKind = kind;
    sheet.className = `sheet ${extra}`;
    sheet.innerHTML = `<button type="button" class="sheet-close" data-action="close" aria-label="关闭">×</button><h2 id="modal-title">${safe(title)}</h2>${content}`;
    modal.hidden = false;
    document.body.classList.add('modal-open');
    scene.pause();
    sheet.scrollTop = 0;
    sheet.focus({ preventScroll: true });
    layout.inert = q('.site-header').inert = true;
    layout.setAttribute('aria-hidden', 'true');
  }

  function closeSheet(triggerCredits = true) {
    const was = modalKind;
    modalKind = '';
    modal.hidden = true;
    document.body.classList.remove('modal-open');
    layout.inert = q('.site-header').inert = false;
    layout.removeAttribute('aria-hidden');
    scene.resume();
    if (was === 'voice') sound.stopVoice();
    if (was === 'letter' && triggerCredits) {
      credits();
      q('[data-chapter=credits] button').focus({ preventScroll: true });
    } else if (restoreFocus?.isConnected) restoreFocus.focus({ preventScroll: true });
  }

  function album() {
    fromAlbum = false;
    openSheet('album', '我们的照片', photos.length
      ? `<div class="album-grid">${photos.map(photoButton).join('')}</div>`
      : '<p class="empty">给以后的照片留个位置 ♡</p>');
  }
  function showPhoto(id, viaAlbum = fromAlbum) {
    const index = photos.findIndex(photo => photo.id === id);
    if (index < 0) return;
    fromAlbum = viaAlbum;
    photoIndex = index;
    const photo = photos[index];
    openSheet('photo', photo.title, `
      <figure class="large-photo">${photoMarkup(photo, false, false)}
      <figcaption>${photo.date ? `<time>${dots(photo.date)} · </time>` : ''}${safe(photo.caption)}</figcaption></figure>
      <div class="photo-controls">${button('prev', '‹ <span class="sr">上一张</span>', 'photo-arrow')}
        <span>${index + 1} / ${photos.length}</span>${button('next', '› <span class="sr">下一张</span>', 'photo-arrow')}</div>
      ${button('album', '查看全部照片')}`, 'photo-sheet');
  }
  function movePhoto(step) {
    if (photos.length) showPhoto(photos[wrap(photoIndex + step, photos.length)].id);
  }

  function timeline() {
    openSheet('timeline', '从那一天开始，我的未来多了一个人。', `
      <ol class="timeline">${config.timeline.map((node, index) => `<li>
        <span class="node">${index === config.timeline.length - 1 ? '∞' : ''}</span>
        <span class="label">${safe(node.date)}</span><h3>${safe(node.title)}</h3><p>${safe(node.caption)}</p>
        ${node.photo && byId(node.photo) ? `<button type="button" class="timeline-photo" data-action="photo:${safe(node.photo)}">${featured(node.photo)}</button>` : ''}
      </li>`).join('')}</ol>
      <p class="next-page">♡　下一页，等我们一起写。</p>
      ${button('voice', `听听${safe(senderNickname)}的声音 <span aria-hidden="true">↗</span>`, 'primary')}`, 'reading-sheet');
  }

  function voice() {
    openSheet('voice', '有些话，比起打字，我更想亲口告诉你。', `
      ${featured(highlights.voice)}<div class="voice-panel"><span class="voice-heart" aria-hidden="true">♡</span>
        ${config.audio.confession.available ? `<div class="progress-line"><input type="range" id="voice-progress" min="0" max="0" step=".05" value="0" aria-label="声音信播放进度"><span id="voice-time">0:00 / 0:00</span></div>
        <p id="caption" aria-live="polite"></p>
        <div class="link-row">${button('play-voice', `听听${safe(senderNickname)}的声音`, 'primary')}${button('restart-voice', '从头播放')}</div>` : `<p>这封声音信还在准备。先读读${safe(senderNickname)}想对你说的话吧。</p>`}
      </div>
      <details><summary>写给${safe(recipientNickname)}的话</summary>${config.confessionScript.map(paragraph => `<p>${safe(paragraph)}</p>`).join('')}</details>
      ${current === 'heart' ? button('letter', `拆开${safe(senderNickname)}的情书`, 'primary') : button('finale', '还有最后一个惊喜 <span aria-hidden="true">↗</span>', 'primary')}`, 'reading-sheet voice-sheet');
    if (config.audio.confession.available) {
      drawSound(currentSound);
      q('#voice-progress').addEventListener('input', event => sound.seek(Number(event.target.value)));
    }
  }

  function guide() {
    if (!q('.camera-preview').hidden) { camera.stop(); return; }
    openSheet('guide', '试试圣诞魔法', `${featured(highlights.gesture)}
      <ol class="gestures">
        <li>张开手掌，让回忆飞出来。</li><li>握紧拳头，把我们的故事重新收藏。</li>
        <li>轻轻挥手，看看藏在另一边的回忆。</li><li>捏住一张照片，重温那个瞬间。</li>
        <li>最后，试着给${safe(senderNickname)}比一个心吧。</li>
      </ol>
      <p class="privacy-copy">开启后，手机只在本地识别手势。离开页面即关闭相机。</p>
      ${button('start-camera', '开启相机 <span aria-hidden="true">↗</span>', 'primary')}
      ${button('close', '用手指也可以')}`, 'reading-sheet');
  }

  function finale() {
    if (modalKind) closeSheet(false);
    camera.stop();
    setAct('heart');
    stage.classList.add('firework-play');
    scene.burst('finale', motion.matches ? 0 : .97);
  }

  function extras() {
    const ornaments = [
      ['heart', '♡', '爱心'], ['star', '✦', '星星'], ['gift', '♢', '礼物'], ['snow', '❄', '雪花'], ['home', '⌂', '小房子'],
    ];
    openSheet('extras', '树上的彩蛋', `
      <div class="link-row">${ornaments.map(([key, symbol, label]) => button(key, `<span aria-hidden="true">${symbol}</span> ${label}`)).join('')}</div>
      <div class="link-row">${highlights.eggs.filter(byId).map((id, i) => button(`photo:${safe(id)}`, i ? '一张小纸条' : '手臂上的小画')).join('')}</div>
      ${button('voice', `听听${safe(senderNickname)}的声音`, 'primary')}`);
  }

  function letter() {
    openSheet('letter', `致我的${recipientNickname}`, `
      ${featured(highlights.finale)}<div class="letter-body">${config.letter.map(paragraph => `<p>${safe(paragraph)}</p>`).join('')}</div>
      ${button('close', '把这封信收好 <span aria-hidden="true">♡</span>', 'primary')}`, 'reading-sheet letter-sheet');
  }

  function credits() {
    setAct('credits');
    const title = q('#credits-title');
    const line = q('#credits-line');
    if (motion.matches) { line.textContent = nicknames; return; }
    sequence(config.creditsLines, 1500, text => { line.textContent = text; }, () => {
      title.textContent = config.title + '。';
      line.textContent = nicknames;
    });
  }

  function replay() {
    transitionTimers.forEach(clearTimeout);
    transitionTimers = [];
    transitioning = false;
    topClicks = heartClicks = 0;
    stage.classList.remove('unwrapped', 'forming', 'firework-play');
    q('.opening-photo').hidden = true;
    q('#opening-line').textContent = `给${recipientNickname}的一份圣诞礼物`;
    q('.chapter [data-action=open]').disabled = false;
    setAct('opening');
  }

  const actions = {
    open: opening, tree: () => setAct('tree'), galaxy: () => setAct('galaxy'),
    left: () => scene.rotate(-.68), right: () => scene.rotate(.68),
    guide, timeline, album, voice, finale, letter, replay, extras,
    fireworks: () => { stage.classList.remove('firework-play'); void stage.offsetWidth; stage.classList.add('firework-play'); scene.burst('finale'); },
    music: () => sound.toggleMusic(),
    close: () => modalKind === 'photo' && fromAlbum ? album() : closeSheet(),
    prev: () => movePhoto(-1), next: () => movePhoto(1),
    'start-camera': () => { closeSheet(false); camera.start(); },
    'stop-camera': () => camera.stop(),
    'play-voice': () => sound.playVoice(), 'restart-voice': () => sound.playVoice(true),
    top: () => { if (++topClicks % 5 === 0) notify(config.eggs.top); },
    heart: () => {
      if (++heartClicks % 2) notify(config.eggs.heart);
      else openSheet('badge', config.eggs.badge[0], `<div class="badge-art">♡</div>${config.eggs.badge.slice(1).map(line => `<p>${safe(line)}</p>`).join('')}`);
    },
  };
  for (const key of ['star', 'gift', 'snow', 'home']) actions[key] = () => notify(config.eggs[key]);
  app.addEventListener('click', event => {
    const control = event.target.closest('[data-action]');
    if (control) {
      const action = control.dataset.action;
      if (action.startsWith('photo:')) showPhoto(action.slice(6), false);
      else actions[action]?.();
    } else if (modalKind === 'album') {
      const photo = event.target.closest('[data-photo]');
      if (photo) showPhoto(photo.dataset.photo, true);
    }
    if (event.target === modal) actions.close();
  });
  document.addEventListener('keydown', event => {
    if (!modalKind) return;
    if (event.key === 'Escape') actions.close();
    if (modalKind === 'photo' && event.key.startsWith('Arrow')) movePhoto(event.key === 'ArrowLeft' ? -1 : 1);
    if (event.key === 'Tab') {
      const focusable = [...sheet.querySelectorAll('button:not(:disabled), input:not(:disabled), summary')];
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && [first, sheet].includes(document.activeElement)) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  });
  let swipe;
  sheet.addEventListener('touchstart', event => { swipe = [event.touches[0].clientX, event.touches[0].clientY]; }, { passive: true });
  sheet.addEventListener('touchend', event => {
    if (!swipe || modalKind !== 'photo') return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - swipe[0], dy = touch.clientY - swipe[1];
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) movePhoto(dx > 0 ? -1 : 1);
    swipe = null;
  }, { passive: true });
  let drag;
  stage.addEventListener('pointerdown', event => {
    if (event.target.closest('button, video') || !['tree', 'galaxy', 'heart'].includes(current)) return;
    drag = event.clientX;
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (drag === undefined) return;
    scene.rotate((event.clientX - drag) * .0095);
    drag = event.clientX;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(type, () => { drag = undefined; });
}

setup().catch(error => {
  console.error(error.message);
  app.innerHTML = '<p class="loading">礼物还没加载完。<button type="button">重新打开</button></p>';
  app.querySelector('button').addEventListener('click', () => location.reload());
  app.setAttribute('aria-busy', 'false');
});
