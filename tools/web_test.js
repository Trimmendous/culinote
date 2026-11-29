#!/usr/bin/env node
/* Headless test of the web clone: loads web/*.js into a tiny fake DOM and drives it with remote keys.
 * The screen logic mirrors the BrightScript, so this also exercises the Roku state machine's design
 * (it does not execute BrightScript). Run: node tools/web_test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');

/* ---------------------------------------------------------------- fake DOM */
function El(tag) {
  this.tagName = tag; this.children = []; this.parentNode = null; this.style = {}; this.className = '';
  this._text = ''; this._html = ''; this.hidden = false; this.listeners = {};
  const self = this;
  this.classList = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
  Object.defineProperty(this, 'textContent', { get() { return self._text; }, set(v) { self._text = String(v); self._html = ''; } });
  Object.defineProperty(this, 'innerHTML', { get() { return self._html; }, set(v) { self._html = String(v); self._text = String(v).replace(/<[^>]*>/g, ''); } });
}
El.prototype.appendChild = function (c) { c.parentNode = this; this.children.push(c); return c; };
El.prototype.remove = function () { if (this.parentNode) { const k = this.parentNode.children; k.splice(k.indexOf(this), 1); this.parentNode = null; } };
El.prototype.addEventListener = function (t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); };
El.prototype.removeAttribute = function () {}; El.prototype.setAttribute = function () {}; El.prototype.getAttribute = function () { return null; };
Object.defineProperty(El.prototype, 'offsetHeight', {
  get() { // estimate wrapped text height like the Roku fallback does
    const size = parseFloat(this.style.fontSize) || 0;
    if (!size || !this._text) return 0;
    const w = parseFloat(this.style.width) || 4000;
    const perLine = Math.max(1, Math.floor(w / (size * 0.48)));
    let lines = Math.ceil(this._text.length / perLine);
    if (this.style.webkitLineClamp && this.style.webkitLineClamp !== 'none') lines = Math.min(lines, +this.style.webkitLineClamp);
    if (this.style.whiteSpace === 'nowrap') lines = 1;
    return Math.round(lines * size * 1.22);
  }
});
Object.defineProperty(El.prototype, 'offsetWidth', {
  get() { const size = parseFloat(this.style.fontSize) || 0; return Math.round(this._text.length * size * 0.42); }
});
const ids = { stage: new El('div'), exit: new El('div'), 'remote-toggle': new El('button') };
ids['preview-controls'] = new El('header');
ids['remote-dock'] = new El('aside');
ids.screen = new El('main');
ids.screen.clientWidth = 1920;
ids.screen.clientHeight = 1080;
ids.exit.hidden = true;
const document = {
  readyState: 'complete',
  createElement: (t) => new El(t),
  getElementById: (id) => ids[id] || null,
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener() {},
  body: new El('body')
};
const store = {};
const requests = [];
const downloads = [];
function ReleaseRequest() { requests.push(this); }
ReleaseRequest.prototype.open = function (method, url) { this.method = method; this.url = url; };
ReleaseRequest.prototype.send = function () {};
ReleaseRequest.prototype.respond = function (status, data) {
  this.status = status;
  this.responseText = JSON.stringify(data);
  this.onload();
};
const ctx = {
  document, console, URLSearchParams, XMLHttpRequest: ReleaseRequest, open: (url) => downloads.push(url), setTimeout: (fn) => { ctx.__timers.push(fn); return ctx.__timers.length; },
  clearTimeout() {}, setInterval: () => 1, clearInterval() {}, __timers: [], innerWidth: 1920, innerHeight: 1080, location: { search: '' },
  addEventListener() {},
  localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } }
};
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ['recipes.js', 'js/ui.js', 'js/home.js', 'js/recipe.js', 'js/cook.js', 'js/menu.js', 'js/app.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'web', f), 'utf8'), ctx, { filename: 'web/' + f });
}

/* ---------------------------------------------------------------- helpers */
let passed = 0;
const fails = [];
function ok(cond, msg) { if (cond) passed++; else fails.push(msg); }
const run = (code) => vm.runInContext(code, ctx);
const press = (...keys) => keys.forEach((k) => run(`pressKey(${JSON.stringify(k)})`));
const M = () => run('m');
const S = (x) => JSON.parse(JSON.stringify(x));
function onStage(n) {
  const [x, y] = n.translation; return x >= 0 && y >= 0 && x + n.width <= 1920 && y + n.height <= 1080;
}
function focusVisible(label) {
  const m = M();
  if (m.menuOpen) {
    const lv = m.mstack[m.mstack.length - 1];
    ok(lv.sel === -1 ? m.mBackFocus.visible && !m.mFocus.visible : lv.sel >= 0 && lv.sel < lv.items.length,
      label + ': menu focus off-list');
    return;
  }
  if (m.timerBadgeFocused) {
    ok(m.timerBadge.visible && m.timerBadgeRing.visible, label + ': timer focus is visible');
    return;
  }
  if (m.screen === 'recipe') {
    const rs = m.rs;
    const node = rs.zone === 'steps' ? m.stepNodes[rs.sIdx] : rs.zone === 'ing' ? m.ingNodes[rs.ing] : m.rFocus;
    ok(node && node.visible, label + ': focused recipe item hidden');
    ok(rs.zone !== 'ing' || !m.rec.ingredients[rs.ing].header, label + ': focus on a group heading');
    ok(onStage(m.rFocus), label + ': focus ring off screen ' + JSON.stringify(m.rFocus.translation));
    const vis = m.ingNodes.map((nd, i) => (nd.visible ? i : -1)).filter((i) => i >= 0);
    ok(!m.rec.ingredients[vis[vis.length - 1]].header, label + ': group heading orphaned at the bottom');
  } else if (m.screen === 'home') {
    const hs = m.hs;
    if (hs.zone === 'filter') {
      ok(m.homeFilterFocus.visible, label + ': filter focus is visible');
      return;
    }
    ok(hs.row >= 0 && hs.row < m.rows.length, label + ': current spread is in range');
    if (hs.zone === 'sections') {
      ok(hs.tabIndex >= 0 && hs.tabIndex < m.homeSections.length, label + ': focused section is in range');
    } else {
      ok(m.homeItems[hs.cols[hs.row]].group.visible && m.homeItems[hs.cols[hs.row]].hi.visible,
        label + ': focused dish is visible');
    }
  } else if (m.screen === 'cook') {
    ok(m.cs.sIdx >= 0 && m.cs.sIdx < m.rec.steps.length, label + ': cook step out of range');
  }
}

