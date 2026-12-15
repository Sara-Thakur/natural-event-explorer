import fs from 'fs';
import path from 'path';
import mongoose, { Schema } from 'mongoose';
import type { WatchlistItem } from '../src/types/eonet.ts';

const watchlistSchema = new Schema<WatchlistItem>(
  {
    id: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    categoryId: { type: String, required: true, trim: true },
    categoryTitle: { type: String, required: true, trim: true },
    longitude: { type: Number, required: true },
    latitude: { type: Number, required: true },
    date: { type: String, required: true },
  },
  { timestamps: true }
);

const WatchlistModel =
  mongoose.models.Watchlist || mongoose.model<WatchlistItem>('Watchlist', watchlistSchema);

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'watchlist.json');

let useMongo = false;

export async function initDatabase(): Promise<'mongodb' | 'local'> {
  const uri = process.env.MONGODB_URI?.trim();
  if (uri) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      useMongo = true;
      return 'mongodb';
    } catch (error) {
      console.warn('Could not connect to MongoDB, falling back to local JSON store:', error);
    }
  }

  ensureLocalFile();
  return 'local';
}

function ensureLocalFile(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2), 'utf-8');
  }
}

function readLocalWatchlist(): WatchlistItem[] {
  ensureLocalFile();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalWatchlist(items: WatchlistItem[]): void {
  ensureLocalFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(items, null, 2), 'utf-8');
}

export async function getWatchlist(): Promise<WatchlistItem[]> {
  if (useMongo) {
    const docs = await WatchlistModel.find().sort({ createdAt: -1 }).lean();
    return docs.map((d) => ({
      id: String(d.id),
      title: String(d.title),
      categoryId: String(d.categoryId),
      categoryTitle: String(d.categoryTitle),
      longitude: Number(d.longitude),
      latitude: Number(d.latitude),
      date: String(d.date),
    }));
  }
  return readLocalWatchlist();
}

export async function addWatchlistItem(item: WatchlistItem): Promise<WatchlistItem[]> {
  if (useMongo) {
    await WatchlistModel.updateOne(
      { id: { $eq: item.id } },
      { $setOnInsert: item },
      { upsert: true }
    );
    return getWatchlist();
  }

  const items = readLocalWatchlist();
  if (!items.some((entry) => entry.id === item.id)) {
    items.unshift(item);
    writeLocalWatchlist(items);
  }
  return items;
}

export async function removeWatchlistItem(id: string): Promise<WatchlistItem[]> {
  if (useMongo) {
    await WatchlistModel.deleteOne({ id: { $eq: id } });
    return getWatchlist();
  }

  const next = readLocalWatchlist().filter((entry) => entry.id !== id);
  writeLocalWatchlist(next);
  return next;
}
