/* cook.js: mirrors roku/components/Cook.brs (cook mode + step timers). */
'use strict';

function cookBuild() {
  var kl = m.L.cook, cc = m.L.colors;
  m.cookG = mkGroup(m.root, 0, 0);
  m.cookG.visible = false;
  m.cookBg = mkPoster(m.cookG, kl.bg, 0, 0, 1920, 1080);
  m.cTitle = mkLabel(m.cookG, '', 'script', kl.title.size, cc.ink, kl.title.x, kl.title.y, kl.title.w, 'center', 0);
  m.cCounter = mkLabel(m.cookG, '', 'serifBold', kl.counter.size, cc.rust, kl.counter.x, kl.counter.y, kl.counter.w, 'center', 0);
  mkPoster(m.cookG, 'images/ui/ring_lg.png', kl.ring.x, kl.ring.y, kl.ring.s, kl.ring.s);
  m.cNum = mkLabel(m.cookG, '', 'serifBold', kl.ring.size, cc.goldLight, kl.ring.x, kl.ring.y + 14, kl.ring.s, 'center', 0);
  m.cLead = mkLabel(m.cookG, '', 'serifBold', kl.lead.size, cc.ink, kl.lead.x, kl.lead.y, kl.lead.w, 'center', 0);
  m.cText = mkLabel(m.cookG, '', 'serif', kl.text.size, cc.ink, kl.text.x, kl.text.y, kl.text.w, 'center', 0);
  m.cText.wrap = true;
  m.cText.el.style.overflowWrap = 'break-word';
  var timer = kl.timer;
  m.cTimerG = mkGroup(m.cookG, timer.x, timer.y);
  mkRect(m.cTimerG, '0xA7783CFF', 0, 0, timer.w, timer.h);
  mkRect(m.cTimerG, '0xEED8AFFF', 2, 2, timer.w - 4, timer.h - 4);
  mkPoster(m.cTimerG, 'images/ui/icon_clock.png', 20, 14, timer.icon, timer.icon);
  m.cTimerLabel = mkLabel(m.cTimerG, '', 'serifBold', timer.size, cc.ink, 70, 0, timer.w - 100, 'center', 0);
  m.cTimerSource = mkLabel(m.cTimerG, '', 'serif', timer.sourceSize, cc.inkSoft, 70, 38, timer.w - 100, 'center', 0);
  m.cTimerProgress = mkRect(m.cTimerG, cc.rust, 2, timer.h - 9, 0, 7);
  m.cTimerHit = webHit(m.cTimerG, timer.w, timer.h, function () {
    if (!m.menuOpen) pressKey('OK');
  }, 'Start timer');
  m.cDots = mkGroup(m.cookG, 0, kl.dots.y);
  m.cHint = mkLabel(m.cookG, '', 'serif', kl.hint.size, cc.inkSoft, kl.hint.x, kl.hint.y, kl.hint.w, 'center', 0);
  m.cs = { sIdx: 0 };
  m.timer = { on: false, done: false, endMs: 0, left: 0, rid: '', step: -1, lead: '' };
  m.wakeN = 0;
  m.cTick = new Timer('Timer', null);
  m.cTick.duration = 1;
  m.cTick.repeat = true;
  m.cTick.observeField('fire', 'cookTick');
}

