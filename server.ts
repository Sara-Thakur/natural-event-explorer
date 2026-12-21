import 'dotenv/config';
import path from 'path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { fetchNaturalEvents, warmDefaultEvents } from './server/eonetService.ts';
import {
  addWatchlistItem,
  getWatchlist,
  initDatabase,
  removeWatchlistItem,
} from './server/watchlistStore.ts';
import type { WatchlistItem } from './src/types/eonet.ts';

const PORT = Number(process.env.PORT) || 3000;

function parseWatchlistBody(body: unknown): WatchlistItem | null {
  if (!body || typeof body !== 'object') return null;
  const raw = body as Record<string, unknown>;

  if (
    typeof raw.id !== 'string' ||
    typeof raw.title !== 'string' ||
    typeof raw.categoryId !== 'string' ||
    typeof raw.categoryTitle !== 'string' ||
    typeof raw.date !== 'string'
  ) {
    return null;
  }

  const id = raw.id.trim();
  const title = raw.title.trim();
  const categoryId = raw.categoryId.trim();
  const categoryTitle = raw.categoryTitle.trim();
  const date = raw.date.trim();
  const latitude = Number(raw.latitude);
  const longitude = Number(raw.longitude);

  if (
    !/^[a-zA-Z0-9_-]{2,80}$/.test(id) ||
    !title ||
    title.length > 200 ||
    !categoryId ||
    categoryId.length > 60 ||
    !categoryTitle ||
    categoryTitle.length > 80 ||
    Number.isNaN(Date.parse(date)) ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  return { id, title, categoryId, categoryTitle, latitude, longitude, date };
}

async function startServer() {
  const storageMode = await initDatabase();
  const app = express();

  app.use(express.json({ limit: '100kb' }));

  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && err.status === 400 && err.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, storage: storageMode });
  });

  app.get('/api/events', async (req, res) => {
    const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim() : 'open';
    if (rawStatus !== 'open' && rawStatus !== 'closed' && rawStatus !== 'all') {
      res.status(400).json({ error: 'Status must be one of: open, closed, all.' });
      return;
    }

    const rawCategory =
      typeof req.query.category === 'string' ? req.query.category.trim() : 'all';
    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(rawCategory)) {
      res.status(400).json({ error: 'Invalid category filter.' });
      return;
    }

    const rawLimit = req.query.limit !== undefined ? Number(req.query.limit) : 36;
    if (!Number.isFinite(rawLimit) || rawLimit < 1 || rawLimit > 60) {
      res.status(400).json({ error: 'Limit must be a number between 1 and 60.' });
      return;
    }

    const forceRefresh = req.query.refresh === 'true' || req.query.refresh === '1';

    try {
      const result = await fetchNaturalEvents({
        status: rawStatus,
        category: rawCategory,
        limit: rawLimit,
        forceRefresh,
      });
      res.json({
        events: result.events,
        fetchedAt: result.fetchedAt,
        cached: result.cached,
        stale: result.stale,
        storage: storageMode,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to fetch events from NASA EONET right now.';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/watchlist', async (_req, res) => {
    try {
      const items = await getWatchlist();
      res.json({ items });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to load watchlist.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/watchlist', async (req, res) => {
    const item = parseWatchlistBody(req.body);
    if (!item) {
      res.status(400).json({ error: 'Invalid event payload.' });
      return;
    }

    try {
      const items = await addWatchlistItem(item);
      res.status(201).json({ items });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to save event.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/watchlist/:id', async (req, res) => {
    const id = req.params.id?.trim();
    if (!id || !/^[a-zA-Z0-9_-]{2,80}$/.test(id)) {
      res.status(400).json({ error: 'Invalid event identifier.' });
      return;
    }

    try {
      const items = await removeWatchlistItem(id);
      res.json({ items });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to remove event.';
      res.status(500).json({ error: message });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Natural Events Explorer server listening on http://localhost:${PORT} (${storageMode} store)`);
    void warmDefaultEvents();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
