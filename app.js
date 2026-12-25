const byId = id => document.getElementById(id);
const shelf = byId('shelf');
const dialog = byId('aboutDialog');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const colors = ['#d83a23', '#28567d', '#db4820', '#315d52', '#624d8b', '#a35413', '#99576d', '#636834', '#624e65', '#ae4324'];
const pad = n => String(n).padStart(2, '0');

byId('about').onclick = () => dialog.showModal();

// Keep the full source URL for attribution. Clip only the image, never the caption.
function insertArtwork(target, image) {
  const frame = document.createElement('span');
  frame.className = 'front';
  frame.append(image);
  target.append(frame);
}

function sleeve(record, i) {
  const button = document.createElement('button');
  button.className = 'sleeve';
  button.tabIndex = -1;
  button.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-label', [record.artist, record.title, record.historical && 'Архив'].filter(Boolean).join(' — '));
  button.innerHTML = `<span class="art art${i % colors.length}">
    <strong></strong><small></small></span>`;
  if (record.title.length > 12) button.querySelector('.art').classList.add('compact');
  button.querySelector('strong').textContent = record.title;
  button.querySelector('small').textContent = record.artist;
  if (record.photo || record.artwork) {
    const photo = new Image();
    photo.alt = '';
    photo.referrerPolicy = 'no-referrer';
    photo.loading = 'lazy';
    photo.onerror = () => photo.remove();
    photo.src = record.photo || record.artwork.file;
    insertArtwork(button, photo);
  }
  if (record.historical) {
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = 'Архив';
    button.append(tag);
  }
  const spine = document.createElement('span');
  spine.className = 'spine';
  const artist = document.createElement('b');
  const title = document.createElement('span');
  artist.textContent = record.artist.replace(/ \(\d+\)$/, '');
  title.textContent = record.title;
  spine.append(artist, title);
  button.style.setProperty('--ink', record.artwork?.tint || colors[i % colors.length]);
  button.title = button.getAttribute('aria-label');
  button.append(spine);
  return button;
}