function cookBadgeBuild() {
  var badge = m.L.timerBadge, cc = m.L.colors;
  m.timerBadge = mkGroup(m.root, 0, 0);
  m.timerBadgeRing = mkPoster(m.timerBadge, 'images/ui/focus.9.png', -14, -14, badge.w + 28, badge.h + 28);
  mkPoster(m.timerBadge, 'images/ui/parchment.9.png', 0, 0, badge.w, badge.h);
  m.timerBadgeStatus = mkLabel(m.timerBadge, '', 'serifBold', badge.statusSize, cc.rust, 20, 5, badge.w - 40, 'left', 0);
  m.timerBadgeStep = mkLabel(m.timerBadge, '', 'serifBold', badge.stepSize, cc.ink, 20, 47, badge.w - 40, 'left', 0);
  m.timerBadgeRecipe = mkLabel(m.timerBadge, '', 'serif', badge.recipeSize, cc.inkSoft, 20, 77, badge.w - 40, 'left', 0);
  m.timerBadgeHit = webHit(m.timerBadge, badge.w, badge.h, cookBadgeActivate, 'View timer');
  m.timerBadgeHit.addEventListener('focus', function () {
    if (cookBadgeCanSelect()) cookBadgeFocus(true);
  });
  m.timerBadgeHit.addEventListener('blur', function () { cookBadgeFocus(false); });
  m.timerAnnouncement = document.createElement('div');
  m.timerAnnouncement.className = 'timer-announcement';
  m.timerAnnouncement.setAttribute('role', 'alert');
  m.root.el.appendChild(m.timerAnnouncement);
  if (typeof Audio !== 'undefined') {
    m.timerChime = new Audio('assets/sounds/timer-done.wav');
    m.timerChime.preload = 'auto';
  }
}

function cookBadgeRender() {
  var t = m.timer, badge = m.L.timerBadge;
  m.timerBadge.visible = (t.on || t.done) && (m.screen !== 'cook' || m.menuOpen);
  m.timerBadgeRing.visible = m.timerBadgeFocused && !m.menuOpen;
  m.rFocus.visible = !m.timerBadgeFocused;
  m.rHi.visible = !m.timerBadgeFocused;
  var v = m.L.home.version;
  m.homeVersion.translation = [v.x, m.screen === 'home' && m.timerBadge.visible ? badge.home[1] + badge.h + 4 : v.y];
  if (!m.timerBadge.visible) return;
  m.timerBadge.translation = m.screen === 'recipe' ? badge.recipe : badge.home;
  var selectable = cookBadgeCanSelect();
  var action = t.on ? 'view timer' : 'dismiss';
  var status = t.on ? cookClock(t.left) + ' left' : "Time's up";
  if (selectable) status += m.timerBadgeFocused ? ' · OK to ' + action : ' · ' + (t.on ? 'View timer' : 'Dismiss');
  m.timerBadgeStatus.text = status;
  m.timerBadgeStep.text = cookTimerStep();
  m.timerBadgeRecipe.text = t.title;
  m.timerBadgeHit.disabled = !selectable;
  m.timerBadgeHit.setAttribute('aria-label', t.on ? 'View timer for ' + cookTimerStep() : 'Dismiss finished timer');
}

function cookBadgeCanSelect() {
  return m.timerBadge.visible && !m.menuOpen && m.screen !== 'cook' &&
    (m.screen !== 'recipe' || m.rs.zone !== 'servingsEdit');
}

function cookBadgeFocus(focused) {
  if (m.timerBadgeFocused === focused) return;
  m.timerBadgeFocused = focused;
  if (!focused && document.activeElement === m.timerBadgeHit) m.timerBadgeHit.blur();
  if (m.screen === 'home') homeRender();
  cookBadgeRender();
}

function cookBadgeKey(key) {
  if (key === 'OK') {
    cookBadgeActivate();
    return true;
  }
  if (key === 'back' || (m.screen === 'home' ? key === 'left' || key === 'down' : key === 'right')) {
    cookBadgeFocus(false);
    return true;
  }
  return ['up', 'down', 'left', 'right'].indexOf(key) >= 0;
}

function cookBadgeActivate() {
  if (!cookBadgeCanSelect()) return;
  var t = m.timer;
  cookBadgeFocus(false);
  if (t.done) {
    cookDismissTimer();
    return;
  }
  if (m.screen !== 'recipe' || m.rec.id !== t.rid) recipeOpen(t.rpos);
  cookOpen(t.step);
}

function cookOpen(stepIdx) {
  m.cs = { sIdx: stepIdx };
  showScreen('cook');
  cookRender();
  m.cTick.control = 'start';
  cookKeepAwake();
}