/* ---------------------------------------------------------------- scenarios */
let m = M();
const n = m.D.recipes.length;
ok(m.screen === 'home', 'starts on Home');
const homeWordmark = m.homeG.kids.find(node => node.text === 'Culinote');
const recipeWordmark = m.recG.kids.find(node => node.text === 'Culinote');
ok(homeWordmark && recipeWordmark && homeWordmark.el.style.fontFamily === '"Culinote Masthead"' &&
  homeWordmark.el.style.fontFamily === recipeWordmark.el.style.fontFamily,
  'Home and recipe pages share the Culinote wordmark');
ok(m.rows[0].title === 'Breakfast' && m.homeMatches.length === n, 'Home opens the Breakfast spread with the full catalog');
press('up');
ok(M().hs.zone === 'filter' && M().homeFilterFocus.visible, 'Up from the first dish focuses Filter');
press('OK');
ok(M().mTitle.text === 'Ingredients to Avoid' && M().mstack[0].items[0].label === 'Clear Exclusions' &&
  M().mstack[0].items.every(item => item.act === 'avoidClear' || item.act === 'avoidToggle'),
  'Filter opens the ingredient picker directly');
press('up', 'up');
ok(M().mstack[0].sel === -1 && M().mBackFocus.visible && !M().mFocus.visible, 'Up selects the visible Back button');
press('OK');
ok(!M().menuOpen && M().screen === 'home' && M().hs.zone === 'filter', 'Back closes the picker and restores Filter focus');
ok(M().homeMatches.filter(index => M().D.recipes[index].category === 'Drinks').every(index => {
  const drink = M().D.recipes[index];
  return drink.serves === 8 && drink.steps.some(step => step.text.includes('8 cups'));
}), 'all lemonade recipes give directions for a full eight-cup pitcher');

function selectMenuItem(label) {
  const level = M().mstack[M().mstack.length - 1];
  const target = level.items.findIndex((item) => item.label === label);
  if (target < 0) throw new Error('Missing menu item: ' + label);
  const distance = target - level.sel;
  for (let i = 0; i < Math.abs(distance); i++) press(distance < 0 ? 'up' : 'down');
  press('OK');
}
press('OK');
ok(M().mTitle.text === 'Ingredients to Avoid' && M().mNote.text.includes('cross-contact'),
  'ingredient picker shows its scope for allergies');
ok(!M().mstack[0].items.some(item => item.label === 'Apply Exclusions'), 'ingredient picker has no Apply button');
selectMenuItem('Milk & Dairy');
ok(M().menuOpen && M().homeAvoid['Milk & Dairy'] && M().homeMatches.length < n,
  'selecting an exclusion filters immediately while the picker stays open');
selectMenuItem('Eggs');
press('back');
ok(!M().menuOpen && M().homeAvoid['Milk & Dairy'] && M().homeAvoid.Eggs && M().hs.zone === 'filter',
  'Back closes the picker with both exclusions still active');
ok(M().homeFilterLabel.text === 'Filter recipes · Active' &&
  M().homeFilterNote.text === 'Avoiding Milk & Dairy, Eggs', 'Home visibly names the exclusions');
ok(M().homeMatches.every(index => M().D.recipes[index].ingredientFilters
  .every(ingredient => ingredient !== 'Milk & Dairy' && ingredient !== 'Eggs')), 'matching recipes are excluded');
ok(run('loadIngredientExclusions().Eggs'), 'exclusions are persisted');
press('OK');
selectMenuItem('Eggs');
ok(!M().homeAvoid.Eggs && !run('loadIngredientExclusions().Eggs'), 'selecting a checked ingredient removes it immediately');
selectMenuItem('Fish');
ok(M().homeAvoid.Fish && !M().homeSections.some(section => section.title === 'Fish') &&
  !M().homeMatches.some(index => M().D.recipes[index].id === 'steak-seasoned-skillet-pork-chops'),
  'excluding fish removes its empty section and accounts for Worcestershire sauce');
run('m.D.ingredientFilters.forEach(name => m.homeAvoid[name] = true); homeApplyFilter()');
ok(M().rows.length === 0 && M().homeEmpty.visible && M().hs.zone === 'filter' && !M().homeFeature.visible,
  'no matches shows the empty spread and keeps Filter reachable');
selectMenuItem('Clear Exclusions');
ok(Object.keys(M().homeAvoid).length === 0 && M().homeMatches.length === n && M().homeFilterNote.text === '',
  'Clear Exclusions restores the full catalog');
press('back', 'down');

