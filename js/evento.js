import {
  $, ICONS, PARISH, countLabel, destaqueFor, formatDuration, getJSON, jpgName, jpgUrl,
  thumbUrl, videoDownloadUrl, videoPlayerUrl,
} from './shared.js';

const gallery = $('gallery');
const status = $('status');
const nav = $('sections-nav');
const viewer = $('viewer');
const viewerImg = $('viewer-img');
const stage = viewer.querySelector('.viewer-stage');

const GRID_SIZE = window.devicePixelRatio > 1 || window.innerWidth > 1400 ? 800 : 500;
const FULL_SIZE = 2000;

let sections = [];
let list = []; // itens da sessão aberta no visualizador
let current = -1;
let viewerTitle = '';

// /e/primeira-eucaristia-criancas-2026  →  "primeira-eucaristia-criancas-2026"
const slug = decodeURIComponent(location.pathname.split('/e/')[1] || '').replace(/\/$/, '')
  || new URLSearchParams(location.search).get('e') || '';

async function load() {
  try {
    if (!slug) throw new Error('Evento não encontrado.');
    const ev = await getJSON(`/api/event?slug=${encodeURIComponent(slug)}`);

    document.title = `${ev.title} · ${PARISH}`;
    $('ev-title').textContent = ev.title;
    if (ev.year) {
      $('ev-year').querySelector('span').textContent = ev.year;
      $('ev-year').hidden = false;
    }
    $('count').textContent = countLabel(ev.photos, ev.videos);

    const destaque = destaqueFor(ev.title);
    if (destaque?.video) setupCoverVideo(destaque);

    sections = ev.sections;
    if (!sections.length) {
      status.textContent = 'As fotos ainda estão sendo enviadas. Volte em breve!';
      return;
    }
    status.textContent = '';
    renderNav();
    sections.forEach(renderSection);
    observeSections();
    openFromHash();
  } catch (err) {
    $('ev-title').textContent = 'Ops!';
    status.innerHTML = '';
    status.append(err.message + ' ', Object.assign(document.createElement('a'), { href: '/', textContent: 'Ver todos os eventos' }));
  }
}

function renderNav() {
  const titled = sections.filter((s) => s.title);
  if (titled.length < 2) return;
  for (const s of titled) {
    const a = document.createElement('a');
    a.href = `#${s.id}`;
    a.textContent = s.title;
    a.dataset.id = s.id;
    nav.append(a);
  }
  nav.hidden = false;
}

function tile(s, item, i) {
  const isVideo = item.type === 'video';
  const fig = document.createElement('figure');
  fig.className = 'tile' + (isVideo ? ' is-video' : '');
  fig.style.setProperty('--r', (item.w / item.h).toFixed(4));

  const open = document.createElement('button');
  open.className = 'open';
  open.type = 'button';
  open.setAttribute('aria-label', `${isVideo ? 'Assistir vídeo' : 'Ampliar foto'} ${i + 1}${s.title ? ` de ${s.title}` : ''}`);
  open.addEventListener('click', () => openViewer(s, i));

  const img = document.createElement('img');
  img.loading = 'lazy';
  img.decoding = 'async';
  img.alt = '';
  img.addEventListener('load', () => img.classList.add('loaded'), { once: true });
  img.src = thumbUrl(item.id, GRID_SIZE);
  open.append(img);

  if (isVideo) {
    open.insertAdjacentHTML('beforeend', `<span class="play">${ICONS.play}</span>`);
    if (item.duration) open.insertAdjacentHTML('beforeend', `<span class="dur">${formatDuration(item.duration)}</span>`);
  }

  const dl = document.createElement('a');
  dl.className = 'dl';
  dl.innerHTML = ICONS.download;
  if (isVideo) {
    dl.href = videoDownloadUrl(item.id);
    dl.target = '_blank';
    dl.rel = 'noopener';
    dl.setAttribute('aria-label', `Baixar ${item.name}`);
  } else {
    dl.href = jpgUrl(item.id);
    dl.setAttribute('aria-label', `Baixar ${jpgName(item.name)}`);
    dl.addEventListener('click', (e) => { e.preventDefault(); downloadPhoto(item, dl); });
  }

  fig.append(document.createElement('i'), open, dl); // <i> reserva a altura do quadro
  return fig;
}

