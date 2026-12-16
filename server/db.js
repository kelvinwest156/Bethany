import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSeedData } from './seedData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IS_VERCEL = Boolean(process.env.VERCEL);
const REDIS_KEY = 'bethany:church:state:v1';

const DATA_DIR = IS_VERCEL ? os.tmpdir() : path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, IS_VERCEL ? 'bethany-db.json' : 'db.json');

let state = null;

function getRedisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  if (url && token) {
    return { url: url.replace(/\/$/, ''), token };
  }
  return null;
}

export function getStorageMode() {
  if (getRedisConfig()) return 'upstash-redis';
  if (IS_VERCEL) return 'ephemeral-tmp';
  return 'local-file';
}

async function redisGet(key) {
  const cfg = getRedisConfig();
  if (!cfg) return null;
  const res = await fetch(`${cfg.url}/get/${encodeURIComponent(key)}`, {
    headers: { Authorization: `Bearer ${cfg.token}` },
  });
  if (!res.ok) throw new Error(`Redis GET failed (${res.status})`);
  const data = await res.json();
  if (!data || data.result == null) return null;
  return typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
}

async function redisSet(key, value) {
  const cfg = getRedisConfig();
  if (!cfg) return;
  const res = await fetch(`${cfg.url}/set/${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(value),
  });
  if (!res.ok) throw new Error(`Redis SET failed (${res.status})`);
}

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function writeLocalFile(data) {
  ensureDir();
  const tempPath = `${DB_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_PATH);
}

function readLocalFile() {
  ensureDir();
  if (!fs.existsSync(DB_PATH)) return null;
  try {
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Loads the freshest database state:
 * - On Upstash Redis: always fetches fresh shared state so concurrent church testers stay in sync.
 * - Locally / fallback: reads from disk cache or seeds fresh demo data.
 */
export async function loadDb() {
  const redisCfg = getRedisConfig();
  if (redisCfg) {
    try {
      const remote = await redisGet(REDIS_KEY);
      if (remote && remote.church && Array.isArray(remote.members)) {
        state = remote;
        return state;
      }
      state = createSeedData();
      await redisSet(REDIS_KEY, state);
      return state;
    } catch (err) {
      console.error('Upstash Redis load failed, falling back to warm memory:', err.message);
    }
  }

  if (state) return state;

  const fromDisk = readLocalFile();
  if (fromDisk && fromDisk.church && Array.isArray(fromDisk.members)) {
    state = fromDisk;
    return state;
  }

  state = createSeedData();
  try {
    writeLocalFile(state);
  } catch (err) {
    console.warn('Could not write initial local DB file:', err.message);
  }
  return state;
}

export function getDb() {
  if (!state) {
    state = readLocalFile() || createSeedData();
  }
  return state;
}

export async function saveDb() {
  if (!state) return;
  const redisCfg = getRedisConfig();
  if (redisCfg) {
    await redisSet(REDIS_KEY, state);
    return;
  }
  try {
    writeLocalFile(state);
  } catch (err) {
    console.warn('Could not persist local DB file:', err.message);
  }
}

export function awardBadge(member, badgeId) {
  if (!member.badges) member.badges = [];
  if (!member.badges.includes(badgeId)) {
    member.badges.push(badgeId);
    return true;
  }
  return false;
}

export function addNehemiahStones(amount) {
  const db = getDb();
  db.church.nehemiahStones = (db.church.nehemiahStones || 0) + amount;
  while (db.church.nehemiahStones >= db.church.nehemiahGoal) {
    db.church.nehemiahGoal += 500;
  }
}

export async function resetToDemoData() {
  state = createSeedData();
  await saveDb();
  return state;
}

export async function startFreshChurch({
  churchName,
  adminName,
  adminUnion,
  adminGroup,
  organizerPin,
  sundayTitle,
  budget,
}) {
  const now = new Date();
  const nextSunday = new Date(now);
  const daysUntilSunday = (7 - nextSunday.getDay()) % 7 || 7;
  nextSunday.setDate(nextSunday.getDate() + daysUntilSunday);
  const sundayIso = nextSunday.toISOString().split('T')[0];

  const adminId = `mem-admin-${Date.now()}`;
  const cleanName = (adminName || 'PU Organizer').trim();
  const cleanChurch = (churchName || 'Protestant Union Community').trim();
  const validUnion = ['GHAMSU', 'EPSU', 'ZISAM', 'Associates'].includes(adminUnion)
    ? adminUnion
    : 'GHAMSU';

  state = {
    church: {
      name: cleanChurch,
      hubTitle: 'Bethany',
      tagline: cleanChurch,
      organizerPin: (organizerPin || '7777').trim(),
      nehemiahStones: 10,
      nehemiahGoal: 250,
      dailyVerse: {
        reference: 'Acts 2:46–47',
        text: 'Every day they continued to meet together in the temple courts. They broke bread in their homes and ate together with glad and sincere hearts.',
      },
    },
    members: [
      {
        id: adminId,
        name: cleanName,
        union: validUnion,
        unionRole: 'Sub-Union Executive',
        centralRole: 'PU President',
        group: (adminGroup || 'Elders & Leadership').trim(),
        role: 'organizer',
        pin: (organizerPin || '7777').trim(),
        avatarColor: '#2F5D46',
        favoriteVerse: 'Proverbs 11:25 — A generous person will prosper.',
        bio: 'Protestant Union Community steward & event organizer.',
        talents: 50,
        gamesPlayed: 0,
        prayersOffered: 0,
        badges: ['esther_voice'],
        boostsReceived: [],
        createdAt: now.toISOString(),
      },
    ],
    events: [
      {
        id: `evt-sunday-${Date.now()}`,
        title: (sundayTitle || 'Protestant Union Sunday Gift Exchange — Gifts of the Magi').trim(),
        subtitle: 'GHAMSU, EPSU, ZISAM & Associates sharing joyful surprises after joint service!',
        hostUnion: 'ALL',
        category: 'gift_exchange',
        date: sundayIso,
        time: '11:30 AM',
        location: 'Campus Sanctuary / Main Hall',
        description:
          'Register your name, sub-union, and Gold / Frankincense / Myrrh wishlist hints below. Once everyone has joined, we will align the Star of Bethlehem so everyone secretly discovers who they are blessing this Sunday!',
        accentColor: '#C98A2B',
        status: 'live',
        createdBy: adminId,
        modules: {
          giftExchange: true,
          rsvp: true,
          potluck: true,
          eventWall: true,
          games: true,
        },
        rsvps: [{ memberId: adminId, status: 'going', note: 'Hosting our exchange!' }],
        potluckItems: [],
        wallMessages: [
          {
            id: `ew-${Date.now()}`,
            authorId: adminId,
            authorName: cleanName,
            text: 'Welcome Protestant Union Community! Pick your sub-union (GHAMSU, EPSU, ZISAM or Associates) and join this Sunday’s gift exchange!',
            createdAt: now.toISOString(),
          },
        ],
        giftExchange: {
          theme: 'Wise Men Gifts — Gold, Frankincense & Myrrh',
          budget: (budget || 'GHS 50 – 100 / $10 – $20 (or heartfelt handmade)').trim(),
          crossUnionMode: true,
          status: 'open',
          drawnAt: null,
          revealedAt: null,
          participants: [],
          exclusions: [],
          assignments: [],
        },
      },
    ],
    posts: [
      {
        id: `post-welcome-${Date.now()}`,
        channel: 'upper-room',
        unionTag: 'ALL',
        type: 'update',
        authorId: adminId,
        authorName: cleanName,
        authorUnion: validUnion,
        authorGroup: (adminGroup || 'Elders & Leadership').trim(),
        authorColor: '#2F5D46',
        title: `Welcome to ${cleanChurch} on Bethany!`,
        content:
          'GHAMSU, EPSU, ZISAM & Associates — we now have one warm home for our Sunday Gift Exchange, joint & sub-union events, prayer requests, and Bible games!',
        verse: 'Psalm 133:1',
        pollOptions: null,
        reactions: { amen: [adminId], love: [], joy: [], fire: [] },
        prayingIds: [],
        comments: [],
        createdAt: now.toISOString(),
      },
    ],
    gameHistory: [],
    liveRooms: [],
    duels: [],
    dailyCompletions: {},
  };

  await saveDb();
  return { state, adminId };
}
