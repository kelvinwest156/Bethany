import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadDb,
  getDb,
  saveDb,
  getStorageMode,
  awardBadge,
  addNehemiahStones,
  resetToDemoData,
  startFreshChurch,
} from './db.js';
import { generateSecretMatches, spliceLatecomer } from './matcher.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Ensure freshest DB state is loaded on every API request (essential for serverless + Redis)
app.use('/api', async (_req, _res, next) => {
  try {
    await loadDb();
    next();
  } catch (err) {
    next(err);
  }
});

const AVATAR_PALETTE = [
  '#2F5D46',
  '#C45D3E',
  '#2E6F8E',
  '#B57B24',
  '#6E5A9E',
  '#9E4B5A',
  '#3D7A68',
  '#486A5A',
  '#B56345',
  '#3A5E7A',
];

function makeId(prefix) {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

const VALID_UNIONS = ['GHAMSU', 'EPSU', 'ZISAM', 'Associates'];

const UNION_AVATAR_COLORS = {
  GHAMSU: '#1D4ED8',
  EPSU: '#721C34',
  ZISAM: '#18181B',
  Associates: '#0284C7',
};

function sanitizeMember(member) {
  const { pin, ...rest } = member;
  return {
    ...rest,
    union: VALID_UNIONS.includes(member.union) ? member.union : 'Associates',
    unionRole: member.unionRole || 'Member',
    centralRole: member.centralRole || '',
    hasPin: Boolean(pin && pin.trim().length > 0),
  };
}

function sanitizeEvent(event) {
  if (!event.giftExchange) return event;

  const gx = event.giftExchange;
  const isRevealed = gx.status === 'revealed';

  const progressByGiver = {};
  let openedCount = 0;
  let readyCount = 0;

  for (const a of gx.assignments || []) {
    if (a.openedAt) openedCount++;
    if (a.giftReady) readyCount++;
    progressByGiver[a.giverId] = {
      opened: Boolean(a.openedAt),
      giftReady: Boolean(a.giftReady),
    };
  }

  return {
    ...event,
    hostUnion: event.hostUnion || 'ALL',
    giftExchange: {
      theme: gx.theme,
      budget: gx.budget,
      crossUnionMode: Boolean(gx.crossUnionMode),
      status: gx.status,
      drawnAt: gx.drawnAt,
      revealedAt: gx.revealedAt,
      participants: gx.participants,
      exclusions: gx.exclusions,
      stats: {
        totalParticipants: gx.participants.length,
        totalAssigned: (gx.assignments || []).length,
        openedCount,
        readyCount,
      },
      progressByGiver,
      revealedPairs: isRevealed
        ? (gx.assignments || []).map((a) => ({
            giverId: a.giverId,
            receiverId: a.receiverId,
            thankYouNote: a.thankYouNote || '',
          }))
        : [],
    },
  };
}

function sanitizeLiveRoom(room) {
  const showAnswer = room.status === 'reveal' || room.status === 'finished';
  const rawQ = room.questions?.[room.currentIndex] || null;
  const currentQuestion = rawQ
    ? {
        id: rawQ.id,
        question: rawQ.question,
        ...(rawQ.clues ? { clues: rawQ.clues } : {}),
        options: rawQ.options,
        reference: rawQ.reference,
        ...(showAnswer ? { correctIndex: rawQ.correctIndex } : {}),
      }
    : null;

  return {
    code: room.code,
    gateName: room.gateName || 'Mount Carmel Arena',
    hostId: room.hostId,
    hostName: room.hostName,
    hostUnion: room.hostUnion || 'ALL',
    restrictedUnion: VALID_UNIONS.includes(room.restrictedUnion) ? room.restrictedUnion : null,
    title: room.title,
    mode: room.mode || 'trivia',
    visibility: room.visibility || 'open',
    secondsPerQuestion: room.secondsPerQuestion || 20,
    locked: Boolean(room.locked),
    status: room.status,
    currentIndex: room.currentIndex,
    totalQuestions: (room.questions || []).length,
    questionEndsAt: room.questionEndsAt || null,
    currentQuestion,
    players: room.players || [],
    reactions: (room.reactions || []).slice(-10),
    createdAt: room.createdAt,
  };
}

function buildPublicPayload() {
  const db = getDb();
  const { organizerPin, ...churchPublic } = db.church;
  db.liveRooms = db.liveRooms || [];
  db.duels = db.duels || [];
  db.dailyCompletions = db.dailyCompletions || {};
  return {
    church: {
      ...churchPublic,
      hasOrganizerPin: Boolean(organizerPin),
    },
    members: db.members.map(sanitizeMember),
    events: db.events.map(sanitizeEvent),
    posts: db.posts,
    gameHistory: db.gameHistory.slice(0, 30),
    // Expose active rooms so everyone across all sub-unions can watch live dashboards (join restrictions enforced on /join)
    liveRooms: db.liveRooms
      .filter(
        (r) =>
          r.status !== 'finished' &&
          ((r.visibility || 'open') === 'open' ||
            Boolean(r.restrictedUnion) ||
            r.status === 'question' ||
            r.status === 'reveal')
      )
      .slice(0, 12)
      .map(sanitizeLiveRoom),
    duels: db.duels.slice(0, 25),
    dailyCompletions: db.dailyCompletions,
  };
}

function verifyOrganizerPin(reqPin) {
  const db = getDb();
  return String(reqPin || '').trim() === String(db.church.organizerPin || '7777').trim();
}

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---------- BOOTSTRAP & HEALTH ----------

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'Bethany Church Hub', storage: getStorageMode() });
});

app.get('/api/bootstrap', (_req, res) => {
  res.json(buildPublicPayload());
});

// ---------- ORGANIZER VERIFICATION & CHURCH SETTINGS ----------

app.post('/api/organizer/verify', (req, res) => {
  const { pin } = req.body || {};
  if (verifyOrganizerPin(pin)) {
    return res.json({ ok: true });
  }
  return res
    .status(401)
    .json({ ok: false, error: 'Incorrect Organizer PIN. (Default demo PIN is 7777)' });
});

app.patch(
  '/api/church',
  wrap(async (req, res) => {
    const { organizerPin, name, tagline, newOrganizerPin, dailyVerse } = req.body || {};
    if (!verifyOrganizerPin(organizerPin)) {
      return res.status(403).json({ error: 'Organizer PIN required to update church settings.' });
    }
    const db = getDb();
    if (name && name.trim()) db.church.name = name.trim();
    if (tagline !== undefined) db.church.tagline = String(tagline).trim();
    if (newOrganizerPin && String(newOrganizerPin).trim().length >= 4) {
      db.church.organizerPin = String(newOrganizerPin).trim();
    }
    if (dailyVerse && dailyVerse.reference && dailyVerse.text) {
      db.church.dailyVerse = {
        reference: dailyVerse.reference.trim(),
        text: dailyVerse.text.trim(),
      };
    }
    await saveDb();
    res.json(buildPublicPayload());
  })
);

app.post(
  '/api/church/reset-demo',
  wrap(async (req, res) => {
    const { organizerPin } = req.body || {};
    if (!verifyOrganizerPin(organizerPin)) {
      return res.status(403).json({ error: 'Organizer PIN required.' });
    }
    await resetToDemoData();
    res.json(buildPublicPayload());
  })
);

app.post(
  '/api/church/start-fresh',
  wrap(async (req, res) => {
    const {
      organizerPin,
      churchName,
      adminName,
      adminUnion,
      adminGroup,
      newOrganizerPin,
      sundayTitle,
      budget,
    } = req.body || {};
    if (!verifyOrganizerPin(organizerPin)) {
      return res.status(403).json({ error: 'Organizer PIN required.' });
    }
    const { adminId } = await startFreshChurch({
      churchName,
      adminName,
      adminUnion,
      adminGroup,
      organizerPin: newOrganizerPin || organizerPin,
      sundayTitle,
      budget,
    });
    res.json({ ...buildPublicPayload(), adminId });
  })
);