run('homeFocusRecipe(1); homeRender()');
focusVisible('home start');
press('OK');
m = M();
ok(m.screen === 'recipe' && m.rec === m.D.recipes[1], 'OK opens the focused recipe');
ok(m.rs.zone === 'steps' && m.rs.sIdx === 0, 'opening a recipe highlights Direction 1');
focusVisible('recipe open');
const rid = m.rec.id;
const firstIng = m.rs.ing;
press('left', 'OK');
ok(run(`isChecked(${JSON.stringify(rid)}, ${firstIng})`) === true, 'OK ticks an ingredient');
ok(m.ingBoxes[firstIng].uri.endsWith('check_on.png'), 'tick shows the checked box');
ok(JSON.parse(store['heirloom.checks'])[rid], 'ticks persist to storage');
press('OK');
ok(run(`isChecked(${JSON.stringify(rid)}, ${firstIng})`) === false, 'OK again unticks');

press('right', 'down');
ok(M().rs.zone === 'steps' && M().rs.sIdx === 1, 'right enters directions, down moves step');
press('play');
ok(M().screen === 'cook' && M().cs.sIdx === 1, 'Play opens cook mode at the focused step');
press('right', 'fastforward');
const advancedStep = Math.min(3, M().rec.steps.length - 1);
ok(M().cs.sIdx === advancedStep, 'right / FF advance the cook step');
press('rewind');
ok(M().cs.sIdx === advancedStep - 1, 'rewind goes back a step');
press('back');
ok(M().screen === 'recipe' && M().rs.zone === 'steps' && M().rs.sIdx === advancedStep - 1, 'Back returns to the recipe on the same step');
press('play', 'play');
ok(M().screen === 'recipe', 'Play toggles cook mode off again');

press('fastforward');
const cookbookOrder = M().homeMatches;
const start = cookbookOrder.indexOf(1);
ok(M().rec === M().D.recipes[cookbookOrder[(start + 1) % n]], 'FF goes to the next recipe in menu order');
press('rewind', 'rewind', 'rewind');
ok(M().rec === M().D.recipes[cookbookOrder[(start + n - 2) % n]], 'rewind wraps to previous recipes in menu order');

// grouped ingredients: headings are never focused
const gi = M().D.recipes.findIndex((r) => r.ingredients.some((i) => i.header));
run(`recipeOpen(${gi})`);
press('left');
ok(!M().rec.ingredients[M().rs.ing].header, 'first focus skips a group heading');
for (let i = 0; i < 30; i++) { press('down'); focusVisible('ing down ' + i); }
for (let i = 0; i < 30; i++) { press('up'); focusVisible('ing up ' + i); }
ok(M().rs.ingTop === 0, 'scrolling back up reveals the first heading');
ok(M().rs.zone === 'back', 'Up from the first ingredient reaches Serves and then Back');
press('down');
ok(M().rs.zone === 'servings', 'Down from Back restores Serves focus');
press('down');

// options menu: update, theme, reset
press('OK');
ok(run(`Object.keys(m.checks[m.rec.id] || {}).length`) === 1, 'tick before reset');
press('options');
ok(M().menuOpen, 'Options opens the menu');
const settingsItems = ['Update Now', 'Theme', 'Reset Checkboxes'];
ok(JSON.stringify(M().mstack[0].items.map((item) => item.label)) === JSON.stringify(settingsItems),
  'recipe settings exposes exactly update, theme and reset');
const published = { tag_name: 'v2.0.0', assets: [{ name: 'culinote-roku.zip' }, { name: 'culinote-fire-tv.apk' }] };
press('OK');
const latest = requests[requests.length - 1];
ok(latest.url === M().D.app.latestRelease && downloads.length === 0, 'Update Now checks the release before downloading');
latest.respond(200, published);
ok(M().mTitle.text === 'Confirm Update' && M().mNote.text.includes('v2.0.0') && downloads.length === 0,
  'a newer release shows the exact version before downloading');
press('back');
ok(!M().menuOpen && M().screen === 'recipe' && downloads.length === 0, 'Back exits update confirmation and preserves the underlying screen');
press('options', 'OK');
requests[requests.length - 1].respond(200, published);
press('OK');
ok(downloads[0] === M().D.app.releases + '/download/v2.0.0/culinote-roku.zip', 'Confirm opens the versioned download directly');
run('m.fireTv = true');
press('options', 'OK');
requests[requests.length - 1].respond(200, published);
press('OK');
ok(downloads[1] === M().D.app.releases + '/download/v2.0.0/culinote-fire-tv.apk', 'Fire TV selects the APK');
run('m.fireTv = false');
press('options', 'OK');
requests[requests.length - 1].respond(404, {});
ok(M().mNote.text.includes('no public release') && downloads.length === 2, 'a missing release never starts a download');
press('back', 'options', 'OK', 'back');
requests[requests.length - 1].respond(200, published);
ok(!M().menuOpen && downloads.length === 2, 'a response after Back cannot reopen the menu');
press('options', 'down', 'OK');
ok(M().mTitle.text === 'Theme', 'Theme opens the picker');
press('down', 'OK');
ok(!M().menuOpen && M().themeName === 'midnight' && run('loadTheme()') === 'midnight'
  && M().homeBg.uri === M().L.home.nightBg && M().recipeBg.uri === M().L.recipe.nightBg && M().cookBg.uri === M().L.cook.nightBg,
  'Midnight updates all three backgrounds and persists the choice');
press('options', 'down', 'OK');
ok(M().mstack[1].sel === 1, 'theme menu selects the saved theme');
press('up', 'OK');
ok(M().themeName === 'classic' && run('loadTheme()') === 'classic', 'Classic restores the original appearance');
press('options', 'down', 'down', 'OK');
ok(!M().menuOpen && run(`Object.keys(m.checks[m.rec.id] || {}).length`) === 0, 'Reset checkboxes clears this recipe');
ok(M().toast.visible, 'toast confirms the reset');
press('OK', 'play', 'options');
ok(M().screen === 'cook' && JSON.stringify(M().mstack[0].items.map((item) => item.label)) === JSON.stringify(settingsItems),
  'cook mode exposes the same three settings');