// Keep the type inside the exposed semicircle. The full credits stay on the card.
function printLabel(record) {
  function block(id, raw, top) {
    const group = byId(id);
    group.replaceChildren();
    const text = raw.toUpperCase().trim();
    const chars = Array.from(text);
    const max = top ? [33, 41] : [41, 33];
    function line(value, y, width, size) {
      const t = document.createElementNS(group.namespaceURI, 'text');
      t.setAttribute('x', '85');
      t.setAttribute('y', y);
      t.setAttribute('font-size', size);
      t.textContent = value;
      group.append(t);
      if (t.getComputedTextLength() > width) {
        t.setAttribute('textLength', width);
        t.setAttribute('lengthAdjust','spacingAndGlyphs');
      }
    }
    if (chars.length <= 8) return line(text, top ? 35 : 91, 39, 9.5);
    const split = text.lastIndexOf(' ', top ? 8 : 10);
    const n = split >= 3 ? split : (top ? 7 : 9);
    const tail = text.slice(n).trim();
    const limit = top ? 10 : 8;
    let rest = tail;
    if (tail.length > limit) {
      const part = tail.slice(0,limit-1);
      const end = tail.lastIndexOf(' ', limit-1);
      rest = (end >= 4 ? tail.slice(0,end) : part.trimEnd())+'…';
    }
    line(text.slice(0,n),top ? 27 : 89,max[0],8.3);
    line(rest, top ? 36 : 98,max[1],8.3);
  }
  block('imprint',record.artist.replace(/ \(\d+\)$/,''),true);
  block('discTitle',record.title.replace(/ OST$/i,'').split(/ \(| — /)[0],false);
}

function setupWall(records, current, select) {
  const gallery = byId('gallery');
  const wall = byId('wall');
  const form = gallery.querySelector('form');
  const query = byId('find'), decade = byId('decade'), subset = byId('subset');
  const years = records.map(r => r.year ? Math.floor(r.year / 10) * 10 : 0);
  for (const year of [...new Set(years)].sort((a,b) => b-a)) {
    decade.add(new Option(year ? year + '-е' : 'Без года', String(year)));
  }
  const clean = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const search = records.map(r => clean([r.artist,r.title,r.label,r.year,r.edition,r.format,r.releaseId,r.barcode].join(' ')));
  const covers = new Map();
  let columns, scroll = 0, last;
  function cover(i) {
    if (!covers.has(i)) {
      const button = sleeve(records[i], i);
      button.tabIndex = 0;
      button.removeAttribute('aria-pressed');
      button.querySelector('.spine').className = 'caption';
      button.onclick = () => {
        last = button;
        openShelf(i);
      };
      covers.set(i, button);
    }
    return covers.get(i);
  }

  function render() {
    columns = Number(getComputedStyle(wall).getPropertyValue('--cols'));
    const terms = clean(query.value).split(' ');
    const grid = document.createDocumentFragment();
    let count = 0;
    function ledge() {
      const wood = document.createElement('div');
      wood.className = 'wood';
      wood.setAttribute('aria-hidden','true');
      grid.append(wood);
    }
    records.forEach((record, i) => {
      if (decade.value && String(years[i]) !== decade.value) return;
      if (subset.value === 'notes' && !record.note) return;
      if (subset.value === 'archive' && !record.historical) return;
      if (subset.value === 'confirmed' && record.historical) return;
      if (!terms.every(term => search[i].includes(term))) return;
      const button = cover(i);
      if (i === current()) button.setAttribute('aria-current','true');
      else button.removeAttribute('aria-current');
      grid.append(button);
      if (++count % columns === 0) ledge();
    });
    if (count % columns) ledge();
    const focused = wall.contains(document.activeElement) && document.activeElement;
    wall.replaceChildren(grid);
    if (focused && focused.isConnected) focused.focus({preventScroll:true});
    byId('found').textContent = count + ' из ' + records.length;
    byId('empty').hidden = count !== 0;
  }
  form.oninput = render;
  form.onsubmit = event => {
    event.preventDefault();
    wall.querySelector('button')?.focus();
  };
  byId('resetWall').onclick = () => {
    form.reset();
    render();
    query.focus();
  };
  window.addEventListener('resize', () => {
    if (!gallery.hidden && columns !== Number(getComputedStyle(wall).getPropertyValue('--cols'))) render();
  });

  function show(open, i = current()) {
    if (!gallery.hidden && !open) scroll = window.scrollY;
    gallery.hidden = !open;
    document.querySelector('.stage').hidden = open;
    document.querySelector('.rack').hidden = open;
    byId(open ? 'wallLink' : 'rackLink').setAttribute('aria-current','page');
    byId(open ? 'rackLink' : 'wallLink').removeAttribute('aria-current');
    if (open) {
      render();
      window.scrollTo(0, scroll);
      if (last?.isConnected && last.getBoundingClientRect().bottom > 0 && last.getBoundingClientRect().top < innerHeight) {
        last.focus({preventScroll:true});
      }
    } else {
      window.scrollTo(0, 0);
      select(i);
      byId('rackLink').focus({preventScroll:true});
    }
  }
  function openShelf(i) {
    if (gallery.hidden) return select(i);
    history.pushState(null, '', location.pathname + location.search);
    show(false, i);
  }
  byId('rackLink').onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (!gallery.hidden) openShelf(current());
  };
  window.addEventListener('hashchange', () => show(location.hash === '#collection'));
  document.querySelector('.views').hidden = false;
  if (location.hash === '#collection') show(true);
  return openShelf;
}