// ---------- MEMBERS ----------

app.post(
  '/api/members',
  wrap(async (req, res) => {
    const { name, union, unionRole, centralRole, group, pin, favoriteVerse, bio } = req.body || {};
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Please enter your name to join the church hub.' });
    }
    const cleanUnion = VALID_UNIONS.includes(union) ? union : 'Associates';
    const db = getDb();
    const duplicate = db.members.find(
      (m) => m.name.toLowerCase() === name.trim().toLowerCase()
    );
    if (duplicate) {
      return res.status(409).json({
        error: `Someone named "${duplicate.name}" is already in the directory. You can select their profile or add your last name.`,
      });
    }

    const color =
      UNION_AVATAR_COLORS[cleanUnion] || AVATAR_PALETTE[db.members.length % AVATAR_PALETTE.length];
    const cleanUnionRole = (unionRole || 'Member').trim();
    const cleanCentralRole = (centralRole || '').trim();
    const isLeader =
      cleanCentralRole.length > 0 || cleanUnionRole.toLowerCase().includes('president');

    const member = {
      id: makeId('mem'),
      name: name.trim(),
      union: cleanUnion,
      unionRole: cleanUnionRole,
      centralRole: cleanCentralRole,
      group: (group || 'General Fellowship').trim(),
      role: isLeader ? 'organizer' : 'member',
      pin: pin ? String(pin).trim() : '',
      avatarColor: color,
      favoriteVerse: (
        favoriteVerse ||
        'Psalm 133:1 — How good and pleasant it is when God’s people live together in unity!'
      ).trim(),
      bio: (bio || `Proud ${cleanUnion} member in Protestant Union Community!`).trim(),
      talents: 25,
      gamesPlayed: 0,
      prayersOffered: 0,
      badges: [],
      boostsReceived: [],
      createdAt: new Date().toISOString(),
    };

    db.members.push(member);
    addNehemiahStones(5);
    await saveDb();

    res.status(201).json({
      member: sanitizeMember(member),
      state: buildPublicPayload(),
    });
  })
);

app.post(
  '/api/members/bulk',
  wrap(async (req, res) => {
    const { organizerPin, namesText, union, group, autoJoinEventId } = req.body || {};
    if (!verifyOrganizerPin(organizerPin)) {
      return res.status(403).json({ error: 'Organizer PIN required for bulk import.' });
    }
    const cleanUnion = VALID_UNIONS.includes(union) ? union : 'Associates';
    const lines = String(namesText || '')
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      return res.status(400).json({ error: 'Please paste at least one member name.' });
    }

    const db = getDb();
    const added = [];
    const targetEvent = autoJoinEventId
      ? db.events.find(
          (e) => e.id === autoJoinEventId && e.giftExchange && e.giftExchange.status === 'open'
        )
      : null;

    for (const rawName of lines) {
      const exists = db.members.find((m) => m.name.toLowerCase() === rawName.toLowerCase());
      let member = exists;
      if (!member) {
        const color =
          UNION_AVATAR_COLORS[cleanUnion] ||
          AVATAR_PALETTE[db.members.length % AVATAR_PALETTE.length];
        member = {
          id: makeId('mem'),
          name: rawName,
          union: cleanUnion,
          unionRole: 'Member',
          centralRole: '',
          group: (group || 'General Fellowship').trim(),
          role: 'member',
          pin: '',
          avatarColor: color,
          favoriteVerse: 'Proverbs 11:25 — A generous person will prosper.',
          bio: `${cleanUnion} member in Protestant Union Community.`,
          talents: 25,
          gamesPlayed: 0,
          prayersOffered: 0,
          badges: [],
          boostsReceived: [],
          createdAt: new Date().toISOString(),
        };
        db.members.push(member);
        added.push(member.name);
      }

      if (targetEvent) {
        const alreadyIn = targetEvent.giftExchange.participants.some(
          (p) => p.memberId === member.id
        );
        if (!alreadyIn) {
          targetEvent.giftExchange.participants.push({
            memberId: member.id,
            gold: 'Surprise me with something practical!',
            frankincense: 'Something encouraging or uplifting',
            myrrh: 'Sweet treats or cozy gift',
            avoid: '',
            joinedAt: new Date().toISOString(),
          });
          awardBadge(member, 'magi_generosity');
        }
      }
    }

    addNehemiahStones(added.length * 3);
    await saveDb();

    res.status(201).json({
      addedCount: added.length,
      state: buildPublicPayload(),
    });
  })
);

app.patch(
  '/api/members/:id',
  wrap(async (req, res) => {
    const db = getDb();
    const member = db.members.find((m) => m.id === req.params.id);
    if (!member) return res.status(404).json({ error: 'Member not found.' });

    const { union, unionRole, centralRole, group, favoriteVerse, bio, pin, organizerPin } =
      req.body || {};

    // Updating leadership roles requires organizer PIN if provided for governance changes
    if ((unionRole !== undefined || centralRole !== undefined) && organizerPin !== undefined) {
      if (!verifyOrganizerPin(organizerPin)) {
        return res.status(403).json({ error: 'Steward PIN required to update leadership roles.' });
      }
    }

    if (union && VALID_UNIONS.includes(union)) {
      member.union = union;
      member.avatarColor = UNION_AVATAR_COLORS[union] || member.avatarColor;
    }
    if (unionRole !== undefined) member.unionRole = String(unionRole).trim() || 'Member';
    if (centralRole !== undefined) member.centralRole = String(centralRole).trim();
    if (group !== undefined && group.trim()) member.group = group.trim();
    if (favoriteVerse !== undefined) member.favoriteVerse = favoriteVerse.trim();
    if (bio !== undefined) member.bio = bio.trim();
    if (pin !== undefined) member.pin = String(pin).trim();

    await saveDb();
    res.json({ member: sanitizeMember(member), state: buildPublicPayload() });
  })
);

app.post(
  '/api/members/:id/boost',
  wrap(async (req, res) => {
    const { fromId, message } = req.body || {};
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Write a short word of encouragement!' });
    }
    const db = getDb();
    const recipient = db.members.find((m) => m.id === req.params.id);
    const sender = db.members.find((m) => m.id === fromId);
    if (!recipient || !sender) return res.status(404).json({ error: 'Member not found.' });

    recipient.boostsReceived = recipient.boostsReceived || [];
    recipient.boostsReceived.unshift({
      id: makeId('bst'),
      fromId: sender.id,
      fromName: sender.name,
      message: message.trim(),
      createdAt: new Date().toISOString(),
    });

    sender.talents = (sender.talents || 0) + 10;
    recipient.talents = (recipient.talents || 0) + 5;
    awardBadge(sender, 'barnabas_heart');
    addNehemiahStones(3);

    await saveDb();
    res.json({ state: buildPublicPayload() });
  })
);

// ---------- EVENTS (REUSABLE MULTI-EVENT HUB) ----------

