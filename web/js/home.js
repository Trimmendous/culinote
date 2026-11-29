/* Restaurant-menu Home. Mirrors roku/components/Home.brs. */
'use strict';

function homeBuild() {
  var hl = m.L.home, cc = m.L.colors, f = hl.filter, v = hl.version;
  var accent = '0x732E29FF';
  m.homeG = mkGroup(m.root, 0, 0);
  m.homeG.visible = false;
  m.homeBg = mkPoster(m.homeG, hl.bg, 0, 0, 1920, 1080);
  var filter = mkGroup(m.homeG, f.x, f.y);
  m.homeFilterFocus = mkRect(filter, '0xC6A27377', -2, -2, f.w + 4, f.h + 4);
  m.homeFilterBody = mkRect(filter, '0x37231BFF', 0, 0, f.w, f.h);
  m.homeFilterLabel = mkLabel(filter, '', 'serifBold', 25, cc.goldLight, 0, 6, f.w, 'center', 0);
  m.homeFilterHit = webHit(filter, f.w, f.h, homeOpenFilter, 'Ingredients to avoid');
  m.homeFilterHit.classList.add('book-action', 'book-action-dark');
  m.homeFilterNote = mkLabel(m.homeG, '', 'serif', 23, '0xE1C79FFF', f.x + f.w + 22, f.y + 8, 720, 'left', 0);
  m.homeOptions = mkGroup(m.homeG, v.x, v.y - 4);
  m.homeVersion = mkLabel(m.homeOptions, '', 'serif', v.size, '0xE9D4B0FF', 0, 4, v.w - 12, 'right', 0);
  m.homeOptionsHit = webHit(m.homeOptions, v.w, 41, menuShow, 'Options');
  m.homeOptionsHit.classList.add('book-action', 'book-action-dark');

  mkLabel(m.homeG, 'Culinote', 'masthead', 109, accent, 206, 170, 698, 'center', 0);
  mkLabel(m.homeG, 'Recipe Menu', 'serif', 29, accent, 206, 274, 698, 'center', 0);
  m.homeFeature = mkGroup(m.homeG, 0, 0);
  var photo = hl.photo;
  mkRect(m.homeFeature, '0xB18B5EFF', photo.x, photo.y, photo.w, photo.h);
  mkRect(m.homeFeature, '0xF7EBD5FF', photo.x + 1, photo.y + 1, photo.w - 2, photo.h - 2);
  m.homePhoto = mkThumb(m.homeFeature, '', photo.x + 8, photo.y + 8, photo.w - 16, photo.h - 16);
  m.homeTitle = mkLabel(m.homeFeature, '', 'serifBold', 46, accent, photo.x, 714, photo.w, 'center', 0);
  m.homeDescription = mkLabel(m.homeFeature, '', 'serif', 27, cc.inkSoft, photo.x + 12, 772, photo.w - 24, 'center', 2);
  mkLabel(m.homeFeature, 'Open recipe ›', 'serif', 25, accent, 477, 854, 154, 'center', 0);
  mkRect(m.homeFeature, '0xBC9864FF', 488, 890, 132, 1);
  webHit(mkGroup(m.homeFeature, photo.x, photo.y), photo.w, photo.h, function () { homeActivate(false); }, 'Open featured recipe')
    .classList.add('book-action');
  webHit(mkGroup(m.homeFeature, 477, 851), 154, 40, function () { homeActivate(false); }, 'Open recipe')
    .classList.add('book-action');

  m.homeSectionTitle = mkLabel(m.homeG, '', 'serif', 76, accent, 1025, 189, 645, 'left', 0);
  m.homeTotalLabel = mkLabel(m.homeG, 'TOTAL TIME', 'serif', 18, cc.inkSoft, 1562, 242, 154, 'right', 0);
  mkRect(m.homeG, '0xC6A773FF', 1025, 290, 691, 1);
  mkRect(m.homeG, '0xC6A773FF', 1025, 295, 691, 1);
  m.homeEmpty = mkLabel(m.homeG, 'No recipes match these exclusions.', 'serif', 30, cc.inkSoft, 1025, 331, 690, 'left', 2);
  var list = hl.list;
  m.homeItems = [];
  for (var i = 0; i < hl.pageSize; i++) {
    var g = mkGroup(m.homeG, list.x, list.y + i * list.rowH);
    var hi = mkRect(g, '0xB3793C23', 0, 0, list.w, list.rowH - 1);
    var edge = mkRect(g, accent, 0, 0, 3, list.rowH - 1);
    var item = {
      group: g, hi: hi, edge: edge,
      photo: mkThumb(g, '', 10, 15, list.thumbW, list.thumbH),
      title: mkLabel(g, '', 'serifBold', 32, cc.ink, 125, 9, list.w - 234, 'left', 0),
      desc: mkLabel(g, '', 'serif', 23, cc.inkSoft, 125, 53, list.w - 234, 'left', 2),
      time: mkLabel(g, '', 'serif', 23, accent, list.w - 105, 14, 93, 'right', 2)
    };
    mkRect(g, '0xB9956466', 0, list.rowH - 1, list.w, 1);
    item.hit = webHit(g, list.w, list.rowH, homeClick.bind(null, i), 'Open recipe');
    item.hit.addEventListener('mouseenter', homeHover.bind(null, i));
    item.hit.addEventListener('focus', homeHover.bind(null, i));
    m.homeItems.push(item);
  }

  mkRect(m.homeG, '0xC6A773FF', 1025, 833, 691, 1);
  m.homePrevious = mkLabel(m.homeG, '‹ Previous', 'serif', 24, accent, 1025, 849, 105, 'left', 0);
  m.homePageNumber = mkLabel(m.homeG, '', 'serif', 24, cc.inkSoft, 1211, 849, 320, 'center', 0);
  m.homeNext = mkLabel(m.homeG, 'Next ›', 'serif', 24, accent, 1649, 849, 67, 'right', 0);
  m.homePreviousHit = webHit(mkGroup(m.homeG, 1016, 846), 114, 39, function () { homeTurnPage(-1); }, 'Previous page');
  m.homeNextHit = webHit(mkGroup(m.homeG, 1649, 846), 76, 39, function () { homeTurnPage(1); }, 'Next page');
  m.homePreviousHit.classList.add('book-action');
  m.homeNextHit.classList.add('book-action');
  m.homeTabs = mkGroup(m.homeG, hl.tabs.x, hl.tabs.y);

  var order = hl.sectionOrder.filter(function (category) { return m.D.categories.includes(category); });
  order = order.concat(m.D.categories.filter(function (category) { return !order.includes(category); }));
  m.homeCategories = order.map(function (category) {
    var items = [];
    m.D.recipes.forEach(function (recipe, index) {
      if (recipe.category === category) items.push(index);
    });
    return {title: category, items: items};
  });
  m.homeAvoid = loadIngredientExclusions();
  homeApplyFilter();
}