function display(records, source) {
  let index = 0;
  const total = records.length;
  const archived = records.filter(record => record.historical).length;
  byId('count').textContent = (total - archived) + ' в коллекции' + (archived ? ` · ${archived} в архиве` : '');
  byId('archiveInfo').hidden = !archived;
  const buttons = records.map(sleeve);
  shelf.append(...buttons);
  byId('status').hidden = !source;
  document.querySelector('main').hidden = false;

  function reveal(animate) {
    if (!byId('gallery').hidden) return;
    const current = buttons[index];
    for (const neighbor of buttons.slice(Math.max(0, index - 3), index + 4)) {
      const cover = neighbor.querySelector('img');
      if (cover) cover.loading = 'eager';
    }
    if (total === 1) return;
    const step = buttons[1].getBoundingClientRect().left - buttons[0].getBoundingClientRect().left;
    const visible = Math.floor((shelf.clientWidth - 2 * buttons[0].offsetLeft) / step);
    const left = visible < 3
      ? current.offsetLeft - (shelf.clientWidth - current.offsetWidth) / 2
      : (index - Math.floor(visible / 2)) * step;
    shelf.scrollTo({left, behavior: animate && !reduced.matches ? 'smooth' : 'instant'});
  }
  window.addEventListener('resize', () => reveal(false));

  function choose(n, keyboard = false) {
    const previous = index;
    index = (n + total) % total;
    const record = records[index];
    const current = buttons[index];
    for (const neighbor of buttons.slice(Math.max(0, index - 3), index + 4)) {
      const cover = neighbor.querySelector('img');
      if (cover) cover.loading = 'eager';
    }
    buttons[previous].setAttribute('aria-pressed', 'false');
    buttons[previous].tabIndex = -1;
    current.setAttribute('aria-pressed', 'true');
    current.tabIndex = 0;
    if (keyboard) current.focus({preventScroll: true});
    reveal(true);
    byId('position').textContent = pad(index + 1) + ' / ' + pad(total);
    for (const key of ['title', 'artist', 'label', 'year', 'edition', 'format', 'note']) {
      byId(key).textContent = record[key] || '';
    }
    byId('year').parentElement.hidden = !record.year;
    byId('label').parentElement.hidden = !record.label;
    const archived = !!record.historical;
    byId('archived').hidden = !archived;
    byId('history').hidden = !record.url && !record.synthetic;
    document.querySelector('.memo').hidden = !record.note;
    byId('edition').parentElement.hidden = !record.edition;
    const card = document.querySelector('article');
    card.classList.toggle('wide-facts', !record.edition || !!record.year && !record.label);
    card.classList.toggle('long', record.title.length > 23);
    const demo = source === 'demo' && record.synthetic;
    byId('discogs').hidden = !!demo;
    byId('discogs').textContent = record.url ? 'Data provided by Discogs. № ' + record.releaseId + ' ↗' : '';
    byId('history').querySelector('p').hidden = !archived;
    byId('history').querySelector('p').textContent = demo ? 'Тестовая запись, не из коллекции.' :
      'По данным Discogs. Наличие на полке ещё не проверено.';
    if (record.url && !demo) byId('discogs').href = record.url;
    else byId('discogs').removeAttribute('href');
    byId('speed').textContent = record.format.match(/(45|33 ⅓) RPM/)?.[1] || '';
    byId('channel').textContent = record.format.match(/Stereo|Mono/i)?.[0].toUpperCase() || '';
    if (previous !== index) {
      for (const spin of document.querySelector('.label svg').getAnimations()) spin.currentTime = 0;
    }
    printLabel(record);
    if (previous !== index || !jacket.childElementCount) {
      showPlayer(record);
      place(current, previous !== index);
    }
  }

  byId('mode').onclick = () => {
    const spines = shelf.classList.toggle('spines');
    const name = spines ? 'Показать обложки' : 'Показать корешки';
    byId('mode').title = name;
    byId('mode').querySelector('path').setAttribute('d',spines
      ? 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
      : 'M3 4v16h4V4zM10 4v16h4V4zM17 5l3 15');
    byId('mode').setAttribute('aria-label', name);
    reveal(false);
  };
  const widgets = byId('widgets');
  if (source) widgets.checked = false;
  else try { widgets.checked = localStorage.getItem('players') !== 'off'; } catch {}
  widgets.onchange = () => {
    if (!source) try { localStorage.setItem('players', widgets.checked ? 'on' : 'off'); } catch {}
    showPlayer(records[index]);
  };
  jacket.onclick = () => {
    const img = jacket.querySelector('img');
    if (!img) return;
    const large = byId('largeCover');
    large.src = img.src;
    large.alt = records[index].artist + ' — ' + records[index].title;
    byId('coverCaption').textContent = caption(records[index]);
    byId('zoom').showModal();
  };
  byId('zoom').onclick = () => byId('zoom').close();
  byId('details').onclick = () => details(records[index], buttons[index]);
  shelf.addEventListener('keydown', event => {
    if (event.code === 'Space' && !event.repeat && event.target === buttons[index]) {
      event.preventDefault();
      const target = audio ? play : byId('embed').firstElementChild || byId('externalPlayer');
      if (!target.hidden && !target.closest('[hidden]')) {
        target.scrollIntoView({block:'nearest'});
        target.focus();
      }
    }
  });
  shelf.addEventListener('wheel', event => {
    if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    if ((index === 0 && event.deltaX < 0) || (index === total - 1 && event.deltaX > 0)) return;
    event.preventDefault();
    if (event.timeStamp - lastWheel > 105) {
      choose(index + Math.sign(event.deltaX));
      lastWheel = event.timeStamp;
    }
  }, {passive:false});
  let lastWheel = -Infinity;
  buttons.forEach((button, i) => button.onclick = () => choose(i));
  for (const id of ['next', 'prev', 'shuffle']) byId(id).disabled = total === 1;
  byId('next').onclick = () => choose(index + 1);
  byId('prev').onclick = () => choose(index - 1);
  byId('shuffle').onclick = () => openShelf(index + 1 + Math.floor(Math.random() * (total - 1)));
  document.addEventListener('keydown', event => {
    if (!byId('gallery').hidden) return;
    if (event.target === seek || event.target === tracks || document.querySelector('dialog[open]') || event.altKey || event.metaKey || event.ctrlKey) return;
    const keys = {ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: total - 1};
    if (!Object.hasOwn(keys, event.key)) return;
    if (['Home', 'End'].includes(event.key) && !shelf.contains(event.target)) return;
    event.preventDefault();
    choose(keys[event.key], shelf.contains(event.target));
  });

  let start;
  shelf.onpointerdown = event => {
    if (event.pointerType === 'touch' && event.isPrimary) start = event.clientX;
  };
  shelf.onpointercancel = () => { start = undefined };
  shelf.onpointerup = event => {
    if (start === undefined || !event.isPrimary) return;
    const dx = event.clientX - start;
    start = undefined;
    if (Math.abs(dx) > 30) choose(index - Math.sign(dx));
  };
  choose(0);
  const openShelf = setupWall(records, () => index, i => choose(i));
  document.fonts.ready.then(() => printLabel(records[index]));
}