app.post(
  '/api/events',
  wrap(async (req, res) => {
    const {
      title,
      subtitle,
      hostUnion,
      category,
      date,
      time,
      location,
      description,
      accentColor,
      createdBy,
      modules,
      giftTheme,
      giftBudget,
      crossUnionMode,
    } = req.body || {};

    if (!title || !title.trim() || !date) {
      return res.status(400).json({ error: 'Event title and date are required.' });
    }

    const db = getDb();
    const creator = db.members.find((m) => m.id === createdBy) || db.members[0];

    const enabledModules = {
      giftExchange: Boolean(modules?.giftExchange),
      rsvp: modules?.rsvp !== false,
      potluck: Boolean(modules?.potluck),
      eventWall: modules?.eventWall !== false,
      games: Boolean(modules?.games),
    };

    const newEvent = {
      id: makeId('evt'),
      title: title.trim(),
      subtitle: (subtitle || 'A Protestant Union Community Gathering').trim(),
      hostUnion: VALID_UNIONS.includes(hostUnion) ? hostUnion : 'ALL',
      category: category || 'fellowship',
      date,
      time: (time || '11:00 AM').trim(),
      location: (location || 'Campus Sanctuary / Main Hall').trim(),
      description: (
        description || 'Join our campus church family for fellowship, encouragement, and joy!'
      ).trim(),
      accentColor: accentColor || '#2F5D46',
      status: 'upcoming',
      createdBy: creator?.id || 'system',
      modules: enabledModules,
      rsvps: creator ? [{ memberId: creator.id, status: 'going', note: 'Event host' }] : [],
      potluckItems: [],
      wallMessages: [
        {
          id: makeId('ew'),
          authorId: creator?.id || 'system',
          authorName: creator?.name || 'Church Host',
          text: `Event created! Excited to gather together for ${title.trim()}.`,
          createdAt: new Date().toISOString(),
        },
      ],
      giftExchange: enabledModules.giftExchange
        ? {
            theme: (giftTheme || 'Wise Men Gifts — Gold, Frankincense & Myrrh').trim(),
            budget: (giftBudget || 'GHS 50 – 100 / $10 – $20 (or heartfelt handmade)').trim(),
            crossUnionMode: crossUnionMode !== false,
            status: 'open',
            drawnAt: null,
            revealedAt: null,
            participants: [],
            exclusions: [],
            assignments: [],
          }
        : null,
    };

    db.events.unshift(newEvent);
    addNehemiahStones(10);
    await saveDb();

    res.status(201).json({
      event: sanitizeEvent(newEvent),
      state: buildPublicPayload(),
    });
  })
);

app.delete(
  '/api/events/:id',
  wrap(async (req, res) => {
    const { organizerPin } = req.body || {};
    if (!verifyOrganizerPin(organizerPin)) {
      return res.status(403).json({ error: 'Organizer PIN required to delete events.' });
    }
    const db = getDb();
    const idx = db.events.findIndex((e) => e.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Event not found.' });
    db.events.splice(idx, 1);
    await saveDb();
    res.json({ state: buildPublicPayload() });
  })
);

app.post(
  '/api/events/:id/rsvp',
  wrap(async (req, res) => {
    const { memberId, status, note } = req.body || {};
    const db = getDb();
    const evt = db.events.find((e) => e.id === req.params.id);
    if (!evt) return res.status(404).json({ error: 'Event not found.' });

    const existing = evt.rsvps.find((r) => r.memberId === memberId);
    if (status === 'remove') {
      evt.rsvps = evt.rsvps.filter((r) => r.memberId !== memberId);
    } else if (existing) {
      existing.status = status || 'going';
      if (note !== undefined) existing.note = note.trim();
    } else {
      evt.rsvps.push({
        memberId,
        status: status || 'going',
        note: (note || '').trim(),
      });
      addNehemiahStones(2);
    }

    await saveDb();
    res.json({ state: buildPublicPayload() });
  })
);

app.post(
  '/api/events/:id/potluck',
  wrap(async (req, res) => {
    const { item, category, memberId } = req.body || {};
    if (!item || !item.trim()) {
      return res.status(400).json({ error: 'Please enter an item name.' });
    }
    const db = getDb();
    const evt = db.events.find((e) => e.id === req.params.id);
    if (!evt) return res.status(404).json({ error: 'Event not found.' });

    const claimer = memberId ? db.members.find((m) => m.id === memberId) : null;
    evt.potluckItems.push({
      id: makeId('pot'),
      item: item.trim(),
      category: (category || 'Food').trim(),
      claimedBy: claimer ? claimer.id : null,
      claimedByName: claimer ? claimer.name : null,
    });

    addNehemiahStones(3);
    await saveDb();
    res.status(201).json({ state: buildPublicPayload() });
  })
);

app.post(
  '/api/events/:id/potluck/:itemId/claim',
  wrap(async (req, res) => {
    const { memberId } = req.body || {};
    const db = getDb();
    const evt = db.events.find((e) => e.id === req.params.id);
    if (!evt) return res.status(404).json({ error: 'Event not found.' });

    const item = evt.potluckItems.find((p) => p.id === req.params.itemId);
    if (!item) return res.status(404).json({ error: 'Item not found.' });

    const member = db.members.find((m) => m.id === memberId);
    if (!member) return res.status(404).json({ error: 'Member not found.' });

    if (item.claimedBy === member.id) {
      item.claimedBy = null;
      item.claimedByName = null;
    } else if (!item.claimedBy) {
      item.claimedBy = member.id;
      item.claimedByName = member.name;
      member.talents = (member.talents || 0) + 10;
      addNehemiahStones(3);
    } else {
      return res.status(409).json({ error: `Already claimed by ${item.claimedByName}.` });
    }

    await saveDb();
    res.json({ state: buildPublicPayload() });
  })
);

app.post(
  '/api/events/:id/wall',
  wrap(async (req, res) => {
    const { authorId, text } = req.body || {};
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }
    const db = getDb();
    const evt = db.events.find((e) => e.id === req.params.id);
    const author = db.members.find((m) => m.id === authorId);
    if (!evt || !author) return res.status(404).json({ error: 'Event or member not found.' });

    evt.wallMessages.push({
      id: makeId('ew'),
      authorId: author.id,
      authorName: author.name,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    });
    addNehemiahStones(2);
    await saveDb();
    res.status(201).json({ state: buildPublicPayload() });
  })
);

// ---------- THE MAGI'S DRAW (SECRET GIFT EXCHANGE) ----------

app.post(
  '/api/events/:id/exchange/join',
  wrap(async (req, res) => {
    const { memberId, gold, frankincense, myrrh, avoid } = req.body || {};
    const db = getDb();
    const evt = db.events.find((e) => e.id === req.params.id);
    const member = db.members.find((m) => m.id === memberId);
    if (!evt || !evt.giftExchange) {
      return res.status(404).json({ error: 'Gift exchange not enabled for this event.' });
    }
    if (!member) return res.status(404).json({ error: 'Member not found.' });

    const gx = evt.giftExchange;
    const existing = gx.participants.find((p) => p.memberId === member.id);

    if (existing) {
      existing.gold = (gold || '').trim();
      existing.frankincense = (frankincense || '').trim();
      existing.myrrh = (myrrh || '').trim();
      existing.avoid = (avoid || '').trim();
      await saveDb();
      return res.json({ updated: true, state: buildPublicPayload() });
    }

    const entry = {
      memberId: member.id,
      gold: (gold || 'Surprise me with something practical!').trim(),
      frankincense: (frankincense || 'Something spiritual, cozy, or thoughtful').trim(),
      myrrh: (myrrh || 'Sweet treats, tea, or fun gift').trim(),
      avoid: (avoid || '').trim(),
      joinedAt: new Date().toISOString(),
    };

    if (gx.status === 'drawn') {
      const spliceResult = spliceLatecomer(gx.assignments, member.id, gx.exclusions);
      if (!spliceResult.ok) {
        return res.status(400).json({ error: spliceResult.error });
      }
      gx.participants.push(entry);
      gx.assignments = spliceResult.assignments;
      awardBadge(member, 'magi_generosity');
      member.talents = (member.talents || 0) + 15;
      addNehemiahStones(5);

      if (!evt.rsvps.some((r) => r.memberId === member.id)) {
        evt.rsvps.push({ memberId: member.id, status: 'going', note: 'Joined Gift Exchange!' });
      }

      await saveDb();
      const affectedMember = db.members.find((m) => m.id === spliceResult.affectedGiverId);
      return res.status(201).json({
        splicedLatecomer: true,
        note: spliceResult.affectedGiverWasOpened
          ? `Added via 11th Hour Worker! Let ${affectedMember?.name || 'one member'} know to re-open their scroll for an updated match.`
          : 'Added smoothly via 11th Hour Worker without disturbing any opened scrolls!',
        state: buildPublicPayload(),
      });
    }

    if (gx.status === 'revealed') {
      return res
        .status(400)
        .json({ error: 'This gift exchange has already concluded and been revealed.' });
    }

    gx.participants.push(entry);
    awardBadge(member, 'magi_generosity');
    member.talents = (member.talents || 0) + 15;
    addNehemiahStones(5);

    if (!evt.rsvps.some((r) => r.memberId === member.id)) {
      evt.rsvps.push({ memberId: member.id, status: 'going', note: 'Joined Gift Exchange!' });
    }

    await saveDb();
    res.status(201).json({ joined: true, state: buildPublicPayload() });
  })
);

