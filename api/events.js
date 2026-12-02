// GET /api/events → lista os eventos (pastas da pasta principal), o mais recente primeiro.
import { CACHE, countItems, driveError, getConfig, listEvents, loadEvent } from './_drive.js';

export default async function handler(req, res) {
  const cfg = getConfig(res);
  if (!cfg) return;

  try {
    const events = await listEvents(cfg.rootId, cfg.key);
    const withInfo = await Promise.all(
      events.map(async ({ folder, ...ev }) => {
        const sections = await loadEvent(folder.id, cfg.key);
        const firstPhoto = sections.flatMap((s) => s.items).find((i) => i.type === 'photo');
        return { ...ev, ...countItems(sections), cover: firstPhoto?.id || null };
      })
    );
    res.setHeader('Cache-Control', CACHE);
    res.status(200).json({ events: withInfo });
  } catch (err) {
    driveError(res, err);
  }
}