function homeApplyFilter() {
  var oldPage = m.hs ? m.hs.row : 0;
  var oldRow = m.rows && m.rows[oldPage];
  var oldRecipe = oldRow ? oldRow.items[m.hs.cols[oldPage]] : -1;
  m.rows = [];
  m.homeSections = [];
  m.homeMatches = [];
  var capacity = m.L.home.pageSize;
  m.homeCategories.forEach(function (category) {
    var items = category.items.filter(function (index) {
      return !recipeAt(index).ingredientFilters.some(function (ingredient) { return m.homeAvoid[ingredient]; });
    });
    if (!items.length) return;
    var section = {title: category.title, first: m.rows.length, count: Math.ceil(items.length / capacity)};
    var sectionIndex = m.homeSections.length;
    m.homeSections.push(section);
    for (var offset = 0; offset < items.length; offset += capacity) {
      m.rows.push({title: category.title, section: sectionIndex, number: offset / capacity + 1,
        items: items.slice(offset, offset + capacity)});
    }
    m.homeMatches = m.homeMatches.concat(items);
  });
  m.hs = {row: Math.max(0, Math.min(oldPage, m.rows.length - 1)),
    cols: m.rows.map(function () { return 0; }), zone: m.rows.length ? 'items' : 'filter', tabIndex: 0};
  if (oldRow) {
    var sameSection = m.homeSections.find(function (section) { return section.title === oldRow.title; });
    if (sameSection) m.hs.row = sameSection.first + Math.min(oldRow.number, sameSection.count) - 1;
    homeFocusRecipe(oldRecipe);
  }
  if (m.menuOpen) m.hs.zone = 'filter';
  homeBuildTabs();
  homeRender();
}