app.delete(
  '/api/events/:id/exchange/participants/:memberId',
  wrap(async (req, res) => {
    const { organizerPin } = req.body || {};
    const db = getDb();
    const evt = db.events.find((e) => e.id === req.params.id);
    if (!evt || !evt.giftExchange)
      return res.status(404).json({ error: 'Gift exchange not found.' });

    if (evt.giftExchange.status !== 'open') {
      return res.status(400).json({ error: 'Reset the draw first before removing participants.' });
    }
    if (!verifyOrganizerPin(organizerPin)) {
      return res.status(403).json({ error: 'Organizer PIN required to remove another participant.' });
    }

    evt.giftExchange.participants = evt.giftExchange.participants.filter(
      (p) => p.memberId !== req.params.memberId
    );
    evt.giftExchange.exclusions = evt.giftExchange.exclusions.filter(
      (ex) => ex.a !== req.params.memberId && ex.b !== req.params.memberId
    );

    await saveDb();
    res.json({ state: buildPublicPayload() });
  })
);

app.post(
  '/api/events/:id/exchange/exclusions',
  wrap(async (req, res) => {
    const { a, b, reason, removeId } = req.body || {};
    const db = getDb();
    const evt = db.events.find((e) => e.id === req.params.id);
    if (!evt || !evt.giftExchange)
      return res.status(404).json({ error: 'Gift exchange not found.' });

    const gx = evt.giftExchange;
    if (removeId) {
      gx.exclusions = gx.exclusions.filter((ex) => ex.id !== removeId);
      await saveDb();
      return res.json({ state: buildPublicPayload() });
    }

    if (!a || !b || a === b) {
      return res
        .status(400)
        .json({ error: 'Choose two different members for a Household Guard rule.' });
    }
    const dup = gx.exclusions.some(
      (ex) => (ex.a === a && ex.b === b) || (ex.a === b && ex.b === a)
    );
    if (dup) {
      return res.status(409).json({ error: 'This pair already has a Household Guard rule.' });
    }

    gx.exclusions.push({
      id: makeId('exc'),
      a,
      b,
      reason: (reason || 'Household / Family Guard').trim(),
    });
    await saveDb();
    res.status(201).json({ state: buildPublicPayload() });
  })
);

app.post(
  '/api/events/:id/exchange/settings',
  wrap(async (req, res) => {
    const { crossUnionMode } = req.body || {};
    const db = getDb();
    const evt = db.events.find((e) => e.id === req.params.id);
    if (!evt || !evt.giftExchange)
      return res.status(404).json({ error: 'Gift exchange not found.' });
    if (evt.giftExchange.status !== 'open') {
      return res.status(400).json({ error: 'Reset the draw before changing matching mode.' });
    }
    if (crossUnionMode !== undefined) {
      evt.giftExchange.crossUnionMode = Boolean(crossUnionMode);
    }
    await saveDb();
    res.json({ state: buildPublicPayload() });
  })
);

app.post(
  '/api/events/:id/exchange/draw',
  wrap(async (req, res) => {
    const { organizerPin } = req.body || {};
    const db = getDb();
    const evt = db.events.find((e) => e.id === req.params.id);
    if (!evt || !evt.giftExchange)
      return res.status(404).json({ error: 'Gift exchange not found.' });

    if (!verifyOrganizerPin(organizerPin)) {
      return res
        .status(403)
        .json({ error: 'Enter the Organizer PIN (default: 7777) to cast lots and run the draw.' });
    }

    const gx = evt.giftExchange;
    const participantIds = gx.participants.map((p) => p.memberId);
    const unionByMember = new Map(db.members.map((m) => [m.id, m.union || 'Associates']));
    const result = generateSecretMatches(participantIds, gx.exclusions, {
      crossUnionMode: Boolean(gx.crossUnionMode),
      unionByMember,
    });

    if (!result.ok) {
      return res.status(400).json({ error: result.error });
    }

    gx.assignments = result.assignments;
    gx.status = 'drawn';
    gx.drawnAt = new Date().toISOString();
    gx.revealedAt = null;
    addNehemiahStones(25);

    await saveDb();
    res.json({
      ok: true,
      matchedCount: gx.assignments.length,
      crossUnionCount: result.crossUnionCount || 0,
      strictCrossUnionAchieved: Boolean(result.strictCrossUnionAchieved),
      state: buildPublicPayload(),
    });
  })
);

app.post(
  '/api/events/:id/exchange/reset',
  wrap(async (req, res) => {
    const { organizerPin } = req.body || {};
    if (!verifyOrganizerPin(organizerPin)) {
      return res.status(403).json({ error: 'Organizer PIN required to reset the draw.' });
    }
    const db = getDb();
    const evt = db.events.find((e) => e.id === req.params.id);
    if (!evt || !evt.giftExchange)
      return res.status(404).json({ error: 'Gift exchange not found.' });

    evt.giftExchange.assignments = [];
    evt.giftExchange.status = 'open';
    evt.giftExchange.drawnAt = null;
    evt.giftExchange.revealedAt = null;
    await saveDb();
    res.json({ state: buildPublicPayload() });
  })
);

app.post(
  '/api/events/:id/exchange/reveal-day',
  wrap(async (req, res) => {
    const { organizerPin } = req.body || {};
    if (!verifyOrganizerPin(organizerPin)) {
      return res
        .status(403)
        .json({ error: 'Organizer PIN required to trigger Alabaster Box Reveal Day.' });
    }
    const db = getDb();
    const evt = db.events.find((e) => e.id === req.params.id);
    if (!evt || !evt.giftExchange)
      return res.status(404).json({ error: 'Gift exchange not found.' });
    if (evt.giftExchange.assignments.length === 0) {
      return res.status(400).json({ error: 'Run the Star of Bethlehem draw before Reveal Day.' });
    }

    evt.giftExchange.status = evt.giftExchange.status === 'revealed' ? 'drawn' : 'revealed';
    evt.giftExchange.revealedAt =
      evt.giftExchange.status === 'revealed' ? new Date().toISOString() : null;
    addNehemiahStones(20);
    await saveDb();
    res.json({ state: buildPublicPayload() });
  })
);