function cookRender() {
  var kl = m.L.cook, r = m.rec, n = r.steps.length, i = m.cs.sIdx, s = r.steps[i];
  m.cTitle.text = r.title;
  m.cCounter.text = 'Step ' + (i + 1) + ' of ' + n;
  m.cNum.text = String(i + 1);
  m.cLead.text = s.lead;
  m.cText.text = recipeStepText(i);
  cookFitText();
  var timed = recipeStepTiming(i).timer > 0;
  if (timed && i === n - 1) {
    m.cHint.text = 'Last step   ·   OK: start or stop the timer   ·   Left: previous   ·   Play or Back: recipe';
  } else if (timed) {
    m.cHint.text = 'OK: start or stop the timer   ·   Right: next step   ·   Left: previous   ·   Play or Back: recipe';
  } else if (i === n - 1) {
    m.cHint.text = 'Last step. Enjoy your meal!   ·   Left: previous   ·   Play or Back: return to the recipe';
  } else {
    m.cHint.text = 'Right or OK: next step   ·   Left: previous   ·   Play or Back: return to the recipe';
  }
  removeKids(m.cDots);
  var total = n * kl.dots.s + (n - 1) * kl.dots.gap;
  var x0 = (1920 - total) / 2;
  for (var d = 0; d < n; d++) {
    var uri = 'images/ui/dot_off.png';
    if (d <= i) uri = 'images/ui/dot_on.png';
    mkPoster(m.cDots, uri, x0 + d * (kl.dots.s + kl.dots.gap), 0, kl.dots.s, kl.dots.s);
  }
  cookTimerRender();
}

function cookFitText() {
  var layout = m.L.cook.text;
  var size = layout.size;
  var length = m.cText.text.length;
  m.cText.font = uiFont('serif', size);
  while (size > layout.minSize && textHeight(m.cText, size, length, layout.w) > layout.h) {
    size -= 2;
    m.cText.font = uiFont('serif', size);
  }
}

function cookTimerRender() {
  var kl = m.L.cook.timer, s = recipeStepTiming(m.cs.sIdx), t = m.timer, txt = '';
  var action = '';
  var hasSource = t.on || t.done;
  if (t.on) {
    if (cookTimerIsCurrent()) action = 'Stop timer';
    else if (s.timer > 0) action = 'Switch to ' + s.timerText + ' timer';
    txt = cookClock(t.left) + ' left' + (action ? '   ·   ' + action : '');
  } else if (t.done) {
    txt = "Time's up   ·   Dismiss";
    action = 'Dismiss finished timer for ' + t.lead;
  } else if (s.timer > 0) {
    action = 'Start ' + s.timerText + ' timer';
    txt = action;
  }
  m.cTimerG.visible = (txt !== '');
  m.cTimerLabel.text = txt;
  m.cTimerLabel.translation = [70, hasSource ? 0 : 12];
  m.cTimerSource.visible = hasSource;
  if (hasSource) {
    m.cTimerSource.text = (t.rid === m.rec.id ? '' : t.title + ' · ') + cookTimerStep();
    m.cTimerProgress.width = (kl.w - 4) * (1 - t.left / t.duration);
  }
  m.cTimerProgress.visible = hasSource;
  m.cTimerHit.hidden = !action;
  if (action && m.cTimerHit.getAttribute('aria-label') !== action) {
    m.cTimerHit.setAttribute('aria-label', action);
  }
}

function cookTimerStep() {
  return 'Step ' + (m.timer.step + 1) + ' · ' + m.timer.lead;
}

function cookTimerIsCurrent() {
  var t = m.timer;
  return t.on && t.rid === m.rec.id && t.step === m.cs.sIdx;
}

function cookDismissTimer() {
  m.timer.done = false;
  m.timerAnnouncement.textContent = '';
  cookBadgeRender();
  if (m.screen === 'cook') cookTimerRender();
}