async function load() {
  try {
    const response = await fetch('./catalog.json', {cache: 'no-store'});
    if (!response.ok) throw Error(response.status);
    const records = await response.json();
    if (!Array.isArray(records) || !records.every(r =>
      ['artist','title','label','format'].every(key => typeof r?.[key] === 'string') &&
      (r.year == null || Number.isInteger(r.year)) &&
      (r.historical == null || typeof r.historical === 'boolean') &&
      (r.note == null || typeof r.note === 'string') &&
      (r.historical === true || r.releaseId != null
        ? Number.isSafeInteger(r.releaseId) && r.releaseId > 0 && r.url === 'https://www.discogs.com/release/' + r.releaseId
        : typeof r.edition === 'string' && (typeof r.note === 'string' || validCode(r.barcode))) &&
      validExtras(r)
    )) throw Error('Некорректная запись');
    if (!records.length) {
      byId('status').textContent = 'На полке пока нет пластинок.';
      return;
    }
    const source = response.headers.get('X-Preview-Source');
    if (source) {
      document.body.dataset.source = source;
      const expires = Date.now() + Number(response.headers.get('X-Preview-Lifetime')) * 1000;
      const expire = () => {
        if (Date.now() >= expires) location.reload();
      };
      setTimeout(expire, expires - Date.now() + 10);
      window.addEventListener('pageshow', expire);
      document.addEventListener('visibilitychange', expire);
      byId('status').classList.add('preview');
      byId('status').textContent = source === 'demo' ? 'Пробный импорт · тестовые данные' :
        'Локальная сверка Discogs · без сохранения';
    }
    display(records, source);
    if (!source) {
      fetch('./sync.json', {cache:'no-store'}).then(res => res.json()).then(({checkedAt}) => {
        const date = new Date(checkedAt);
        if (!Number.isFinite(date.getTime())) return;
        const stamp = byId('lastSync');
        stamp.dateTime = checkedAt;
        stamp.textContent = 'Сверка с Discogs · ' + date.toLocaleString('ru-RU', {
          timeZone:'Europe/Moscow', day:'numeric', month:'long', year:'numeric',
          hour:'2-digit', minute:'2-digit'
        }) + ' МСК';
      }).catch(() => {});
    }

  } catch (error) {
    byId('status').textContent = 'Не удалось открыть полку. Проверьте catalog.json и запуск через HTTP.';
    console.error(error);
  }
}