press('back', 'back', 'back', 'options');
ok(M().screen === 'home' && JSON.stringify(M().mstack[0].items.map((item) => item.label)) === JSON.stringify(settingsItems),
  'home exposes the same three settings');
press('down', 'down', 'down');
ok(M().mstack[0].sel === 2, 'menu selection stops at Reset Checkboxes');
press('OK');
ok(!M().menuOpen && Object.keys(JSON.parse(store['heirloom.checks'])).length === 0,
  'Reset Checkboxes from home clears all checklists');
press('options', 'options');
ok(!M().menuOpen, 'Options again closes the menu');
press('options', 'back');
ok(!M().menuOpen, 'Back closes the root menu');

// home back = exit, any key reopens (web)
press('back');
ok(M().top.exitApp === true && ids.exit.hidden === false, 'Back on Home exits the channel');
press('OK');
ok(M().top.exitApp === false && ids.exit.hidden === true, 'web: a key reopens after exit');

// Check all 12 serving sizes for every recipe across the recipe card and cook mode.
run('m.serveCounts = Object.create(null)');
{
  const pork = M().D.recipes.findIndex((recipe) => recipe.id === 'steak-seasoned-skillet-pork-chops');
  run(`recipeOpen(${pork})`);
  const ri = 'm.rs.ing';
  press('left', 'OK', 'up');
  ok(M().rs.zone === 'servings' && M().rServes === 4 && M().rServingsInput.readOnly && M().rServingsUp.disabled,
    'highlighting Serves leaves the count locked until OK');
  press('OK');
  for (let i = 4; i < 8; i++) press('up');
  ok(M().rs.zone === 'servingsEdit' && M().rServingsInput.value === '8' && M().rServes === 4 &&
    run('recipeStepText(0)').includes('2 tablespoons Worcestershire'),
    'remote changes the draft while directions keep the confirmed quantity');
  press('OK');
  ok(M().rServes === 8 && run('recipeStepText(0)').includes('4 tablespoons Worcestershire'),
    'OK confirms the count and scales the marinade');
  ok(M().rs.zone === 'ing' && run(`isChecked(m.rec.id, ${ri})`), 'confirming servings preserves checks and restores ingredient focus');
  press('OK', 'right', 'up', 'OK');
  ok(M().rs.zone === 'servingsEdit', 'Up from first direction reaches Serves and OK unlocks it');
  run('m.rServingsDown.listeners.click[0]()');
  ok(M().rServingsInput.value === '7' && M().rServes === 8, 'serving arrow click decreases only the draft');
  press('back');
  ok(M().screen === 'recipe' && M().rs.zone === 'servings' && M().rServingsInput.value === '8',
    'Back cancels editing and restores the confirmed count');
  press('OK');
  M().rServingsInput.value = '99';
  press('OK');
  ok(M().rServes === 12 && M().rs.zone === 'steps' && M().rs.sIdx === 0, 'typed confirmation caps at 12 and restores directions');
  press('up', 'OK');
  M().rServingsInput.value = '0';
  press('OK');
  ok(M().rServes === 1 && M().rServingsDown.disabled, 'typed confirmation stops at 1');
  press('back');
  run(`recipeOpen(${pork})`);
  ok(M().rServes === 1 && M().rs.zone === 'steps' && M().rs.sIdx === 0, 'reopening returns to Direction 1 with the saved serving count');
  run('delete m.serveCounts[m.rec.id]');
}
const portionDirections = {
  'argentine-beef-empanadas': [2, '1/6 lb beef', '2 lb beef'],
  'baked-cod-with-tomatoes': [1, '1 cod fillet', '12 cod fillets'],
  'bitters-heavy-lemonade': [3, 'holds 1 cup', 'holds 12 cups'],
  'blueberry-buttermilk-pancakes': [1, '½ cup buttermilk, ½ egg', '6 cups buttermilk, 6 eggs'],
  'chicken-broccoli-rice-bake': [4, '½ cup cooked rice, 1/3 cup shredded cooked chicken', '6 cups cooked rice, 4 cups shredded cooked chicken'],
  'creamy-chicken-and-wild-rice': [1, '1/8 cup wild rice and 1 cup broth', '1½ cups wild rice and 12 cups broth'],
  'crusty-french-baguettes': [0, '2/3 cup bread flour', '8 cups bread flour'],
  'garlic-butter-baked-salmon': [1, '¾ Tbsp melted butter', '9 Tbsp melted butter'],
  'grandmas-apple-crumble': [1, '5/12 lb apples', '5 lb apples'],
  'huevos-rancheros': [4, '2 eggs across 1 batch', '24 eggs across 6 batches'],
  'irish-soda-bread': [1, '½ cup flour', '6 cups flour'],
  'italian-beef-rigatoni-skillet': [2, '1/5 lb beef', '2 2/5 lb beef'],
  'jamaican-rice-and-peas': [0, '¼ cup rice', '3 cups rice'],
  'lemon-chicken-and-rice': [3, '7/16 cup broth', '5¼ cups broth'],
  'midwest-lemonade-shake-up': [4, 'pitcher to 1 cup', 'pitcher to 12 cups'],
  'pan-seared-trout-almondine': [0, '1 trout fillet', '12 trout fillets'],
  'parmesan-mushroom-risotto': [3, '3/8 cup Arborio rice', '4½ cups Arborio rice'],
  'penne-alla-vodka': [0, '3 oz penne', '36 oz penne'],
  'provencal-ratatouille': [0, '1/6 lb cubed eggplant', '2 lb cubed eggplant'],
  'steak-seasoned-skillet-pork-chops': [0, '½ tablespoon Worcestershire sauce', '6 tablespoons Worcestershire sauce'],
  'strawberry-lemonade': [5, 'measures 1 cup', 'measures 12 cups'],
  'tuscan-lemon-chicken-piccata': [0, 'make 2 thin cutlets', 'make 24 thin cutlets'],
  'vanilla-cream-cheese-cupcakes': [0, '1 standard muffin cup', '12 standard muffin cups'],
};
for (let r = 0; r < n; r++) {
  run(`recipeOpen(${r})`);
  const rec = M().rec;
  ok(M().rServes === rec.serves && rec.serves <= 12 && rec.servingVariants.length === 12, rec.id + ': recipe starts at its default and supports 12');
  const portionExample = portionDirections[rec.id];
  const renderedPortions = new Set();
  for (let count = 1; count <= 12; count++) {
    run(`recipeSetServings(${count})`);
    const variant = rec.servingVariants[count - 1];
    ok(M().rServingsInput.value === String(count), rec.id + ': serving count ' + count);
    ok(M().rMeta[0].text === variant.prepText && M().rMeta[1].text === variant.cookText,
      rec.id + ': time estimates at ' + count);
    if (portionExample) {
      const [stepIndex, single, dozen] = portionExample;
      const directions = run(`recipeStepText(${stepIndex})`);
      if (count === 1) ok(directions.includes(single), rec.id + ': directions give the quantity for one serving');
      if (count === 12) ok(directions.includes(dozen), rec.id + ': directions give the quantity for twelve servings');
      renderedPortions.add(directions);
    }
    rec.ingredients.forEach((item, i) => {
      const label = M().ingNodes[i].kids.find((node) => node.type === 'Label');
      ok(label.text === (variant.ingredients[i] || item.text), rec.id + ': ingredient ' + i + ' at ' + count);
    });
    rec.steps.forEach((step, i) => {
      const label = M().stepNodes[i].kids.find((node) => node.type === 'MultiStyleLabel');
      const expected = variant.steps[i] || step.text;
      ok(label.text === step.lead + ' ' + expected, rec.id + ': direction ' + i + ' at ' + count);
      run(`m.cs = { sIdx: ${i} }; cookRender()`);
      ok(M().cText.text === expected && M().cText.boundingRect().height <= M().L.cook.text.h, rec.id + ': cook text ' + i + ' at ' + count);
      const timing = variant.timers[i] || step;
      ok(M().cTimerLabel.text === (timing.timer > 0 ? 'Start ' + timing.timerText + ' timer' : ''),
        rec.id + ': timer offer matches the selected size for step ' + i + ' at ' + count);
    });
  }
  if (portionExample) ok(renderedPortions.size === 12, rec.id + ': directions change for all 12 serving sizes');
  run('delete m.serveCounts[m.rec.id]');
}