function renderSection(s) {
  const el = document.createElement('section');
  el.className = 'section';
  el.id = s.id;
  if (s.title) {
    el.innerHTML = `
      <div class="section-head">
        <div><h2></h2><span class="n"></span></div>
        <a target="_blank" rel="noopener">${ICONS.download} Baixar sessão</a>
      </div>`;
    el.querySelector('h2').textContent = s.title;
    const photos = s.items.filter((x) => x.type === 'photo').length;
    el.querySelector('.n').textContent = countLabel(photos, s.items.length - photos);
    el.querySelector('.section-head a').href = s.folderUrl;
  }
  const grid = document.createElement('div');
  grid.className = 'grid';
  grid.append(...s.items.map((item, i) => tile(s, item, i)));
  el.append(grid);
  gallery.append(el);
}

// Destaca no menu a sessão que está na tela e mantém o botão visível no celular.
function observeSections() {
  if (nav.hidden) return;
  const links = new Map([...nav.querySelectorAll('a')].map((a) => [a.dataset.id, a]));
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const a = links.get(e.target.id);
        if (!a) continue;
        links.forEach((x) => x.removeAttribute('aria-current'));
        a.setAttribute('aria-current', 'true');
        nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
      }
    },
    { rootMargin: '-45% 0px -50% 0px' }
  );
  document.querySelectorAll('.section').forEach((el) => io.observe(el));
}

/* ---------- Download ---------- */

// No celular abre o menu de compartilhar ("Salvar imagem" manda para a galeria);
// no computador baixa o arquivo .jpg.
async function downloadPhoto(p, btn) {
  if (btn.getAttribute('aria-busy') === 'true') return;
  btn.setAttribute('aria-busy', 'true');
  try {
    const res = await fetch(jpgUrl(p.id));
    if (!res.ok) throw new Error(res.status);
    const blob = await res.blob();
    const file = new File([blob], jpgName(p.name), { type: 'image/jpeg' });

    const mobile = matchMedia('(hover: none)').matches;
    if (mobile && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return; // a pessoa fechou o menu
        // Sem permissão para compartilhar: cai no download normal abaixo.
      }
    }
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch {
    window.open(jpgUrl(p.id), '_blank', 'noopener'); // último recurso: abre a foto
  } finally {
    btn.removeAttribute('aria-busy');
  }
}

$('viewer-download').addEventListener('click', (e) => {
  e.preventDefault();
  const item = list[current];
  if (!item) return;
  if (item.type === 'video') window.open(videoDownloadUrl(item.id), '_blank', 'noopener');
  else downloadPhoto(item, e.currentTarget);
});

/* ---------- Visualizador ---------- */

function show(i) {
  if (i < 0 || i >= list.length) return;
  current = i;
  const item = list[i];
  const isVideo = item.type === 'video';

  viewer.classList.toggle('is-video', isVideo);
  stage.querySelector('iframe')?.remove();
  viewerImg.hidden = isVideo;

  if (isVideo) {
    // Player do próprio Drive: ajusta a qualidade à internet de quem assiste (os originais são 4K).
    const frame = document.createElement('iframe');
    frame.src = videoPlayerUrl(item.id);
    frame.allow = 'autoplay; fullscreen';
    frame.allowFullscreen = true;
    frame.title = item.name;
    stage.append(frame);
  } else {
    // Mostra primeiro a miniatura (já em cache) e troca pela versão grande quando carregar.
    viewerImg.src = thumbUrl(item.id, GRID_SIZE);
    viewerImg.alt = item.name;
    const full = new Image();
    full.onload = () => { if (list[current] === item) viewerImg.src = full.src; };
    full.src = thumbUrl(item.id, FULL_SIZE);
  }

  // Pré-carrega as fotos vizinhas para a navegação ficar instantânea.
  [i - 1, i + 1].forEach((n) => {
    if (list[n]?.type === 'photo') new Image().src = thumbUrl(list[n].id, FULL_SIZE);
  });

  $('viewer-counter').textContent = `${viewerTitle ? viewerTitle + ' · ' : ''}${i + 1} de ${list.length}`;
  $('viewer-download').href = isVideo ? videoDownloadUrl(item.id) : jpgUrl(item.id);
  $('viewer-prev').disabled = i === 0;
  $('viewer-next').disabled = i === list.length - 1;
  history.replaceState(null, '', `#foto=${item.id}`);
}