app.post(
  '/api/events/:id/exchange/my-scroll',
  wrap(async (req, res) => {
    const { memberId, pin } = req.body || {};
    const db = getDb();
    const evt = db.events.find((e) => e.id === req.params.id);
    if (!evt || !evt.giftExchange)
      return res.status(404).json({ error: 'Gift exchange not found.' });

    const member = db.members.find((m) => m.id === memberId);
    if (!member) return res.status(404).json({ error: 'Member not found.' });

    if (member.pin && member.pin.trim() !== '' && String(pin || '').trim() !== member.pin.trim()) {
      return res.status(401).json({
        requiresPin: true,
        error: 'Please enter your personal 4-digit Scroll PIN to break the wax seal.',
      });
    }

    const gx = evt.giftExchange;
    if (gx.status === 'open') {
      return res.status(400).json({ error: 'The Star of Bethlehem draw has not been run yet.' });
    }

    const myGiving = gx.assignments.find((a) => a.giverId === member.id);
    if (!myGiving) {
      return res.status(404).json({ error: 'You are not registered in this gift exchange yet.' });
    }

    const firstOpen = !myGiving.openedAt;
    if (firstOpen) {
      myGiving.openedAt = new Date().toISOString();
      addNehemiahStones(5);
      await saveDb();
    }

    const recipientMember = db.members.find((m) => m.id === myGiving.receiverId);
    const recipientProfile = gx.participants.find((p) => p.memberId === myGiving.receiverId);
    const mySecretGiverAssignment = gx.assignments.find((a) => a.receiverId === member.id);

    res.json({
      firstOpen,
      assignment: {
        recipient: recipientMember ? sanitizeMember(recipientMember) : null,
        wishlist: recipientProfile || null,
        openedAt: myGiving.openedAt,
        giftReady: Boolean(myGiving.giftReady),
        whispersToRecipient: myGiving.whispers || [],
      },
      incomingWhispers: mySecretGiverAssignment ? mySecretGiverAssignment.whispers || [] : [],
      revealedGiver:
        gx.status === 'revealed' && mySecretGiverAssignment
          ? sanitizeMember(db.members.find((m) => m.id === mySecretGiverAssignment.giverId))
          : null,
      state: buildPublicPayload(),
    });
  })
);

app.post(
  '/api/events/:id/exchange/gift-ready',
  wrap(async (req, res) => {
    const { memberId, giftReady } = req.body || {};
    const db = getDb();
    const evt = db.events.find((e) => e.id === req.params.id);
    if (!evt || !evt.giftExchange)
      return res.status(404).json({ error: 'Gift exchange not found.' });

    const myGiving = evt.giftExchange.assignments.find((a) => a.giverId === memberId);
    if (!myGiving) return res.status(404).json({ error: 'Assignment not found.' });

    myGiving.giftReady = Boolean(giftReady);
    if (myGiving.giftReady) {
      const member = db.members.find((m) => m.id === memberId);
      if (member) member.talents = (member.talents || 0) + 20;
      addNehemiahStones(8);
    }
    await saveDb();
    res.json({ giftReady: myGiving.giftReady, state: buildPublicPayload() });
  })
);

app.post(
  '/api/events/:id/exchange/whisper',
  wrap(async (req, res) => {
    const { memberId, direction, text } = req.body || {};
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Please write a whisper message.' });
    }
    const db = getDb();
    const evt = db.events.find((e) => e.id === req.params.id);
    if (!evt || !evt.giftExchange)
      return res.status(404).json({ error: 'Gift exchange not found.' });

    let targetAssignment = null;
    let senderRole = 'secret_giver';

    if (direction === 'to_recipient') {
      targetAssignment = evt.giftExchange.assignments.find((a) => a.giverId === memberId);
      senderRole = 'secret_giver';
    } else {
      targetAssignment = evt.giftExchange.assignments.find((a) => a.receiverId === memberId);
      senderRole = 'recipient';
    }

    if (!targetAssignment) {
      return res.status(404).json({ error: 'No active secret match found for this whisper.' });
    }

    targetAssignment.whispers = targetAssignment.whispers || [];
    targetAssignment.whispers.push({
      id: makeId('wsp'),
      senderRole,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    });

    addNehemiahStones(2);
    await saveDb();

    res.status(201).json({
      whispers: targetAssignment.whispers,
      state: buildPublicPayload(),
    });
  })
);

app.post('/api/events/:id/exchange/organizer-audit', (req, res) => {
  const { organizerPin } = req.body || {};
  if (!verifyOrganizerPin(organizerPin)) {
    return res.status(403).json({ error: 'Organizer PIN required for emergency match audit.' });
  }
  const db = getDb();
  const evt = db.events.find((e) => e.id === req.params.id);
  if (!evt || !evt.giftExchange) return res.status(404).json({ error: 'Gift exchange not found.' });

  const pairs = (evt.giftExchange.assignments || []).map((a) => {
    const giver = db.members.find((m) => m.id === a.giverId);
    const receiver = db.members.find((m) => m.id === a.receiverId);
    return {
      giverId: a.giverId,
      giverName: giver?.name || a.giverId,
      receiverId: a.receiverId,
      receiverName: receiver?.name || a.receiverId,
      opened: Boolean(a.openedAt),
      giftReady: Boolean(a.giftReady),
    };
  });

  res.json({ pairs });
});

// ---------- UPPER ROOM COMMUNITY ----------

app.post(
  '/api/posts',
  wrap(async (req, res) => {
    const { authorId, channel, unionTag, type, title, content, verse, pollOptions } = req.body || {};
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Write something to share with the church!' });
    }
    const db = getDb();
    const author = db.members.find((m) => m.id === authorId);
    if (!author) return res.status(404).json({ error: 'Member not found.' });

    const cleanPoll =
      type === 'poll' && Array.isArray(pollOptions)
        ? pollOptions
            .map((t) => String(t).trim())
            .filter(Boolean)
            .map((text) => ({ id: makeId('opt'), text, votes: [] }))
        : null;

    const post = {
      id: makeId('post'),
      channel: channel || 'upper-room',
      unionTag: VALID_UNIONS.includes(unionTag) ? unionTag : 'ALL',
      type: type || 'update',
      authorId: author.id,
      authorName: author.name,
      authorUnion: author.union || 'Associates',
      authorGroup: author.group,
      authorColor: author.avatarColor,
      title: (title || '').trim(),
      content: content.trim(),
      verse: (verse || '').trim(),
      pollOptions: cleanPoll && cleanPoll.length >= 2 ? cleanPoll : null,
      reactions: { amen: [], love: [], joy: [], fire: [] },
      prayingIds: [],
      comments: [],
      createdAt: new Date().toISOString(),
    };

    db.posts.unshift(post);
    author.talents = (author.talents || 0) + 15;
    awardBadge(author, 'esther_voice');
    addNehemiahStones(5);
    await saveDb();

    res.status(201).json({ post, state: buildPublicPayload() });
  })
);

app.post(
  '/api/posts/:id/react',
  wrap(async (req, res) => {
    const { memberId, reaction } = req.body || {};
    const db = getDb();
    const post = db.posts.find((p) => p.id === req.params.id);
    const member = db.members.find((m) => m.id === memberId);
    if (!post || !member) return res.status(404).json({ error: 'Post or member not found.' });

    if (reaction === 'pray') {
      post.prayingIds = post.prayingIds || [];
      if (post.prayingIds.includes(member.id)) {
        post.prayingIds = post.prayingIds.filter((id) => id !== member.id);
      } else {
        post.prayingIds.push(member.id);
        member.prayersOffered = (member.prayersOffered || 0) + 1;
        member.talents = (member.talents || 0) + 5;
        if (member.prayersOffered >= 3) awardBadge(member, 'barnabas_heart');
        addNehemiahStones(3);
      }
    } else if (['amen', 'love', 'joy', 'fire'].includes(reaction)) {
      post.reactions[reaction] = post.reactions[reaction] || [];
      if (post.reactions[reaction].includes(member.id)) {
        post.reactions[reaction] = post.reactions[reaction].filter((id) => id !== member.id);
      } else {
        post.reactions[reaction].push(member.id);
        addNehemiahStones(1);
      }
    }

    await saveDb();
    res.json({ state: buildPublicPayload() });
  })
);