function homeBuildTabs() {
  removeKids(m.homeTabs);
  var tabs = m.L.home.tabs, count = m.homeSections.length;
  m.homeTabNodes = [];
  if (!count) return;
  var width = (tabs.w - (count - 1) * tabs.gap) / count;
  m.homeSections.forEach(function (section, index) {
    var group = mkGroup(m.homeTabs, index * (width + tabs.gap), 0);
    var border = mkRect(group, '0xB7915B63', 0, 0, width, tabs.h);
    var fill = mkRect(group, '0x1A100AFF', 1, 1, width - 2, tabs.h - 2);
    mkLabel(group, section.title, 'serif', tabs.size, '0xF2DFC1FF', 0, 9, width, 'center', 0);
    var marker = mkRect(group, '0xBD8C57FF', 1, tabs.h - 4, width - 2, 3);
    var hit = webHit(group, width, tabs.h, homeJumpSection.bind(null, index), section.title);
    hit.classList.add('book-action', 'book-action-dark');
    m.homeTabNodes.push({border: border, fill: fill, marker: marker, hit: hit});
  });
}

function homeRender() {
  var hs = m.hs, row = m.rows[hs.row], cc = m.L.colors;
  var names = m.D.ingredientFilters.filter(function (name) { return m.homeAvoid[name]; });
  var f = m.L.home.filter, filterWidth = names.length ? f.activeW : f.w;
  m.homeFilterFocus.width = filterWidth + 4;
  m.homeFilterBody.width = filterWidth;
  m.homeFilterLabel.width = filterWidth;
  m.homeFilterHit.style.width = filterWidth + 'px';
  m.homeFilterNote.translation = [f.x + filterWidth + 22, f.y + 8];
  m.homeFilterFocus.visible = hs.zone === 'filter' && !m.timerBadgeFocused;
  m.homeFilterLabel.text = names.length ? 'Filter recipes · Active' : 'Filter recipes';
  m.homeFilterNote.text = names.length ? 'Avoiding ' + names.slice(0, 2).join(', ') +
    (names.length > 2 ? ' +' + (names.length - 2) + ' more' : '') : '';
  m.homeFeature.visible = Boolean(row);
  m.homeTotalLabel.visible = Boolean(row);
  m.homeEmpty.visible = !row;
  m.homeSectionTitle.text = row ? row.title : 'Recipes';
  m.homePrevious.color = hs.row > 0 ? '0x732E29FF' : '0x947752FF';
  m.homeNext.color = hs.row < m.rows.length - 1 ? '0x732E29FF' : '0x947752FF';
  m.homePreviousHit.disabled = hs.row === 0;
  m.homeNextHit.disabled = hs.row >= m.rows.length - 1;
  m.homePageNumber.text = '';
  if (row) {
    var section = m.homeSections[row.section];
    m.homePageNumber.text = section.count > 1 ? 'Section page ' + row.number + ' of ' + section.count :
      (hs.row + 1) + ' / ' + m.rows.length;
  }
  m.homeItems.forEach(function (item, index) {
    item.group.visible = Boolean(row && index < row.items.length);
    if (!item.group.visible) return;
    var recipe = recipeAt(row.items[index]);
    var focused = hs.zone === 'items' && !m.timerBadgeFocused && hs.cols[hs.row] === index;
    item.hi.visible = focused;
    item.edge.visible = focused;
    item.photo.uri = 'pkg:/' + recipe.thumb;
    item.title.text = recipe.title;
    item.title.color = focused ? '0x732E29FF' : cc.ink;
    item.title.font = uiFont('serifBold', recipe.title.length > 29 ? 29 : 32);
    item.desc.text = recipe.description;
    item.time.text = recipe.totalText;
    item.hit.setAttribute('aria-label', 'Open ' + recipe.title);
  });
  m.homeTabNodes.forEach(function (tab, index) {
    var active = row && row.section === index;
    var focused = hs.zone === 'sections' && hs.tabIndex === index && !m.timerBadgeFocused;
    tab.marker.visible = active;
    tab.border.color = focused ? '0xECD2A6FF' : (active ? '0xD2A879FF' : '0xB7915B63');
    tab.fill.color = focused ? '0x774637FF' : (active ? '0x54261FFF' : '0x1A100AFF');
    if (active) tab.hit.setAttribute('aria-current', 'page');
    else tab.hit.removeAttribute('aria-current');
  });
  if (row) {
    var recipe = recipeAt(row.items[hs.cols[hs.row]]);
    m.homePhoto.uri = 'pkg:/' + recipe.image;
    m.homeTitle.text = recipe.title;
    m.homeTitle.font = uiFont('serifBold', recipe.title.length > 30 ? 42 : 46);
    m.homeDescription.text = recipe.description;
  }
}

