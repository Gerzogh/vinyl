const byId = id => document.getElementById(id);
const shelf = byId('shelf');
const dialog = document.querySelector('dialog');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const colors = ['#d83a23', '#28567d', '#db4820', '#315d52', '#624d8b', '#a35413', '#99576d', '#636834', '#624e65', '#ae4324'];
const pad = n => String(n).padStart(2, '0');

byId('about').onclick = () => dialog.showModal();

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
  if (record.photo) {
    const photo = new Image();
    photo.alt = '';
    photo.onerror = () => photo.remove();
    photo.src = record.photo;
    button.append(photo);
  }
  if (record.historical) {
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = 'Архив';
    button.append(tag);
  }
  return button;
}

function display(records) {
  let index = 0;
  const total = records.length;
  const archived = records.filter(record => record.historical).length;
  byId('count').textContent = (total - archived) + ' в коллекции' + (archived ? ` · ${archived} в архиве` : '');
  byId('archiveInfo').hidden = !archived;
  const buttons = records.map(sleeve);
  shelf.append(...buttons);
  byId('status').hidden = true;
  document.querySelector('main').hidden = false;

  function reveal(animate) {
    const current = buttons[index];
    if (total === 1) return;
    const step = buttons[1].getBoundingClientRect().left - buttons[0].getBoundingClientRect().left;
    const visible = Math.floor(shelf.clientWidth / step);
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
    const archived = !!record.historical;
    byId('archived').hidden = !archived;
    byId('history').hidden = !archived;
    document.querySelector('.memo').hidden = archived || !record.note;
    byId('edition').parentElement.hidden = !record.edition;
    const card = document.querySelector('article');
    card.classList.toggle('archive', archived);
    card.classList.toggle('long', record.title.length > 23);
    byId('discogs').textContent = archived ? 'Discogs № ' + record.releaseId + ' ↗' : '';
    if (archived) byId('discogs').href = record.url;
    else byId('discogs').removeAttribute('href');
    byId('speed').textContent = record.format.match(/(45|33 ⅓) RPM/)?.[1] || '';
    byId('channel').textContent = record.format.match(/Stereo|Mono/i)?.[0].toUpperCase() || '';
    byId('imprint').textContent = record.label.toUpperCase().slice(0, 20);
    byId('discTitle').textContent = record.title.toUpperCase().slice(0, 16);
    document.querySelector('.label').style.backgroundColor = colors[index % colors.length];
    if (!reduced.matches && previous !== index) {
      const disc = document.querySelector('.record');
      disc.getAnimations().forEach(animation => animation.cancel());
      const from = current.getBoundingClientRect();
      const to = disc.getBoundingClientRect();
      const x = Math.max(0, Math.min(innerWidth, from.left + from.width / 2));
      const dx = x - to.left - to.width / 2;
      const dy = from.top + from.height / 2 - to.top - to.height / 2;
      disc.animate([
        {transform: `translate(${dx}px,${dy}px) scale(.38) rotate(-50deg)`, opacity: .1},
        {transform: 'none', opacity: 1}
      ], {duration: 480, easing: 'cubic-bezier(.2,.7,.25,1)'});
    }
  }

  buttons.forEach((button, i) => button.onclick = () => choose(i));
  for (const id of ['next', 'prev', 'shuffle']) byId(id).disabled = total === 1;
  byId('next').onclick = () => choose(index + 1);
  byId('prev').onclick = () => choose(index - 1);
  byId('shuffle').onclick = () => choose(index + 1 + Math.floor(Math.random() * (total - 1)));
  document.addEventListener('keydown', event => {
    if (dialog.open || event.altKey || event.metaKey || event.ctrlKey) return;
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
      (r.historical === true
        ? Number.isSafeInteger(r.releaseId) && r.releaseId > 0 && r.url === 'https://www.discogs.com/release/' + r.releaseId
        : typeof r.edition === 'string' && typeof r.note === 'string') &&
      (r.photo == null || (typeof r.photo === 'string' && !/^[a-z]+:|^[/\\]/i.test(r.photo) && new URL(r.photo, location.href).origin === location.origin))
    )) throw Error('Некорректная запись');
    if (!records.length) {
      byId('status').textContent = 'На полке пока нет пластинок.';
      return;
    }
    display(records);
  } catch (error) {
    byId('status').textContent = 'Не удалось открыть полку. Проверьте catalog.json и запуск через HTTP.';
    console.error(error);
  }
}
load();