function openViewer(section, i) {
  list = section.items;
  viewerTitle = section.title || '';
  show(i);
  if (!viewer.open) viewer.showModal();
}

viewer.addEventListener('close', () => {
  current = -1;
  stage.querySelector('iframe')?.remove(); // para o vídeo
  viewerImg.removeAttribute('src');
  history.replaceState(null, '', location.pathname + location.search);
});

function openFromHash() {
  const m = location.hash.match(/^#foto=([\w-]+)$/);
  if (!m) return;
  for (const s of sections) {
    const i = s.items.findIndex((p) => p.id === m[1]);
    if (i >= 0) return openViewer(s, i);
  }
}

$('viewer-close').addEventListener('click', () => viewer.close());
$('viewer-prev').addEventListener('click', () => show(current - 1));
$('viewer-next').addEventListener('click', () => show(current + 1));

viewer.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') show(current - 1);
  if (e.key === 'ArrowRight') show(current + 1);
});

// Clique fora da foto fecha.
stage.addEventListener('click', (e) => {
  if (e.target === stage) viewer.close();
});

// Deslizar para os lados no celular (nos vídeos, usar as setas: o toque vai para o player).
let startX = null;
viewer.addEventListener('touchstart', (e) => {
  startX = e.touches.length === 1 ? e.touches[0].clientX : null;
}, { passive: true });
viewer.addEventListener('touchend', (e) => {
  if (startX === null) return;
  const dx = e.changedTouches[0].clientX - startX;
  if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
  startX = null;
});

/* ---------- Vídeo de capa (só nos eventos com destaque em js/config.js) ---------- */

function setupCoverVideo({ video: src, poster }) {
  const tpl = $('cover-template').content.cloneNode(true);
  const video = tpl.querySelector('video');
  const sound = tpl.querySelector('.sound');
  // Primeiro coloca na página, depois define imagem e vídeo: dentro do <template> o navegador não baixa nada.
  $('cover-slot').replaceWith(tpl);
  if (poster) video.poster = poster;
  video.src = src;

  let firstPassDone = false; // a primeira passada do vídeo é com som; depois repete mudo
  let userTouchedSound = false; // depois que a pessoa usa o botão, a escolha é dela

  function setSound(on) {
    video.muted = !on;
    sound.setAttribute('aria-pressed', String(on));
    sound.querySelector('span').textContent = on ? 'Desativar som' : 'Ativar som';
  }

  // Os navegadores só deixam vídeo com som tocar depois que a pessoa interage com a página.
  // Então: tenta tocar com som; se for bloqueado, toca mudo e liga o som no primeiro toque/clique
  // (só se a primeira passada ainda não acabou).
  const UNLOCK_EVENTS = ['pointerdown', 'touchend', 'keydown'];
  const stopUnlock = () => UNLOCK_EVENTS.forEach((t) => removeEventListener(t, unlock, true));
  function unlock(e) {
    stopUnlock();
    if (firstPassDone || userTouchedSound || sound.contains(e.target)) return;
    setSound(true);
    video.play().catch(() => setSound(false));
  }

  async function start() {
    setSound(true);
    try {
      await video.play();
    } catch {
      setSound(false);
      video.play().catch(() => {});
      UNLOCK_EVENTS.forEach((t) => addEventListener(t, unlock, { capture: true, passive: true }));
    }
  }

  // Fim da primeira passada: desliga o som (se a pessoa não ligou pelo botão) e passa a repetir.
  video.addEventListener('ended', () => {
    if (firstPassDone) return;
    firstPassDone = true;
    stopUnlock();
    if (!userTouchedSound) setSound(false);
    video.loop = true;
    video.play().catch(() => {});
  });

  sound.addEventListener('click', () => {
    userTouchedSound = true;
    setSound(video.muted);
    if (video.paused) video.play().catch(() => {});
  });

  // Ao abrir uma foto ou vídeo da galeria, pausa a capa (e retoma ao fechar, se estava tocando).
  let wasPlaying = false;
  new MutationObserver(() => {
    if (!viewer.open) return;
    wasPlaying = !video.paused;
    video.pause();
  }).observe(viewer, { attributes: true, attributeFilter: ['open'] });
  viewer.addEventListener('close', () => { if (wasPlaying) video.play().catch(() => {}); });

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    video.loop = true;
    video.controls = true; // quem pediu menos movimento no celular dá o play quando quiser
  } else {
    start();
  }
}

load();
