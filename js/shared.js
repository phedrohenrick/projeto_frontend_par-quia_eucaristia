import { DESTAQUES } from './config.js';

export const $ = (id) => document.getElementById(id);

export const PARISH = 'Paróquia Nossa Senhora Rosa Mística';

// Miniaturas e versões grandes geradas pelo próprio Drive (funcionam para fotos e vídeos).
export const thumbUrl = (id, w) => `https://lh3.googleusercontent.com/d/${id}=w${w}`;
// Versão JPG em resolução cheia (as originais são HEIC, que muitos celulares não abrem).
export const jpgUrl = (id) => `https://lh3.googleusercontent.com/d/${id}=s0`;
export const jpgName = (name) => name.replace(/\.[^.]+$/, '') + '.jpg';
export const videoPlayerUrl = (id) => `https://drive.google.com/file/d/${id}/preview`;
export const videoDownloadUrl = (id) => `https://drive.google.com/uc?export=download&id=${id}`;

const normalize = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function destaqueFor(name) {
  const n = normalize(name);
  return DESTAQUES.find((d) => d.palavras.every((p) => n.includes(normalize(p)))) || null;
}

const nFotos = (n) => `${n} ${n === 1 ? 'foto' : 'fotos'}`;
const nVideos = (n) => `${n} ${n === 1 ? 'vídeo' : 'vídeos'}`;
export function countLabel(photos, videos) {
  const parts = [];
  if (photos) parts.push(nFotos(photos));
  if (videos) parts.push(nVideos(videos));
  return parts.join(' · ');
}

export const formatDuration = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export const ICONS = {
  download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0-5-5m5 5 5-5M4 19h16"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
};

export async function getJSON(url) {
  const res = await fetch(url);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro ao carregar. Tente de novo em instantes.');
  return data;
}