app.post(
  '/api/posts/:id/comment',
  wrap(async (req, res) => {
    const { authorId, text } = req.body || {};
    if (!text || !text.trim()) return res.status(400).json({ error: 'Comment cannot be empty.' });
    const db = getDb();
    const post = db.posts.find((p) => p.id === req.params.id);
    const author = db.members.find((m) => m.id === authorId);
    if (!post || !author) return res.status(404).json({ error: 'Post or member not found.' });

    post.comments.push({
      id: makeId('cmt'),
      authorId: author.id,
      authorName: author.name,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    });
    author.talents = (author.talents || 0) + 5;
    addNehemiahStones(2);
    await saveDb();
    res.status(201).json({ state: buildPublicPayload() });
  })
);

app.post(
  '/api/posts/:id/vote',
  wrap(async (req, res) => {
    const { memberId, optionId } = req.body || {};
    const db = getDb();
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!post || !post.pollOptions) return res.status(404).json({ error: 'Poll not found.' });

    for (const opt of post.pollOptions) {
      opt.votes = opt.votes.filter((id) => id !== memberId);
      if (opt.id === optionId) {
        opt.votes.push(memberId);
      }
    }
    addNehemiahStones(1);
    await saveDb();
    res.json({ state: buildPublicPayload() });
  })
);

// ---------- COURTS OF GALILEE (BIBLE GAMES & LEADERBOARD) ----------

app.post(
  '/api/games/score',
  wrap(async (req, res) => {
    const { memberId, game, talentsEarned, detail, unlockedBadge } = req.body || {};
    const db = getDb();
    const member = db.members.find((m) => m.id === memberId);
    if (!member) return res.status(404).json({ error: 'Member not found.' });

    const pts = Math.max(0, Math.min(500, Number(talentsEarned) || 0));
    member.talents = (member.talents || 0) + pts;
    member.gamesPlayed = (member.gamesPlayed || 0) + 1;

    let newBadge = null;
    if (unlockedBadge && awardBadge(member, unlockedBadge)) {
      newBadge = unlockedBadge;
    }

    db.gameHistory.unshift({
      id: makeId('gh'),
      memberId: member.id,
      memberName: member.name,
      memberUnion: member.union || 'Associates',
      game: game || 'scrolls_of_solomon',
      detail: (detail || 'Completed a Bible challenge!').trim(),
      talentsEarned: pts,
      createdAt: new Date().toISOString(),
    });

    if (db.gameHistory.length > 100) {
      db.gameHistory = db.gameHistory.slice(0, 100);
    }

    addNehemiahStones(Math.max(4, Math.round(pts / 10)));
    await saveDb();

    res.status(201).json({
      newBadge,
      talentsTotal: member.talents,
      state: buildPublicPayload(),
    });
  })
);

// ---------- MOUNT CARMEL LIVE MULTIPLAYER ROOMS ----------

const BIBLICAL_GATE_NAMES = [
  'Mount Zion Arena',
  'Cana Courtyard',
  'Galilee Harbor',
  'Antioch Hall',
  'Bethany Loft',
  'Jericho Watchtower',
  'Shiloh Pavilion',
  'Bethel Terrace',
  'Emmaus Table',
  'Mount Carmel Peak',
];

function normalizeRoomPin(raw) {
  return String(raw || '')
    .replace(/[^A-Za-z0-9]/g, '')
    .trim()
    .toUpperCase();
}

function generateRandomPin(existingRooms) {
  const used = new Set((existingRooms || []).map((r) => r.code));
  for (let i = 0; i < 40; i++) {
    const pin = String(crypto.randomInt(100000, 999999));
    if (!used.has(pin)) return pin;
  }
  return String(crypto.randomInt(100000, 999999));
}

// Search & filter publicly opened rooms
app.get('/api/games/rooms', (req, res) => {
  const db = getDb();
  const q = String(req.query.q || '').trim().toLowerCase();
  const qNormalized = normalizeRoomPin(q);
  const union = String(req.query.union || '').trim();
  const status = String(req.query.status || '').trim();

  const rooms = (db.liveRooms || [])
    .filter((r) => {
      if (r.status === 'finished') return false;
      const isOpen = (r.visibility || 'open') === 'open';
      const isWatchableLive = Boolean(r.restrictedUnion) || r.status === 'question' || r.status === 'reveal';
      // Private unrestricted lobby rooms require exact PIN; sub-union restricted or ongoing rooms are watchable by all!
      if (!isOpen && !isWatchableLive && (!qNormalized || r.code !== qNormalized)) return false;

      if (union && union !== 'ANY' && (r.hostUnion || 'ALL') !== union) return false;
      if (status && status !== 'all') {
        if (status === 'in_play') {
          if (r.status !== 'question' && r.status !== 'reveal') return false;
        } else if (r.status !== status) {
          return false;
        }
      }

      if (q) {
        const hay = `${r.title} ${r.gateName || ''} ${r.hostName} ${r.hostUnion || ''} ${r.restrictedUnion || ''} ${r.mode || ''} ${r.code}`.toLowerCase();
        if (!hay.includes(q) && r.code !== qNormalized) return false;
      }
      return true;
    })
    .map(sanitizeLiveRoom);

  res.json({ rooms });
});

app.post(
  '/api/games/rooms',
  wrap(async (req, res) => {
    const { hostId, title, mode, visibility, hostUnion, restrictedUnion, questions } = req.body || {};
    const db = getDb();
    db.liveRooms = db.liveRooms || [];
    const host = db.members.find((m) => m.id === hostId);
    if (!host) return res.status(404).json({ error: 'Host member not found.' });
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'Questions are required to start a live room.' });
    }

    const pin = generateRandomPin(db.liveRooms);
    const gateName = BIBLICAL_GATE_NAMES[crypto.randomInt(0, BIBLICAL_GATE_NAMES.length)];
    const cleanMode = ['trivia', 'blitz', 'mystery'].includes(mode) ? mode : 'trivia';
    const cleanVis = visibility === 'private' ? 'private' : 'open';
    const secondsPerQuestion = cleanMode === 'blitz' ? 12 : 20;
    const resolvedUnion =
      hostUnion === 'ALL' || VALID_UNIONS.includes(hostUnion)
        ? hostUnion
        : host.union || 'ALL';
    const cleanRestrictedUnion = VALID_UNIONS.includes(restrictedUnion) ? restrictedUnion : null;

    const room = {
      code: pin,
      gateName,
      hostId: host.id,
      hostName: host.name,
      hostUnion: resolvedUnion,
      restrictedUnion: cleanRestrictedUnion,
      title: (title || `${gateName} Showdown`).trim(),
      mode: cleanMode,
      visibility: cleanVis,
      secondsPerQuestion,
      locked: false,
      status: 'lobby',
      currentIndex: 0,
      questionEndsAt: null,
      questions,
      players: [
        {
          memberId: host.id,
          name: host.name,
          union: host.union || 'Associates',
          avatarColor: host.avatarColor,
          score: 0,
          streak: 0,
          lastDelta: 0,
          answeredIndex: null,
        },
      ],
      reactions: [],
      createdAt: new Date().toISOString(),
    };

    db.liveRooms.unshift(room);
    if (db.liveRooms.length > 20) db.liveRooms = db.liveRooms.slice(0, 20);
    await saveDb();

    res.status(201).json({ room: sanitizeLiveRoom(room), state: buildPublicPayload() });
  })
);

