import { $, ICONS, countLabel, destaqueFor, getJSON, thumbUrl } from './shared.js';

const list = $('events');
const status = $('status');

function card(ev) {
  const destaque = destaqueFor(ev.title);
  const cover = destaque?.capa || (ev.cover ? thumbUrl(ev.cover, 900) : null);
  const count = countLabel(ev.photos, ev.videos);

  const a = document.createElement('a');
  a.className = 'event-card' + (cover ? '' : ' empty');
  a.href = `/e/${ev.slug}`;
  a.innerHTML = `
    ${cover ? '<img alt="" loading="lazy" decoding="async">' : ''}
    <div class="info">
      <h3></h3>
      <p class="meta"><span></span><span class="go">${ICONS.arrow}</span></p>
    </div>`;
  if (cover) {
    const img = a.querySelector('img');
    img.addEventListener('load', () => img.classList.add('loaded'), { once: true });
    img.src = cover;
  }
  a.querySelector('h3').textContent = ev.title;
  a.querySelector('.meta span').textContent =
    [ev.year, count || 'Fotos em breve'].filter(Boolean).join(' · ');
  return a;
}

async function load() {
  try {
    const { events } = await getJSON('/api/events');
    if (!events.length) {
      status.textContent = 'Os álbuns de fotos aparecem aqui em breve.';
      return;
    }
    status.textContent = '';
    list.append(...events.map(card));
  } catch (err) {
    status.textContent = err.message;
  }
}

load();