{
  const open = (id) => run(`recipeOpen(m.D.recipes.findIndex((r) => r.id === '${id}'))`);
  open('chicken-broccoli-rice-bake');
  ok(run('recipeStepText(0)').includes('2 cups shredded cooked chicken, 1½ cups milk and ½ cup chicken broth'),
    'six servings show chicken, milk and broth in the opening direction');
  ok(run('recipeStepText(3)').includes('1½ cups milk and ½ cup chicken broth'), 'six servings give the default sauce amounts');
  run('recipeSetServings(12)');
  ok(run('recipeStepText(0)').includes('two baking dishes') &&
    run('recipeStepText(0)').includes('4 cups shredded cooked chicken, 3 cups milk and 1 cup chicken broth') &&
    run('recipeStepText(1)').includes('6 cups broccoli florets in 2 batches') &&
    run('recipeStepText(2)').includes('4 Tbsp flour') &&
    run('recipeStepText(3)').includes('3 cups milk and 1 cup chicken broth') &&
    run('recipeStepText(4)').includes('1 cup crushed crackers'), 'double rice bake scales each cooking stage');
  run('recipeSetServings(1); cookOpen(5)');
  ok(M().cText.text.includes('17 minutes') && M().cText.text.includes('165°F'), 'small rice bake checks earlier at the same doneness temperature');
  open('steak-seasoned-skillet-pork-chops');
  ok(M().rMeta[0].text === '25 min' && M().rMeta[1].text === '35 min', 'pork keeps its default time estimates');
  run('recipeSetServings(12); cookOpen(4)');
  ok(M().rMeta[0].text === '43 min' && M().rMeta[1].text === '58 min' && M().cText.text.includes('3 batches'),
    '12 pork servings add prep work and two skillet batches to the estimate');
  ok(M().cTimerLabel.text === 'Start 3 min timer', 'pork searing timer covers one batch');
  open('irish-soda-bread');
  run('recipeSetServings(4); cookOpen(5)');
  ok(M().cText.text.includes('20 minutes') && M().cTimerLabel.text === 'Start 20 min timer',
    'a smaller soda bread has an earlier check-in in directions and cook mode');
  press('OK');
  ok(M().timer.left === 1200, 'a smaller loaf starts a 20-minute countdown');
  press('OK');
  run('recipeSetServings(8); cookOpen(5)');
  ok(M().cText.text.includes('35 minutes') && M().cTimerLabel.text === 'Start 35 min timer',
    'the default soda bread retains the original check-in');
  open('midwest-lemonade-shake-up');
  run('recipeSetServings(12)');
  ok(M().rMeta[1].text === 'None' && run('recipeStepText(2)').includes('6 batches'),
    '12 servings of lemonade change shaking batches while keeping cook time at None');
  run('m.serveCounts = Object.create(null); m.toast.visible = false');
}