function homeOpenFilter() {
  if (m.menuOpen) return;
  m.hs.zone = 'filter';
  homeRender();
  menuShowFilter();
}

function homeFocusRecipe(rpos) {
  for (var r = 0; r < m.rows.length; r++) {
    var col = m.rows[r].items.indexOf(rpos);
    if (col < 0) continue;
    m.hs.row = r;
    m.hs.cols[r] = col;
    m.hs.zone = 'items';
    return;
  }
}

function homeAdjacentRecipe(rpos, direction) {
  var items = m.homeMatches;
  if (!items.length) return rpos;
  var col = items.indexOf(rpos);
  return col < 0 ? items[0] : items[(col + direction + items.length) % items.length];
}

function homeTurnPage(offset) {
  var next = m.hs.row + offset;
  if (m.menuOpen || next < 0 || next >= m.rows.length) return;
  m.hs.row = next;
  m.hs.zone = 'items';
  homeRender();
}

function homeJumpSection(index) {
  if (m.menuOpen) return;
  m.hs.row = m.homeSections[index].first;
  m.hs.zone = 'items';
  homeRender();
}

function homeActivate(cook) {
  var row = m.rows[m.hs.row];
  if (!row || m.menuOpen) return;
  if (m.homeG.el.contains && m.homeG.el.contains(document.activeElement)) document.activeElement.blur();
  recipeOpen(row.items[m.hs.cols[m.hs.row]]);
  if (cook) cookOpen(0);
}

function homeKey(key) {
  if (m.homeG.el.contains && m.homeG.el.contains(document.activeElement)) document.activeElement.blur();
  var hs = m.hs, row = m.rows[hs.row], col = hs.cols[hs.row];
  if (m.timerBadge.visible && hs.zone === 'filter' && (key === 'up' || key === 'right')) {
    cookBadgeFocus(true);
    return true;
  }
  if (key === 'back') {
    m.top.exitApp = true;
    return true;
  }
  if (hs.zone === 'filter') {
    if (key === 'OK') homeOpenFilter();
    else if (key === 'down' && row) hs.zone = 'items';
    else return ['up', 'down', 'left', 'right', 'play', 'rewind', 'fastforward'].includes(key);
  } else if (hs.zone === 'sections') {
    if (key === 'OK') homeJumpSection(hs.tabIndex);
    else if (key === 'up') hs.zone = 'items';
    else if (key === 'left' || key === 'rewind') hs.tabIndex = Math.max(0, hs.tabIndex - 1);
    else if (key === 'right' || key === 'fastforward') hs.tabIndex = Math.min(m.homeSections.length - 1, hs.tabIndex + 1);
    else return key === 'down' || key === 'play';
  } else if (key === 'OK' || key === 'play') {
    homeActivate(key === 'play');
    return true;
  } else if (key === 'up') {
    if (col > 0) hs.cols[hs.row] -= 1;
    else hs.zone = 'filter';
  } else if (key === 'down') {
    if (col < row.items.length - 1) hs.cols[hs.row] += 1;
    else {
      hs.zone = 'sections';
      hs.tabIndex = row.section;
    }
  } else if (key === 'left' || key === 'rewind') {
    homeTurnPage(-1);
    return true;
  } else if (key === 'right' || key === 'fastforward') {
    homeTurnPage(1);
    return true;
  } else {
    return false;
  }
  homeRender();
  return true;
}

/* Browser pointer and tab focus update the featured dish. */
function homeHover(index) {
  if (m.menuOpen || m.timerBadgeFocused || !m.rows[m.hs.row] ||
      index >= m.rows[m.hs.row].items.length) return;
  m.hs.cols[m.hs.row] = index;
  m.hs.zone = 'items';
  homeRender();
}

function homeClick(index) {
  if (m.menuOpen) return;
  homeHover(index);
  homeActivate(false);
}
