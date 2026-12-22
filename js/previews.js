// Hover video previews for game cards.
// Call attachCardPreview(card, game) once per card after its DOM is assembled.
// Only hover-capable fine pointers without reduced-motion or Save-Data get previews.

const INTENT_DELAY_MS = 400;
const PLAY_TIMEOUT_MS = 4000;
const FADE_OUT_MS = 180;
const HOVER_FINE_QUERY = '(hover: hover) and (pointer: fine)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const BADGE_HTML =
  '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg><span>Vorschau</span>';

const canQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function';
const hoverFineQuery = canQuery ? window.matchMedia(HOVER_FINE_QUERY) : null;
const reducedMotionQuery = canQuery ? window.matchMedia(REDUCED_MOTION_QUERY) : null;

// Only one preview plays at a time; holds the stop function of the active card.
let stopActive = null;

function allowed() {
  if (!hoverFineQuery?.matches || reducedMotionQuery?.matches) return false;
  if (typeof navigator !== 'undefined' && navigator.connection?.saveData) return false;
  return true;
}

// Accept mouse/pen (and synthetic events without pointerType), never touch.
function isMouseLike(event) {
  const type = event?.pointerType;
  return !type || type === 'mouse' || type === 'pen';
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && stopActive) stopActive(true);
  });
}

export function attachCardPreview(card, game) {
  if (!card || !game || typeof game.preview !== 'string' || !game.preview) return;
  if (!allowed()) return;
  const media = card.querySelector('.media');
  if (!media) return;

  card.classList.add('has-preview');
  const badge = document.createElement('span');
  badge.className = 'preview-badge';
  badge.setAttribute('aria-hidden', 'true');
  badge.innerHTML = BADGE_HTML;
  media.appendChild(badge);

  let video = null;
  let intentTimer = 0, playTimer = 0, hideTimer = 0;
  let session = 0; // bumped whenever an attempt/playback token becomes stale
  let wanted = false; // pointer wants the preview to play
  let pending = false; // play() requested, waiting for 'playing'
  let playing = false; // 'playing' fired and not paused/reset since
  let failed = false; // unrecoverable media error: stay inert

  const clearIntent = () => { clearTimeout(intentTimer); intentTimer = 0; };
  const clearPlayTimer = () => { clearTimeout(playTimer); playTimer = 0; };
  const clearHideTimer = () => { clearTimeout(hideTimer); hideTimer = 0; };

  function pauseAndReset(v) {
    if (!v) return;
    try { v.pause(); } catch { /* already torn down */ }
    try { v.currentTime = 0; } catch { /* not seekable yet */ }
  }

  function removeVideo() {
    if (!video) return;
    const v = video;
    video = null;
    v.removeEventListener('playing', onPlaying);
    v.removeEventListener('error', onError);
    pauseAndReset(v);
    v.removeAttribute('src');
    try { v.load(); } catch { /* ignore */ }
    v.remove();
  }

  function resetState() {
    wanted = pending = playing = false;
    session += 1;
    clearIntent();
    clearPlayTimer();
    clearHideTimer();
    card.classList.remove('is-preview-playing');
    if (stopActive === stop) stopActive = null;
  }

  // Permanent failure (missing file, decode error): drop everything preview-related.
  function fail() {
    if (failed) return;
    failed = true;
    resetState();
    card.classList.remove('has-preview');
    removeVideo();
    badge.remove();
  }

  // Transient timeout: abort this attempt, keep the badge and allow a later retry.
  function abandon() { resetState(); removeVideo(); }

  function onPlaying() {
    if (failed || !video) return;
    if (!wanted) {
      playing = false;
      pauseAndReset(video);
      return;
    }
    clearPlayTimer();
    pending = false;
    playing = true;
    card.classList.add('is-preview-playing');
  }

  function onError(event) {
    if (!event?.target || event.target === video) fail();
  }

  function createVideo() {
    const v = document.createElement('video');
    v.className = 'card-preview';
    for (const [name, value] of Object.entries({
      muted: '', loop: '', playsinline: '', preload: 'none', 'aria-hidden': 'true',
      tabindex: '-1', disablePictureInPicture: '', disableRemotePlayback: '',
    })) v.setAttribute(name, value);
    v.muted = true;
    v.defaultMuted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = 'none';
    v.tabIndex = -1;
    v.disablePictureInPicture = true;
    v.addEventListener('playing', onPlaying);
    v.addEventListener('error', onError);
    v.src = game.preview;
    media.appendChild(v);
    video = v;
  }

  function stop(immediate = false) {
    clearIntent();
    if (!wanted && !pending && !playing) return;
    wanted = pending = false;
    session += 1;
    clearPlayTimer();
    card.classList.remove('is-preview-playing');
    if (stopActive === stop) stopActive = null;
    if (!video) {
      playing = false;
      clearHideTimer();
      return;
    }
    if (playing && !immediate) {
      // Let the CSS fade-out finish before pausing and rewinding for the next hover.
      clearHideTimer();
      hideTimer = setTimeout(() => {
        hideTimer = 0;
        if (wanted) return;
        playing = false;
        pauseAndReset(video);
      }, FADE_OUT_MS);
      return;
    }
    clearHideTimer();
    playing = false;
    pauseAndReset(video);
  }

  function begin() {
    intentTimer = 0;
    if (failed || wanted || !allowed()) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    if (stopActive && stopActive !== stop) stopActive(true);
    clearHideTimer();
    wanted = true;
    stopActive = stop;

    if (playing && video && !video.paused) {
      // Re-entered while the fade-out was still running: playback never stopped.
      pending = false;
      card.classList.add('is-preview-playing');
      return;
    }
    if (!video) createVideo();
    const v = video;
    if (!v) return;

    pending = true;
    const token = ++session;
    clearPlayTimer();
    playTimer = setTimeout(() => {
      playTimer = 0;
      if (token !== session || !wanted) return;
      abandon();
    }, PLAY_TIMEOUT_MS);

    v.muted = true;
    v.playsInline = true;
    let attempt;
    try {
      attempt = v.play();
    } catch {
      if (token === session) fail();
      return;
    }
    if (attempt && typeof attempt.then === 'function') {
      attempt.catch((error) => {
        if (token !== session) return; // stopped or superseded meanwhile
        if (error && error.name === 'AbortError') return;
        fail();
      });
    }
  }

  function onEnter(event) {
    if (failed || wanted || !isMouseLike(event) || !allowed()) return;
    clearIntent();
    intentTimer = setTimeout(begin, INTENT_DELAY_MS);
  }

  function onLeave() {
    clearIntent();
    stop(false);
  }

  card.addEventListener('pointerenter', onEnter);
  card.addEventListener('pointerleave', onLeave);
  card.addEventListener('pointercancel', onLeave);
}