// Nutrition is based on one serving and separately totals the selected batch.
{
  run("recipeOpen(m.D.recipes.findIndex((r) => r.id === 'chicken-broccoli-rice-bake')); recipeSetServings(1)");
  press('left', 'left', 'OK');
  const one = M().mstack[0].nutrition;
  ok(M().mTitle.text === 'Nutrition Estimate' && one.includes('Per serving') && M().mNutrition.kids[0].text === 'Batch total · 1 serving',
    'remote opens the nutrition estimate for the selected serving count');
  press('back');
  run('recipeSetServings(12)');
  press('OK');
  const twelve = M().mstack[0].nutrition;
  const perServing = one.split('\n\n')[1];
  const kcal = Number(perServing.match(/(\d+) kcal/)[1]);
  const batchKcal = Number(twelve.split('Batch total · 12 servings\n')[1].match(/^(\d+) kcal/)[1]);
  ok(twelve.split('\n\n')[1] === perServing && kcal > 250 && kcal < 600 && Math.abs(batchKcal - kcal * 12) <= 6,
    'the per-serving estimate is constant and the batch estimate scales without compounded rounding');
  ok(M().rNutritionLabel.text.startsWith('12 servings · ' + batchKcal + ' kcal') &&
    M().mNutrition.kids[0].text === 'Batch total · 12 servings',
    'the recipe strip and first panel section reflect the selected batch');
  press('back');
  run('m.serveCounts = Object.create(null)');
}
ok(M().D.recipes.every(recipe => recipe.servingVariants.every(v => /protein.*carbs/.test(v.nutritionText))),
  'all recipes have nutrition estimates at every serving size');

{
  const breakfast = M().D.recipes.findIndex(recipe => recipe.id === 'eggs-bacon-and-toast');
  run(`recipeOpen(${breakfast}); recipeSetServings(4); cookOpen(0)`);
  press('OK', 'back', 'left', 'OK', 'down', 'down', 'OK', 'up');
  ok(M().rs.zone === 'swap' && M().timer.on, 'remote can focus the swap separately from the ingredient checks');
  const porkSummary = M().rNutritionLabel.text;
  press('OK');
  ok(!M().timer.on && M().toastLabel.text === 'Timer stopped · ingredient changed', 'swapping stops the old bacon timer');
  ok(run("recipeScaledText('ingredients', 0, m.rec.ingredients[0].text)") === '8 slices turkey bacon' &&
    run('recipeStepTiming(0).timer') === 300 && run('recipeStepText(0)').includes('165°F') &&
    run('recipeStepText(3)').includes('turkey bacon'), 'turkey bacon scales and updates the cooking and serving steps');
  ok(M().rServes === 4 && M().rNutritionLabel.text.startsWith('4 servings · 1829 kcal') &&
    M().rNutritionLabel.text !== porkSummary && M().servingVariant.nutritionText.includes('Per serving\n457 kcal'),
    'both nutrition estimates update without changing the serving count');
  ok(!run("isChecked(m.rec.id, 0)") && run("isChecked(m.rec.id, 1)"), 'only the swapped ingredient is unchecked');
  ok(run('loadRecipeSwaps()[m.rec.id]') === true, 'the substitution is saved');
  run('m.homeAvoid.Pork = true; homeApplyFilter()');
  ok(M().homeMatches.includes(breakfast), 'the Pork exclusion keeps the turkey bacon version');
  press('OK');
  ok(!M().homeMatches.includes(breakfast) && M().rNutritionLabel.text === porkSummary, 'swapping back restores pork nutrition and exclusion');
  run(`delete m.homeAvoid.Pork; homeApplyFilter(); delete m.serveCounts[m.rec.id]; setChecked(m.rec.id, 1, false)`);
}

{
  run("recipeOpen(m.D.recipes.findIndex((r) => r.id === 'steak-seasoned-skillet-pork-chops'))");
  ok(M().rStepCount.text === 'Step 1 of 9', 'recipe highlights the first direction');
  const visibleSteps = M().stepNodes.filter(node => node.visible).length;
  ok(M().rStepMore.visible && M().rStepMoreLabel.text === 'Scroll down for more' &&
    visibleSteps >= 3 && M().rStepRange.text === 'Showing 1–' + visibleSteps + ' of 9 steps',
    'long recipe shows more steps and names the hidden remainder');
  press('right');
  for (let i = 0; i < M().rec.steps.length; i++) press('down');
  ok(M().stepNodes[M().rec.steps.length - 1].visible && M().rStepMoreLabel.text === 'Scroll up for earlier steps',
    'the final step is reachable by remote and the cue points back up');
  run("recipeOpen(m.D.recipes.findIndex((r) => r.id === 'garlic-butter-baked-salmon'))");
  ok(!M().rStepMore.visible && M().rStepRange.text === 'Showing 1–3 of 3 steps',
    'the scroll cue stays hidden when every step fits');
}