app.get('/api/games/rooms/:code', (req, res) => {
  const db = getDb();
  const code = normalizeRoomPin(req.params.code);
  const room = (db.liveRooms || []).find((r) => r.code === code);
  if (!room) return res.status(404).json({ error: `Room PIN "${code}" not found.` });

  if (
    room.status === 'question' &&
    room.questionEndsAt &&
    Date.now() >= new Date(room.questionEndsAt).getTime()
  ) {
    room.status = 'reveal';
  }
  res.json({ room: sanitizeLiveRoom(room) });
});

app.post(
  '/api/games/rooms/:code/join',
  wrap(async (req, res) => {
    const { memberId } = req.body || {};
    const db = getDb();
    const code = normalizeRoomPin(req.params.code);
    const room = (db.liveRooms || []).find((r) => r.code === code);
    if (!room) return res.status(404).json({ error: `No active room found for PIN "${code}".` });
    if (room.status === 'finished') {
      return res.status(400).json({ error: 'This game room has already finished.' });
    }

    const member = db.members.find((m) => m.id === memberId);
    if (!member) return res.status(404).json({ error: 'Member not found.' });

    const alreadyIn = room.players.some((p) => p.memberId === member.id);
    if (!alreadyIn) {
      if (room.restrictedUnion && member.union !== room.restrictedUnion) {
        return res.status(403).json({
          error: `This game room is restricted to ${room.restrictedUnion} members only. You can still watch the Live Dashboard!`,
          restrictedUnion: room.restrictedUnion,
          canWatch: true,
        });
      }
      if (room.locked) {
        return res.status(403).json({
          error: 'The host has locked this room lobby. You can still watch the Live Dashboard!',
          canWatch: true,
        });
      }
      room.players.push({
        memberId: member.id,
        name: member.name,
        union: member.union || 'Associates',
        avatarColor: member.avatarColor,
        score: 0,
        streak: 0,
        lastDelta: 0,
        answeredIndex: null,
      });
      await saveDb();
    }

    res.json({ room: sanitizeLiveRoom(room), state: buildPublicPayload() });
  })
);

app.post(
  '/api/games/rooms/:code/leave',
  wrap(async (req, res) => {
    const { memberId } = req.body || {};
    const db = getDb();
    const code = normalizeRoomPin(req.params.code);
    const room = (db.liveRooms || []).find((r) => r.code === code);
    if (room && room.status === 'lobby' && room.hostId !== memberId) {
      room.players = room.players.filter((p) => p.memberId !== memberId);
      await saveDb();
    }
    res.json({ ok: true, state: buildPublicPayload() });
  })
);

app.post(
  '/api/games/rooms/:code/lock',
  wrap(async (req, res) => {
    const { hostId } = req.body || {};
    const db = getDb();
    const code = normalizeRoomPin(req.params.code);
    const room = (db.liveRooms || []).find((r) => r.code === code);
    if (!room) return res.status(404).json({ error: 'Room not found.' });
    if (room.hostId !== hostId) {
      return res.status(403).json({ error: 'Only the host can lock or unlock the room.' });
    }
    room.locked = !room.locked;
    await saveDb();
    res.json({ room: sanitizeLiveRoom(room), state: buildPublicPayload() });
  })
);

app.post(
  '/api/games/rooms/:code/start',
  wrap(async (req, res) => {
    const { hostId } = req.body || {};
    const db = getDb();
    const code = normalizeRoomPin(req.params.code);
    const room = (db.liveRooms || []).find((r) => r.code === code);
    if (!room) return res.status(404).json({ error: 'Room not found.' });
    if (room.hostId !== hostId) {
      return res.status(403).json({ error: 'Only the room host can start the round.' });
    }

    const durationMs = (room.secondsPerQuestion || 20) * 1000;
    room.status = 'question';
    room.currentIndex = 0;
    room.questionEndsAt = new Date(Date.now() + durationMs).toISOString();
    for (const p of room.players) {
      p.answeredIndex = null;
      p.lastDelta = 0;
    }
    await saveDb();
    res.json({ room: sanitizeLiveRoom(room), state: buildPublicPayload() });
  })
);

app.post(
  '/api/games/rooms/:code/answer',
  wrap(async (req, res) => {
    const { memberId, optionIndex } = req.body || {};
    const db = getDb();
    const code = normalizeRoomPin(req.params.code);
    const room = (db.liveRooms || []).find((r) => r.code === code);
    if (!room) return res.status(404).json({ error: 'Room not found.' });
    if (room.status !== 'question') {
      return res.json({ room: sanitizeLiveRoom(room) });
    }

    const player = room.players.find((p) => p.memberId === memberId);
    if (!player || player.answeredIndex !== null) {
      return res.json({ room: sanitizeLiveRoom(room) });
    }

    const q = room.questions[room.currentIndex];
    player.answeredIndex = Number(optionIndex);
    const durationMs = (room.secondsPerQuestion || 20) * 1000;

    if (player.answeredIndex === q.correctIndex) {
      const remainingMs = Math.max(
        0,
        new Date(room.questionEndsAt || Date.now()).getTime() - Date.now()
      );
      const speedBonus = Math.round((remainingMs / durationMs) * 80);
      player.streak = (player.streak || 0) + 1;
      const streakBonus = player.streak >= 2 ? 25 : 0;
      const delta = 100 + speedBonus + streakBonus;
      player.score += delta;
      player.lastDelta = delta;
    } else {
      player.streak = 0;
      player.lastDelta = 0;
    }

    if (room.players.every((p) => p.answeredIndex !== null)) {
      room.status = 'reveal';
    }

    await saveDb();
    res.json({ room: sanitizeLiveRoom(room) });
  })
);

app.post(
  '/api/games/rooms/:code/next',
  wrap(async (req, res) => {
    const { hostId } = req.body || {};
    const db = getDb();
    const code = normalizeRoomPin(req.params.code);
    const room = (db.liveRooms || []).find((r) => r.code === code);
    if (!room) return res.status(404).json({ error: 'Room not found.' });
    if (room.hostId !== hostId) {
      return res.status(403).json({ error: 'Only the host can advance the room.' });
    }

    const durationMs = (room.secondsPerQuestion || 20) * 1000;

    if (room.status === 'question') {
      room.status = 'reveal';
    } else if (room.status === 'reveal') {
      if (room.currentIndex + 1 < room.questions.length) {
        room.currentIndex += 1;
        room.status = 'question';
        room.questionEndsAt = new Date(Date.now() + durationMs).toISOString();
        for (const p of room.players) {
          p.answeredIndex = null;
          p.lastDelta = 0;
        }
      } else {
        room.status = 'finished';
        room.questionEndsAt = null;
        const sorted = [...room.players].sort((a, b) => b.score - a.score);
        for (let i = 0; i < sorted.length; i++) {
          const p = sorted[i];
          const member = db.members.find((m) => m.id === p.memberId);
          if (member) {
            const reward = Math.max(25, Math.round(p.score / 5) + (i === 0 ? 40 : 0));
            member.talents = (member.talents || 0) + reward;
            member.gamesPlayed = (member.gamesPlayed || 0) + 1;
            awardBadge(member, 'elijah_fire');
          }
        }
        const winner = sorted[0];
        if (winner) {
          db.gameHistory.unshift({
            id: makeId('gh'),
            memberId: winner.memberId,
            memberName: winner.name,
            memberUnion: winner.union,
            game: 'mount_carmel_live',
            detail: `Won "${room.title}" (${room.gateName}) with ${winner.score} pts!`,
            talentsEarned: Math.max(40, Math.round(winner.score / 5) + 40),
            createdAt: new Date().toISOString(),
          });
        }
        addNehemiahStones(20);
      }
    }

    await saveDb();
    res.json({ room: sanitizeLiveRoom(room), state: buildPublicPayload() });
  })
);