function cookNotifyTimerDone() {
  showToast("Time's up: " + m.timer.lead);
  m.timerAnnouncement.textContent = m.toastLabel.text + ', ' + m.timer.title;
  if (m.timerChime) {
    m.timerChime.currentTime = 0;
    m.timerChime.play().catch(function () { /* autoplay restrictions can block the chime */ });
  }
}

/* 75 -> "1:15", 3725 -> "1:02:05" */
function cookClock(sec) {
  var h = Math.floor(sec / 3600);
  var mn = Math.floor((sec - h * 3600) / 60);
  var sc = sec - h * 3600 - mn * 60;
  var ss = String(sc);
  if (sc < 10) ss = '0' + ss;
  if (h === 0) return mn + ':' + ss;
  var ms = String(mn);
  if (mn < 10) ms = '0' + ms;
  return h + ':' + ms + ':' + ss;
}

function cookTimerToggle() {
  var t = m.timer;
  if (t.done) {
    cookDismissTimer();
  } else if (cookTimerIsCurrent()) {
    t.on = false;
    showToast('Timer stopped');
  } else {
    cookTimerStart();
  }
}

function cookTimerStart() {
  var s = recipeStepTiming(m.cs.sIdx), lead = m.rec.steps[m.cs.sIdx].lead;
  if (lead.slice(-1) === '.') lead = lead.slice(0, -1);
  m.timer = { on: true, done: false, endMs: nowMs() + s.timer * 1000, left: s.timer,
    duration: s.timer, rid: m.rec.id, rpos: m.rs.rpos, title: m.rec.title, step: m.cs.sIdx, lead: lead };
  m.timerAnnouncement.textContent = '';
  m.cTick.control = 'start';
  showToast(s.timerText + ' timer started');
}

/* Fires every second while cook mode is open or a timer is running. */
function cookTick() {
  var t = m.timer;
  if (t.on) {
    t.left = Math.floor((t.endMs - nowMs() + 999) / 1000);
    if (t.left <= 0) {
      t.on = false;
      t.done = true;
      t.left = 0;
      cookNotifyTimerDone();
    }
  }
  cookBadgeRender();
  if (m.screen === 'cook') cookTimerRender();
  if (m.screen === 'cook' || t.on) {
    m.wakeN = m.wakeN + 1;
    if (m.wakeN >= 30) {
      m.wakeN = 0;
      cookKeepAwake();
    }
  } else {
    m.cTick.control = 'stop';
    if (m.wakeLock) { m.wakeLock.release(); m.wakeLock = null; }   // web only: let the screen sleep again
  }
}

/* Long simmering steps shouldn't let the screen sleep. Roku: roAppManager.UpdateLastKeyPressTime();
 * web: the Screen Wake Lock API where the browser has it (re-requested every 30 s, as it drops when hidden). */
function cookKeepAwake() {
  if (m.wakeLock || typeof navigator === 'undefined' || !navigator.wakeLock) return;
  navigator.wakeLock.request('screen').then(function (l) {
    m.wakeLock = l;
    l.addEventListener('release', function () { m.wakeLock = null; });
  }).catch(function () { /* not allowed (e.g. file:// or hidden tab): fine */ });
}

function cookKey(key) {
  var n = m.rec.steps.length;
  if (key === 'left' || key === 'rewind' || key === 'up') {
    if (m.cs.sIdx > 0) m.cs.sIdx = m.cs.sIdx - 1;
  } else if (key === 'OK' && (recipeStepTiming(m.cs.sIdx).timer > 0 || m.timer.done)) {
    cookTimerToggle();
  } else if (key === 'right' || key === 'fastforward' || key === 'down' || key === 'OK') {
    if (m.cs.sIdx < n - 1) {
      m.cs.sIdx = m.cs.sIdx + 1;
    } else if (key === 'OK') {
      showToast('Bon appétit!');
    }
  } else if (key === 'play' || key === 'back') {
    showScreen('recipe');
    recipeFocusStep(m.cs.sIdx);
    return true;
  } else {
    return false;
  }
  cookRender();
  return true;
}