// exhaustive walk: every recipe, every ingredient and step, cook mode to the end
for (let r = 0; r < n; r++) {
  run(`recipeOpen(${r})`);
  const rec = M().rec;
  ok(M().rCookware.visible && M().rCookwareLabel.text === 'Cookware · ' + rec.cookwareText,
    rec.id + ': cookware is visible on the recipe card');
  focusVisible(rec.id + ' open');
  ok(M().rs.zone === 'steps' && M().rs.sIdx === 0, rec.id + ': opens on the first direction');
  press('left');
  for (let i = 0; i < rec.ingredients.length + 2; i++) { press('down'); focusVisible(rec.id + ' ing'); }
  press('right');
  for (let i = 0; i < rec.steps.length + 2; i++) { press('down'); focusVisible(rec.id + ' step'); }
  ok(M().rs.sIdx === rec.steps.length - 1, rec.id + ': can reach the last step');
  press('up', 'up', 'left', 'right');
  focusVisible(rec.id + ' zones');
  run('cookOpen(0)');
  for (let i = 0; i < rec.steps.length + 1; i++) {
    const before = M().cs.sIdx;
    const hasTimer = rec.steps[before].timer > 0;
    press(hasTimer ? 'right' : 'OK');
    focusVisible(rec.id + ' cook');
    const now = M().rec.steps[M().cs.sIdx];
    ok(M().cText.boundingRect().height <= M().L.cook.text.h, rec.id + ': full cook directions fit above the timer');
    ok(M().cTimerG.visible === (now.timer > 0 || M().timer.on || M().timer.done), rec.id + ': timer line shown only for timed steps');
  }
  if (rec.steps[rec.steps.length - 1].timer === 0) press('OK');
  else run(`showToast('x')`);
  ok(M().cs.sIdx === rec.steps.length - 1 && M().toast.visible, rec.id + ': cook mode reaches the end');
  ok(M().cText.text === rec.steps[rec.steps.length - 1].text, rec.id + ': cook text shows the step');
  press('back');
  ok(M().rs.sIdx === rec.steps.length - 1, rec.id + ': returns to last step');
  press('back');
  ok(M().screen === 'home', rec.id + ': back to Home');
}
// Page turns and section navigation with a catalog that needs several spreads per section.
{
  const defaultSize = M().L.home.pageSize;
  run('m.L.home.pageSize = 2; homeApplyFilter(); homeJumpSection(0)');
  const breakfast = M().homeSections[0];
  ok(breakfast.count === 2 && M().homeTabNodes.length === M().homeSections.length,
    'four breakfasts use two spreads and one section tab');
  ok(M().homePageNumber.text === 'Section page 1 of 2', 'first spread shows its position within Breakfast');
  press('right');
  ok(M().rows[M().hs.row].section === 0 && M().rows[M().hs.row].number === 2 &&
    M().homePageNumber.text === 'Section page 2 of 2' && M().homeTabNodes[0].marker.visible,
    'Right continues the section and keeps its tab active');
  const laterRecipe = M().rows[M().hs.row].items[0];
  press('OK', 'up', 'up');
  ok(M().rs.zone === 'back' && M().rFocus.visible, 'Up twice from Direction 1 highlights the on-screen Back button');
  press('OK');
  ok(M().rows[M().hs.row].items[M().hs.cols[M().hs.row]] === laterRecipe &&
    M().rows[M().hs.row].number === 2, 'Back restores the recipe on the second spread');
  press('right');
  ok(M().rows[M().hs.row].title === 'Mains', 'Right from the last Breakfast spread turns to the next section');
  press('down', 'down');
  ok(M().hs.zone === 'sections', 'Down from the last dish reaches the section tabs');
  focusVisible('home section tabs');
  press('left', 'OK');
  ok(M().rows[M().hs.row].title === 'Breakfast' && M().rows[M().hs.row].number === 1,
    'selecting Breakfast jumps to its first spread');
  run('homeApplyFilter()');
  ok(M().homeMatches.length === n && new Set(M().homeMatches).size === n,
    'pagination covers every matching recipe exactly once');
  run(`m.L.home.pageSize = ${defaultSize}; homeApplyFilter(); homeJumpSection(0)`);
}
// home Play goes straight to cook mode
press('play');
ok(M().screen === 'cook' && M().cs.sIdx === 0, 'Play on Home opens cook mode');
press('back', 'back');
ok(M().screen === 'home', 'two Backs return Home from cook mode');
// unknown keys are not swallowed
ok(run(`onKeyEvent('info', true)`) === false, 'unmapped keys are not handled');
ok(run(`onKeyEvent('OK', false)`) === false, 'key releases are ignored');