app.post(
  '/api/games/rooms/:code/react',
  wrap(async (req, res) => {
    const { memberId, emoji } = req.body || {};
    const db = getDb();
    const code = normalizeRoomPin(req.params.code);
    const room = (db.liveRooms || []).find((r) => r.code === code);
    if (!room) return res.status(404).json({ error: 'Room not found.' });
    const member = db.members.find((m) => m.id === memberId);

    room.reactions = room.reactions || [];
    room.reactions.push({
      id: makeId('rx'),
      emoji: String(emoji || '🔥').slice(0, 4),
      memberName: member?.name?.split(' ').slice(-1)[0] || 'Player',
      createdAt: new Date().toISOString(),
    });
    if (room.reactions.length > 16) room.reactions = room.reactions.slice(-16);
    await saveDb();
    res.json({ room: sanitizeLiveRoom(room) });
  })
);

// ---------- DAVID VS GOLIATH 1V1 DUELS ----------

app.post(
  '/api/games/duels',
  wrap(async (req, res) => {
    const { challengerId, opponentId, questionIds, challengerScore, challengerTimeMs } =
      req.body || {};
    const db = getDb();
    db.duels = db.duels || [];
    const challenger = db.members.find((m) => m.id === challengerId);
    const opponent = db.members.find((m) => m.id === opponentId);
    if (!challenger || !opponent) return res.status(404).json({ error: 'Member not found.' });
    if (challenger.id === opponent.id) {
      return res.status(400).json({ error: 'Pick another church member to challenge!' });
    }

    const duel = {
      id: makeId('duel'),
      challengerId: challenger.id,
      challengerName: challenger.name,
      challengerUnion: challenger.union || 'Associates',
      challengerColor: challenger.avatarColor,
      opponentId: opponent.id,
      opponentName: opponent.name,
      opponentUnion: opponent.union || 'Associates',
      opponentColor: opponent.avatarColor,
      questionIds: Array.isArray(questionIds) ? questionIds : [],
      challengerScore: Number(challengerScore) || 0,
      challengerTimeMs: Number(challengerTimeMs) || 30000,
      opponentScore: null,
      opponentTimeMs: null,
      status: 'pending',
      winnerId: null,
      createdAt: new Date().toISOString(),
      completedAt: null,
    };

    db.duels.unshift(duel);
    challenger.talents = (challenger.talents || 0) + 15;
    addNehemiahStones(5);
    await saveDb();
    res.status(201).json({ duel, state: buildPublicPayload() });
  })
);

app.post(
  '/api/games/duels/:id/complete',
  wrap(async (req, res) => {
    const { opponentId, opponentScore, opponentTimeMs } = req.body || {};
    const db = getDb();
    const duel = (db.duels || []).find((d) => d.id === req.params.id);
    if (!duel) return res.status(404).json({ error: 'Duel not found.' });
    if (duel.status === 'completed') {
      return res.json({ winnerId: duel.winnerId, state: buildPublicPayload() });
    }

    duel.opponentScore = Number(opponentScore) || 0;
    duel.opponentTimeMs = Number(opponentTimeMs) || 30000;
    duel.status = 'completed';
    duel.completedAt = new Date().toISOString();

    if (duel.opponentScore > duel.challengerScore) {
      duel.winnerId = duel.opponentId;
    } else if (duel.challengerScore > duel.opponentScore) {
      duel.winnerId = duel.challengerId;
    } else if (duel.opponentTimeMs < duel.challengerTimeMs) {
      duel.winnerId = duel.opponentId;
    } else if (duel.challengerTimeMs < duel.opponentTimeMs) {
      duel.winnerId = duel.challengerId;
    } else {
      duel.winnerId = 'tie';
    }

    const challenger = db.members.find((m) => m.id === duel.challengerId);
    const opponent = db.members.find((m) => m.id === (opponentId || duel.opponentId));

    if (duel.winnerId === 'tie') {
      if (challenger) challenger.talents += 25;
      if (opponent) opponent.talents += 25;
    } else {
      const winner = duel.winnerId === duel.challengerId ? challenger : opponent;
      const runnerUp = duel.winnerId === duel.challengerId ? opponent : challenger;
      if (winner) {
        winner.talents = (winner.talents || 0) + 55;
        winner.gamesPlayed = (winner.gamesPlayed || 0) + 1;
        awardBadge(winner, 'david_sling');
        db.gameHistory.unshift({
          id: makeId('gh'),
          memberId: winner.id,
          memberName: winner.name,
          memberUnion: winner.union,
          game: 'david_vs_goliath',
          detail: `Won 1v1 Duel vs ${runnerUp?.name || 'rival'} (${duel.challengerScore}–${duel.opponentScore})`,
          talentsEarned: 55,
          createdAt: new Date().toISOString(),
        });
      }
      if (runnerUp) {
        runnerUp.talents = (runnerUp.talents || 0) + 15;
        runnerUp.gamesPlayed = (runnerUp.gamesPlayed || 0) + 1;
      }
    }

    addNehemiahStones(12);
    await saveDb();
    res.json({ winnerId: duel.winnerId, state: buildPublicPayload() });
  })
);

// ---------- DAILY SHARED PUZZLE (DAILY JERICHO STREAK) ----------

app.post(
  '/api/games/daily',
  wrap(async (req, res) => {
    const { memberId, dateKey, won, marchesUsed, grid, talentsEarned } = req.body || {};
    const db = getDb();
    db.dailyCompletions = db.dailyCompletions || {};
    const member = db.members.find((m) => m.id === memberId);
    if (!member) return res.status(404).json({ error: 'Member not found.' });

    const day = String(dateKey || new Date().toISOString().split('T')[0]);
    db.dailyCompletions[day] = db.dailyCompletions[day] || [];

    const alreadyDone = db.dailyCompletions[day].some((e) => e.memberId === member.id);
    if (!alreadyDone) {
      db.dailyCompletions[day].push({
        memberId: member.id,
        memberName: member.name,
        union: member.union || 'Associates',
        won: Boolean(won),
        marchesUsed: Number(marchesUsed) || 0,
        grid: String(grid || ''),
        createdAt: new Date().toISOString(),
      });

      // Update streak cleanly
      const yesterday = new Date(new Date(`${day}T00:00:00Z`).getTime() - 86400000)
        .toISOString()
        .split('T')[0];
      if (won) {
        member.dailyStreak =
          member.lastDailyDate === yesterday ? (member.dailyStreak || 0) + 1 : 1;
        member.lastDailyDate = day;
        awardBadge(member, 'joshua_trumpet');
      } else {
        member.dailyStreak = 0;
        member.lastDailyDate = day;
      }

      const pts = Math.max(10, Math.min(120, Number(talentsEarned) || 0));
      member.talents = (member.talents || 0) + pts;
      member.gamesPlayed = (member.gamesPlayed || 0) + 1;
      addNehemiahStones(10);
      await saveDb();
    }

    res.status(201).json({
      streak: member.dailyStreak || 0,
      state: buildPublicPayload(),
    });
  })
);

// ---------- STATIC PRODUCTION FRONTEND (LOCAL ONLY; VERCEL SERVES dist/ VIA CDN) ----------

if (!process.env.VERCEL) {
  const distDir = path.resolve(__dirname, '..', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }
}

// Global JSON error handler
app.use((err, _req, res, _next) => {
  console.error('Bethany API error:', err);
  res.status(500).json({ error: err?.message || 'Unexpected server error.' });
});

export default app;