const jacket = byId('jacket');
const disc = document.querySelector('.record');
const arm = document.querySelector('.moving');
const apple = 'https://music.apple.com/us/album/';
const player = byId('player');

function validExtras(r) {
  if (r.url != null && !(Number.isSafeInteger(r.releaseId) && r.releaseId > 0 &&
      r.url === 'https://www.discogs.com/release/' + r.releaseId)) return false;
  const art = r.artwork;
  const badWorld = r.releaseId === 38833371 && art?.scope === 'package' &&
    art.file === 'https://bad-world.co.uk/cdn/shop/files/SOAD2-SQUARE.png?v=1788543051&width=1600' &&
    art.source === 'https://bad-world.co.uk/products/SOAD' && art.tint === '#a3532c';
  const evangelion = r.releaseId === 28080778 && art?.scope === 'release' &&
    art.file === 'https://www.alltheanime.com/cdn/shop/files/NeonGenesisEvangelion_LP_Packshot_Cover_Front_Wide.jpg?v=1689262588' &&
    art.source === 'https://www.alltheanime.com/products/neon-genesis-evangelion-original-series-soundtrack-vinyl' && art.tint === '#38438b';
  if (art && !badWorld && !evangelion && (!/^covers\/\d+\.(jpg|png|webp)$/.test(art.file) &&
      !/^https:\/\/(is1-ssl\.mzstatic\.com|coverartarchive\.org|f4\.bcbits\.com|images\.eil\.com|cdn11\.bigcommerce\.com|cdn-p\.smehost\.net|images\.squarespace-cdn\.com|www\.lacedrecords\.com|www\.iam8bit\.com|manawave\.co|www\.fixtmusic\.com|www\.recordpalace\.com|www\.soundohm\.com|www\.newburycomics\.com|usstore\.muse\.mu|slt\.cdn-chatium\.io|meshok\.net|i\.ebayimg\.com|everyday-rec\.ocnk\.net)\//.test(art.file) ||
      !['release','album','package'].includes(art.scope) || !/^#[a-f0-9]{6}$/i.test(art.tint) ||
      !/^https:\/\/(music\.apple\.com|musicbrainz\.org|[a-z0-9-]+\.bandcamp\.com|eil\.com|bulltraxrecords\.com|www\.milanrecords\.com|www\.stolenbodyrecords\.co\.uk|www\.lacedrecords\.com|www\.iam8bit\.com|manawave\.co|www\.fixtmusic\.com|www\.recordpalace\.com|www\.soundohm\.com|www\.newburycomics\.com|usstore\.muse\.mu|kgzvuk\.online|meshok\.net|i\.ebayimg\.com|everyday-rec\.ocnk\.net)\//.test(art.source))) return false;
  const e = r.estimate;
  if (e != null && !(e.amount > 0 && Number.isFinite(e.amount) &&
      ['USD','RUB','EUR','GBP','JPY','CAD'].includes(e.currency) &&
      /^\d{4}-\d{2}-\d{2}$/.test(e.date) && Date.parse(e.date) <= Date.now() &&
      new Date(e.date).toISOString().slice(0,10) === e.date)) return false;
  return (r.listen == null || (!r.apple && !r.bandcamp && /^https:\/\/www\.youtube\.com\/playlist\?list=[a-zA-Z0-9_-]+$/.test(r.listen))) &&
    (r.apple == null || typeof r.apple === 'string' && /^(?:[a-z0-9-]|%[0-9a-fA-F]{2})+\/\d+(\?i=\d+)?$/.test(r.apple)) &&
    (r.bandcamp == null || ((!r.apple || r.bandcampAlbum != null) && typeof r.bandcamp === 'string' &&
      /^https:\/\/[a-z0-9-]+\.bandcamp\.com\/(album|track)\/[a-z0-9-]+$/.test(r.bandcamp))) &&
    (r.bandcampAlbum == null || (r.bandcamp && Number.isSafeInteger(r.bandcampAlbum) && r.bandcampAlbum > 0)) &&
    (r.coverPage == null || /^https:\/\/klukvarock\.ru\/tproduct\/[a-z0-9-]+$/.test(r.coverPage)) &&
    (r.photo == null || r.photo === 'atomic-heart.jpg' || typeof r.photo === 'string' && /^photos\/[\w-]+\.(webp|jpe?g|png)$/i.test(r.photo)) &&
    (r.barcode == null || validCode(r.barcode)) &&
    (r.musicbrainz == null || /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/.test(r.musicbrainz));
}

function validCode(value) {
  return typeof value === 'string' && /^\d{12,13}$/.test(value) &&
    [...value].reverse().reduce((sum, n, i) => sum + Number(n) * (i % 2 ? 3 : 1), 0) % 10 === 0;
}

// A UPC-A is the EAN-13 pattern with a leading zero. Preserve the printed digits.
function drawCode(value) {
  const box = byId('barcode');
  box.textContent = value ? '' : 'Штрихкод пока не подтверждён.';
  if (!value) return;
  const n = value.padStart(13, '0');
  const left = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
  const right = left.map(s => s.replace(/[01]/g, b => b === '0' ? '1' : '0'));
  const parity = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'][n[0]];
  const first = [...n.slice(1,7)].map((d,i) => parity[i] === 'L' ? left[d] : [...right[d]].reverse().join(''));
  const bits = '101' + first.join('') + '01010' + [...n.slice(7)].map(d => right[d]).join('') + '101';
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 119 26');
  svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('aria-hidden','true');
  const bars = document.createElementNS(ns,'path');
  bars.setAttribute('d',[...bits].map((bit,i) => bit === '1' ? 'M'+(12+i)+' 1h1v24h-1z' : '').join(''));
  svg.append(bars);
  const number = document.createElement('code');
  number.textContent = value;
  box.append(svg,number);
}

function caption(record) {
  const source = record.artwork?.source;
  if (source?.startsWith('https://kgzvuk.online/')) return 'Макет «КГ-Звук» · надпись на тираже может отличаться';
  if (source?.startsWith('https://meshok.net/')) return 'Апрелевка, 1989 · тот же рисунок, другой заказ';
  if (source?.startsWith('https://everyday-rec.ocnk.net/')) return 'WordSound WSLP028 · Everyday Records';
  if (source?.startsWith('https://www.newburycomics.com/')) return 'Лицевая сторона · Newbury Comics';
  if (record.artwork?.scope === 'package') return 'Лицевая сторона · по изображению лейбла';
  if (record.photo) return 'Обложка издания';
  return record.artwork.scope === 'release' ? 'Обложка издания' : 'Обложка альбома · оформление винила может отличаться';
}

function showCover(target, current) {
  target.replaceChildren(current.querySelector('.art').cloneNode(true));
  const img = current.querySelector('img');
  if (target === jacket) jacket.disabled = !img;
  if (img) {
    const copy = img.cloneNode();
    copy.loading = 'eager';
    copy.onerror = () => {
      if (!copy.isConnected) return;
      copy.remove();
      if (target === jacket) jacket.disabled = true;
      if (target.id === 'coverPreview') byId('photoCaption').textContent = 'Иллюстрация к альбому';
    };
    insertArtwork(target, copy);
  }
}

function link(id, url) {
  const node = byId(id);
  node.hidden = !url;
  if (url) node.href = url;
  else node.removeAttribute('href');
}

function details(r, current) {
  byId('pressTitle').textContent = r.title;
  link('sourceCredit', !r.synthetic && r.url);
  byId('pressInfo').textContent = [r.artist, r.label, r.edition, r.year, r.format].filter(Boolean).join(' · ');
  showCover(byId('coverPreview'),current);
  byId('photoCaption').textContent = current.querySelector('img') ? caption(r) : 'Иллюстрация к альбому';
  const source = !r.photo && r.artwork?.source;
  link('coverSource',!r.synthetic && (r.coverPage || source || r.url));
  byId('coverSource').textContent = r.coverPage ? 'Обложка у Klukva Records ↗' : source ? 'Источник обложки ↗' : 'Обложка на Discogs ↗';
  drawCode(r.barcode);
  link('barcodeSource',r.musicbrainz && 'https://musicbrainz.org/release/' + r.musicbrainz);
  const est = r.estimate;
  byId('estimate').textContent = est
    ? new Intl.NumberFormat('ru-RU',{style:'currency',currency:est.currency,currencyDisplay:'code'}).format(est.amount)
      + ' · ' + est.date.split('-').reverse().join('.') + ' · Личная оценка владельца. Пластинка не продаётся.'
    : 'Владелец пока не оценил это издание.';
  link('sales', !r.synthetic && r.url);
  byId('editionSheet').showModal();
  byId('editionSheet').scrollTop = 0;
}

let playerTimer, lookup, audio;
const play = byId('play');
const seek = byId('seek');
const tracks = byId('tracks');
const notice = byId('notice');
const clock = seconds => Math.floor(seconds/60) + ':' + pad(Math.floor(seconds%60));

function stopAudio() {
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    audio = null;
  }
  player.classList.remove('playing','waiting');
  document.body.classList.remove('spinning');
  play.setAttribute('aria-label','Слушать фрагмент');
}

function cue(song) {
  stopAudio();
  const clip = audio = new Audio();
  byId('track').textContent = byId('track').title = song.trackName;
  byId('performer').textContent = byId('performer').title = song.artistName;
  byId('trackCount').textContent = pad(tracks.selectedIndex+1) + '/' + pad(tracks.length);
  const store = new URL(song.trackViewUrl);
  store.searchParams.set('app','itunes');
  link('store', store.href);
  notice.textContent = '';
  function update() {
    if (clip !== audio) return;
    const duration = Number.isFinite(clip.duration) ? clip.duration : 0;
    seek.disabled = !duration;
    seek.max = duration;
    seek.value = clip.currentTime;
    seek.style.setProperty('--played', (duration ? clip.currentTime/duration*100 : 0) + '%');
    const time = duration ? clock(clip.currentTime) + ' / ' + clock(duration) : '0:00';
    byId('elapsed').textContent = time;
    seek.setAttribute('aria-valuetext',time);
  }
  function state(event) {
    if (clip !== audio) return;
    const active = !clip.paused && !clip.ended;
    player.classList.toggle('playing',active);
    player.classList.toggle('waiting',active && clip.readyState < 3);
    if (!active || event?.type === 'waiting' || event?.type === 'seeking') {
      document.body.classList.remove('spinning');
    } else if (event?.type === 'playing') {
      document.body.classList.add('spinning');
    }
    play.setAttribute('aria-label',active ? 'Пауза' : 'Слушать фрагмент');
  }
  function failed() {
    if (clip !== audio) return;
    clip.pause();
    state();
    notice.textContent = 'Фрагмент недоступен. Повторите попытку или откройте Apple Music.';
  }
  clip.ontimeupdate = clip.ondurationchange = update;
  clip.onplaying = clip.onplay = clip.onwaiting = clip.onseeking = clip.onpause = clip.onended = state;
  clip.onerror = failed;
  seek.oninput = () => { clip.currentTime = Number(seek.value); update(); };
  play.onclick = () => {
    if (!clip.paused) return clip.pause();
    notice.textContent = '';
    if (clip.error) clip.load();
    clip.play().catch(error => { if (error.name !== 'AbortError') failed(); });
  };
  update();
  clip.preload = 'metadata';
  clip.src = song.previewUrl;
}

async function loadClips(path) {
  const [album, track] = path.split('/')[1].split('?i=');
  const request = lookup = new AbortController();
  const timeout = setTimeout(() => request.abort(), 10000);
  try {
    const response = await fetch('https://itunes.apple.com/lookup?id=' + (track || album) +
      '&country=US&entity=song&limit=200', {signal:request.signal,referrerPolicy:'no-referrer'});
    if (!response.ok) throw Error();
    const {results} = await response.json();
    if (lookup !== request) return;
    const songs = results.filter(s => s.kind === 'song' && String(s.collectionId) === album &&
      (!track || String(s.trackId) === track) && /^https:\/\/audio-ssl\.itunes\.apple\.com\//.test(s.previewUrl) &&
      /^https:\/\/music\.apple\.com\//.test(s.trackViewUrl));
    if (!songs.length) throw Error();
    tracks.replaceChildren(...songs.map((s,i) => new Option(pad(i+1) + ' · ' + s.trackName + ' — ' + s.artistName,i)));
    byId('picker').hidden = songs.length < 2;
    tracks.onchange = () => {
      const resume = audio && !audio.paused;
      cue(songs[tracks.selectedIndex]);
      if (resume) play.click();
    };
    byId('transport').hidden = false;
    cue(songs[0]);
  } catch {
    if (lookup === request) notice.textContent = 'Превью недоступно. Откройте запись в Apple Music.';
  } finally { clearTimeout(timeout); }
}

function showPlayer(r, useBandcamp = !r.apple) {
  clearTimeout(playerTimer);
  lookup?.abort();
  lookup = null;
  stopAudio();
  tracks.onchange = play.onclick = seek.oninput = null;
  tracks.replaceChildren();
  byId('transport').hidden = true;
  const embed = byId('embed');
  embed.replaceChildren();
  embed.hidden = true;
  const useApple = r.apple && !useBandcamp;
  const dual = !!(r.apple && r.bandcampAlbum);
  byId('sources').hidden = !dual;
  for (const [id, bc] of [['itunesClip',false],['bcPlayer',true]]) {
    const button = byId(id);
    button.setAttribute('aria-pressed',String(useBandcamp === bc));
    button.onclick = dual && useBandcamp !== bc ? () => showPlayer(r,bc) : null;
  }
  const url = useApple ? apple + r.apple : r.bandcamp || r.listen;
  link('externalPlayer', url);
  const kind = r.apple?.includes('?i=') || r.bandcamp?.includes('/track/') ? 'Трек' : /\bEP\b/.test(r.format) && !/3 × EP/.test(r.format) ? 'EP' : 'Альбом';
  const external = byId('externalPlayer');
  const mediaKind = dual && /\bSingle\b/.test(r.format) ? 'Сингл' :
    dual && r.apple.includes('-ep/') ? 'EP' : kind;
  external.textContent = r.listen ? 'Фрагменты · YouTube ↗' : mediaKind + ' · ' + (useApple ? 'Apple Music' : 'Bandcamp') + ' ↗';
  byId('noRecording').hidden = !!url;
  player.hidden = !byId('widgets').checked || !(r.apple || r.bandcampAlbum);
  if (player.hidden) return;
  notice.textContent = 'Загружаю превью…';
  playerTimer = setTimeout(() => {
    if (useApple) return loadClips(r.apple);
    const frame = document.createElement('iframe');
    frame.title = 'Bandcamp — ' + r.title;
    frame.referrerPolicy = 'no-referrer';
    frame.src = 'https://bandcamp.com/EmbeddedPlayer/album=' + r.bandcampAlbum +
      '/size=small/bgcol=333333/linkcol=ff855b/transparent=true/';
    notice.textContent = dual ? 'В режиме Bandcamp пластинка неподвижна.' : '';
    embed.hidden = false;
    embed.append(frame);
  }, 360);
}

function place(current, animate) {
  for (const element of [jacket, disc, arm]) element.getAnimations().forEach(a => a.cancel());
  showCover(jacket,current);
  document.body.style.setProperty('--tint', current.style.getPropertyValue('--ink'));
  if (!animate || reduced.matches) return;
  const source = current.getBoundingClientRect();
  const cover = jacket.getBoundingClientRect();
  const platter = disc.getBoundingClientRect();
  const x = Math.max(0,Math.min(innerWidth,source.left + source.width/2));
  const y = source.top + source.height/2;
  const dx = x - cover.left - cover.width/2;
  const dy = y - cover.top - cover.height/2;
  const travel = (x,y,k,deg) => 'translate('+x+'px,'+y+'px) rotate('+deg+'deg) scale('+k+')';
  const timing = {duration:640,easing:'cubic-bezier(.24,.62,.27,1)'};
  jacket.animate([
    {transform:travel(dx,dy,source.width/cover.width,1),opacity:.65},
    {transform:travel(dx*.45,dy*.28,1.08,-10),opacity:1,offset:.46},
    {transform:'none'}
  ],timing);
  const tx = x - platter.left - platter.width/2;
  const ty = y - platter.top - platter.height/2;
  disc.animate([
    {transform:travel(tx,ty,Math.min(source.height/platter.width,.6),-58),opacity:.1},
    {transform:travel(tx*.68,ty*.45,.67,-36),opacity:1,offset:.35},
    {transform:travel(-4,-6,1.02,-4),offset:.85},
    {transform:'none'}
  ],timing);
  arm.animate([{transform:'rotate(0deg)'},{transform:'rotate(-27deg)',offset:.28},
    {transform:'rotate(-27deg)',offset:.72},{transform:'rotate(0deg)'}],{duration:710,easing:'ease-in-out'});
}
reduced.addEventListener('change', () => {
  if (reduced.matches) for (const element of [jacket,disc,arm]) element.getAnimations().forEach(a => a.cancel());
});
load();