// cook-mode step timers
{
  const recs = M().D.recipes;
  ok(recs.every((r) => r.steps.every((st) => /\d+(\s*[–-]\s*\d+)?[\s-]*(second|minute|hour)/i.test(st.text) === (st.timer > 0))),
    'every step that names a duration has a timer, and only those');
  const penne = recs.findIndex((r) => r.id === 'penne-alla-vodka');
  ok(recs[penne].steps[1].timer === 180 && recs[penne].steps[1].timerText === '3 min', 'a 3–4 minute range gives a 3 min timer');
  ok(run('cookClock(75)') === '1:15' && run('cookClock(3725)') === '1:02:05' && run('cookClock(5)') === '0:05', 'cookClock formats m:ss and h:mm:ss');
  let T = 1000000;
  run('nowMs = function () { return __T; }');
  run('m.timerChime = { plays: 0, play: function () { this.plays++; return Promise.resolve(); } }');
  ctx.__T = T;
  run(`recipeOpen(${penne})`);
  run('cookOpen(1)');
  ok(M().cTimerG.visible && M().cTimerLabel.text === 'Start 3 min timer', 'a timed step offers its timer');
  ok(M().cTimerG.translation[0] * 2 + M().L.cook.timer.w === 1920, 'timer line is centred on screen');
  press('OK');
  ok(M().cs.sIdx === 1 && M().timer.on && M().timer.step === 1, 'OK on a timed step starts the timer instead of advancing');
  ok(M().toast.visible && M().toastLabel.text === '3 min timer started', 'a toast confirms the timer');
  ok(M().cTimerLabel.text.indexOf('3:00 left') === 0, 'countdown shows the full time at start');
  ctx.__T = T + 61500; run('cookTick()');
  ok(M().cTimerLabel.text.indexOf('1:59 left') === 0, 'countdown follows the clock, not the tick count: ' + M().cTimerLabel.text);
  ok(M().cTimerProgress.width > 0 && M().cTimerProgress.width < M().L.cook.timer.w - 4, 'elapsed time fills the progress bar');
  press('right');
  ok(M().cs.sIdx === 2 && M().cTimerLabel.text === '1:59 left   ·   Switch to 2 min timer' &&
    M().cTimerSource.text === 'Step 2 · Cook the tomato paste', 'another timed step still names the original step');
  press('back');
  ok(M().screen === 'recipe' && M().timerBadge.visible && M().timerBadgeStatus.text === '1:59 left · View timer' &&
    M().timerBadgeStep.text === 'Step 2 · Cook the tomato paste', 'the recipe corner shows the live timer');
  press('left', 'left', 'down', 'down');
  ok(M().timerBadgeFocused && !M().rFocus.visible, 'Down from Nutrition focuses the corner timer and key repeat keeps focus');
  focusVisible('recipe corner timer');
  press('right');
  ok(!M().timerBadgeFocused && M().rFocus.visible && M().rs.zone === 'nutrition', 'Right returns to the previous recipe control');
  press('down', 'OK');
  ok(M().screen === 'cook' && M().cs.sIdx === 1 && M().timer.endMs === T + 180000,
    'selecting the recipe corner timer returns to its original step and deadline');
  press('back');
  press('back');
  ok(M().screen === 'home' && M().timerBadge.visible && M().timerBadgeRecipe.text === recs[penne].title &&
    JSON.stringify(M().timerBadge.translation) === JSON.stringify(M().L.timerBadge.home),
    'Home shows the original recipe and step in its corner');
  run(`recipeOpen(${(penne + 1) % recs.length}); cookOpen(0)`);
  ok(M().cTimerSource.text === recs[penne].title + ' · Step 2 · Cook the tomato paste',
    'Cook Mode in a different recipe identifies the original recipe and step');
  press('back', 'back');
  ctx.__T = T + 180000; run('cookTick()');
  ok(!M().timer.on && M().timer.done && M().toastLabel.text === "Time's up: Cook the tomato paste" &&
    M().timerChime.plays === 1, 'time up raises a toast and chimes on Home');
  run('onToastTimer(); cookTick()');
  ok(!M().toast.visible && M().timerBadge.visible && M().timerChime.plays === 1 &&
    M().timerBadgeStatus.text === "Time's up · Dismiss", 'the corner alert stays visible and the chime plays once');
  run('m.hs.zone = "filter"; homeRender()');
  press('right', 'right');
  ok(M().timerBadgeFocused && !M().homeFilterFocus.visible && M().timerBadgeStatus.text === "Time's up · OK to dismiss",
    'Right from Filter focuses the finished timer and key repeat keeps focus');
  focusVisible('finished Home corner timer');
  press('OK');
  ok(M().screen === 'home' && !M().timerBadge.visible && !M().timer.done && M().homeFilterFocus.visible,
    'OK dismisses the Home alert and restores focus to Filter');
  run(`recipeOpen(${penne}); recipeOpenStep(1)`);
  ctx.__T += 180000;
  run('cookTick()');
  ok(M().timerChime.plays === 2, 'the next completed timer plays the chime again');
  press('back');
  ok(M().timerBadge.visible && M().timerBadgeStep.text === 'Step 2 · Cook the tomato paste',
    'a finished Cook Mode timer follows Back to the recipe');
  press('play');
  ok(M().screen === 'cook' && M().cTimerLabel.text.indexOf("Time's up") === 0, 'cook mode shows the finished timer');
  const plain = M().rec.steps.findIndex((st) => st.timer === 0);
  run(`m.cs.sIdx = ${plain}; cookRender()`);
  press('OK');
  ok(M().cs.sIdx === plain && !M().timer.done && !M().cTimerG.visible, 'OK dismisses a finished timer without skipping a step');
  press('OK');
  ok(M().cs.sIdx === plain + 1 || plain === M().rec.steps.length - 1, 'then OK advances again');
  run('cookOpen(1)');
  press('OK', 'OK');
  ok(!M().timer.on && M().toastLabel.text === 'Timer stopped', 'OK twice stops the timer');
  press('OK'); run('cookOpen(2)'); press('OK');
  ok(M().timer.on && M().timer.step === 2 && M().cTimerLabel.text.indexOf('2:00 left') === 0, 'starting another step\'s timer replaces the old one');
  press('OK');
  ok(!M().timer.on, 'and OK stops it');

  run(`recipeOpen(${penne})`);
  const timedStep = M().stepNodes[1].el.children.find(node => node.tagName === 'button');
  timedStep.listeners.click[0]({ stopPropagation() {} });
  ok(M().screen === 'cook' && M().timer.on && M().timer.step === 1, 'one click starts an unfocused timed direction');
  const deadline = M().timer.endMs;
  press('back');
  ctx.__T += 1000;
  press('OK');
  ok(M().screen === 'cook' && M().timer.endMs === deadline, 'reopening the same active timer keeps its deadline');
  M().cTimerHit.listeners.click[0]({ stopPropagation() {} });
  ok(!M().timer.on, 'the cook timer can be stopped by clicking the timer panel');
}

// Longer directions can shrink without affecting the font size of the following step.
run(`m.cText.width = 950; m.cText.text = 'Check the thicker pieces before removing them from the skillet. '.repeat(4);
  cookFitText();`);
ok(parseFloat(M().cText.el.style.fontSize) < M().L.cook.text.size
  && M().cText.boundingRect().height <= M().L.cook.text.h, 'cook text shrinks when necessary to fit');
run(`m.cText.width = m.L.cook.text.w; m.cText.text = 'Stir and serve.'; cookFitText();`);
ok(parseFloat(M().cText.el.style.fontSize) === M().L.cook.text.size, 'short directions use the normal type size again');

if (fails.length) {
  console.log(`web test FAILED: ${fails.length} of ${passed + fails.length} assertions`);
  fails.slice(0, 40).forEach((f) => console.log('  - ' + f));
  process.exit(1);
}
console.log(`web test OK (${passed} assertions: navigation, ticks, cook mode, options menu, focus never lost)`);
