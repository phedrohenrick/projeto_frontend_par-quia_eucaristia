// Funções compartilhadas pelas APIs (arquivos com "_" na frente não viram rota na Vercel).
//
// Estrutura esperada no Google Drive:
//   Pasta principal (DRIVE_FOLDER_ID)
//   ├── Primeira Eucaristia Crianças 2026   ← cada pasta aqui é um EVENTO (um botão na página inicial)
//   │   ├── Cerimônia                        ← subpastas viram SESSÕES dentro da página do evento
//   │   ├── Meninas
//   │   └── ...
//   └── Primeira Eucaristia Adultos 2026     ← sem subpastas: as fotos aparecem todas juntas

const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const MAX_DEPTH = 3;

// Sessões com ordem fixa (comparação sem acento/maiúscula). As outras vêm depois, em ordem alfabética.
const SECTION_ORDER = ['cerimonia', 'meninas', 'meninos', 'familias'];

export const normalize = (s) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
export const slugify = (s) => normalize(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function getConfig(res) {
  const key = process.env.GOOGLE_API_KEY;
  const rootId = process.env.DRIVE_FOLDER_ID;
  if (!key || !rootId) {
    res.status(500).json({ error: 'Configure GOOGLE_API_KEY e DRIVE_FOLDER_ID nas variáveis de ambiente.' });
    return null;
  }
  return { key, rootId };
}

export function driveError(res, err) {
  console.error(err);
  res.status(502).json({
    error:
      'Não foi possível carregar as fotos do Google Drive. Verifique se a pasta está compartilhada como "Qualquer pessoa com o link".',
  });
}

// Cache na CDN da Vercel por 5 min: aguenta muitos visitantes sem estourar a cota do Google.
export const CACHE = 's-maxage=300, stale-while-revalidate=3600';

export const folderUrl = (id) => `https://drive.google.com/drive/folders/${id}`;

export async function listChildren(folderId, key) {
  const files = [];
  let pageToken;
  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false`,
      fields:
        'nextPageToken, files(id, name, mimeType, createdTime, imageMediaMetadata(width, height, rotation, time), videoMediaMetadata(width, height, durationMillis))',
      pageSize: '1000',
      orderBy: 'name_natural',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
      key,
    });
    if (pageToken) params.set('pageToken', pageToken);

    const res = await fetch(`${DRIVE_API}?${params}`);
    if (!res.ok) throw new Error(`Google Drive respondeu ${res.status}: ${await res.text()}`);
    const data = await res.json();
    files.push(...(data.files || []));
    pageToken = data.nextPageToken;
  } while (pageToken);
  return files;
}

export const isFolder = (f) => f.mimeType === FOLDER_MIME;

function toItem(f) {
  if (f.mimeType?.startsWith('image/')) {
    const m = f.imageMediaMetadata || {};
    const rotated = m.rotation === 1 || m.rotation === 3;
    return {
      id: f.id, name: f.name, type: 'photo',
      w: (rotated ? m.height : m.width) || 4, h: (rotated ? m.width : m.height) || 3,
      time: m.time || null,
    };
  }
  if (f.mimeType?.startsWith('video/')) {
    const m = f.videoMediaMetadata || {};
    return {
      id: f.id, name: f.name, type: 'video',
      w: m.width || 16, h: m.height || 9,
      duration: m.durationMillis ? Math.round(Number(m.durationMillis) / 1000) : null,
    };
  }
  return null;
}

// Fotos primeiro (pela data em que foram tiradas, senão pelo nome); vídeos no fim, pelo nome.
function sortItems(items) {
  const byName = (a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true });
  const photos = items.filter((i) => i.type === 'photo').sort((a, b) => {
    if (a.time && b.time && a.time !== b.time) return a.time < b.time ? -1 : 1;
    return byName(a, b);
  });
  const videos = items.filter((i) => i.type === 'video').sort(byName);
  return [...photos, ...videos].map(({ time, ...i }) => i);
}

// Junta todos os arquivos de uma pasta, incluindo subpastas mais fundas (que ficam na mesma lista).
async function collectFlat(folderId, key, depth = 0) {
  const children = await listChildren(folderId, key);
  const items = children.map(toItem).filter(Boolean);
  if (depth < MAX_DEPTH) {
    const nested = await Promise.all(
      children.filter(isFolder).map((f) => collectFlat(f.id, key, depth + 1))
    );
    items.push(...nested.flat());
  }
  return items;
}

const rank = (name) => {
  const i = SECTION_ORDER.indexOf(normalize(name));
  return i === -1 ? SECTION_ORDER.length : i;
};

// Monta as sessões de um evento: cada subpasta é uma sessão; arquivos soltos viram uma sessão sem título.
export async function loadEvent(eventFolderId, key) {
  const children = await listChildren(eventFolderId, key);
  const loose = children.map(toItem).filter(Boolean);
  const subfolders = children.filter(isFolder);

  const sections = await Promise.all(
    subfolders.map(async (f) => {
      const title = f.name.trim();
      return {
        id: slugify(title) || f.id,
        title,
        rank: rank(title),
        folderUrl: folderUrl(f.id),
        items: sortItems(await collectFlat(f.id, key, 1)),
      };
    })
  );
  sections.sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title, 'pt-BR'));

  if (loose.length) {
    sections.push({
      id: 'outras',
      title: subfolders.length ? 'Outras fotos' : null, // sem subpastas: lista única, sem título
      folderUrl: folderUrl(eventFolderId),
      items: sortItems(loose),
    });
  }
  return sections.filter((s) => s.items.length).map(({ rank, ...s }) => s);
}

// "Primeira Eucaristia Crianças 2026" → { title: "Primeira Eucaristia Crianças", year: "2026" }
export function describeEvent(folder) {
  const name = folder.name.trim();
  const m = name.match(/\b(19|20)\d{2}\b/);
  const year = m ? m[0] : folder.createdTime?.slice(0, 4) || null;
  const title = m ? name.replace(m[0], '').replace(/[\s\-–—·|,]+$/, '').replace(/^[\s\-–—·|,]+/, '').trim() || name : name;
  return { id: folder.id, slug: slugify(name) || folder.id, title, year, created: folder.createdTime };
}

export async function listEvents(rootId, key) {
  const children = await listChildren(rootId, key);
  return children
    .filter(isFolder)
    .sort((a, b) => (a.createdTime < b.createdTime ? 1 : -1)) // mais recente primeiro
    .map((f) => ({ folder: f, ...describeEvent(f) }));
}

export const countItems = (sections) => {
  const all = sections.flatMap((s) => s.items);
  return { photos: all.filter((i) => i.type === 'photo').length, videos: all.filter((i) => i.type === 'video').length };
};
