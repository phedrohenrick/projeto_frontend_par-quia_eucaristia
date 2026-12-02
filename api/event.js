// GET /api/event?slug=primeira-eucaristia-criancas-2026 → fotos e vídeos do evento, por sessão.
import { CACHE, countItems, driveError, folderUrl, getConfig, listEvents, loadEvent } from './_drive.js';

export default async function handler(req, res) {
  const cfg = getConfig(res);
  if (!cfg) return;

  const slug = new URL(req.url, 'http://x').searchParams.get('slug') || '';
  try {
    const events = await listEvents(cfg.rootId, cfg.key);
    const found = events.find((e) => e.slug === slug || e.id === slug);
    if (!found) {
      res.setHeader('Cache-Control', 's-maxage=60');
      res.status(404).json({ error: 'Evento não encontrado. Ele pode ter sido renomeado ou removido.' });
      return;
    }
    const { folder, ...ev } = found;
    const sections = await loadEvent(folder.id, cfg.key);
    res.setHeader('Cache-Control', CACHE);
    res.status(200).json({ ...ev, ...countItems(sections), folderUrl: folderUrl(folder.id), sections });
  } catch (err) {
    driveError(res, err);
  }
}
