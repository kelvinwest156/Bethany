import React, { useState, useEffect, useCallback, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  Radio,
  Copy,
  Play,
  ArrowRight,
  Users,
  Trophy,
  CheckCircle2,
  XCircle,
  Search,
  Plus,
  QrCode,
  Globe,
  Lock,
  Unlock,
  RefreshCw,
  X,
  Zap,
  Flame,
  Eye,
  Sparkles,
  Tv,
  ExternalLink,
  Shield,
} from 'lucide-react';
import type {
  AppState,
  HostScope,
  LiveRoom,
  LiveRoomMode,
  LiveRoomVisibility,
  Member,
  SubUnionId,
} from '../../types';
import { api } from '../../api';
import { SOLOMON_DECKS, SOLOMON_QUESTIONS, WHO_AM_I_MYSTERIES } from '../../data/bibleContent';
import { SUB_UNION_LIST } from '../../data/unions';
import { gameSound } from '../../utils/sound';
import { Avatar } from '../Avatar';
import { AvatarStack } from '../AvatarStack';
import { UnionBadge } from '../UnionBadge';
import { Modal } from '../Modal';
import { QRCodeCard, buildRoomWatchUrl, formatRoomPin } from '../QRCodeCard';
import { LiveRoomDashboard } from './LiveRoomDashboard';

interface MountCarmelLiveProps {
  state: AppState;
  currentMember: Member;
  initialJoinPin?: string | null;
  onConsumedJoinPin?: () => void;
  initialWatchPin?: string | null;
  onConsumedWatchPin?: () => void;
  onStateUpdate: (state: AppState) => void;
  onToast: (msg: string) => void;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const PAD_STYLES = [
  { label: 'A', bg: 'bg-[#EFF6FF] hover:bg-[#DBEAFE] border-[#BFDBFE]', dot: '#1D4ED8' },
  { label: 'B', bg: 'bg-[#FEF9C3] hover:bg-[#FEF08A] border-[#FDE047]', dot: '#B45309' },
  { label: 'C', bg: 'bg-[#FDF2F5] hover:bg-[#FCE7EE] border-[#F5C2D1]', dot: '#721C34' },
  { label: 'D', bg: 'bg-[#F0FDFA] hover:bg-[#CCFBF1] border-[#99F6E4]', dot: '#0F766E' },
];

const MODE_META: Record<
  LiveRoomMode,
  { label: string; short: string; desc: string; emoji: string; badgeBg: string; badgeText: string }
> = {
  trivia: {
    label: 'Classic Trivia',
    short: '20s Trivia',
    desc: '20s per Bible question',
    emoji: '⚡',
    badgeBg: '#EFF6FF',
    badgeText: '#1D4ED8',
  },
  blitz: {
    label: 'Elijah’s Blitz',
    short: '12s Blitz',
    desc: '12s rapid lightning rounds',
    emoji: '🔥',
    badgeBg: '#FEF2F2',
    badgeText: '#B9382C',
  },
  mystery: {
    label: 'Mystery Race',
    short: 'Who Am I?',
    desc: 'Live progressive character clues',
    emoji: '🔍',
    badgeBg: '#FEF3C7',
    badgeText: '#92400E',
  },
};

export const MountCarmelLive: React.FC<MountCarmelLiveProps> = ({
  state,
  currentMember,
  initialJoinPin,
  onConsumedJoinPin,
  initialWatchPin,
  onConsumedWatchPin,
  onStateUpdate,
  onToast,
}) => {
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [watchingCode, setWatchingCode] = useState<string | null>(null);
  const [watchingInitialRoom, setWatchingInitialRoom] = useState<LiveRoom | null>(null);
  const [joinPinInput, setJoinPinInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(20);

  // Room Discovery & Search state
  const [discoveredRooms, setDiscoveredRooms] = useState<LiveRoom[]>(() => state.liveRooms || []);
  const [searchQuery, setSearchQuery] = useState('');
  const [unionFilter, setUnionFilter] = useState<string>('ANY');
  const [statusFilter, setStatusFilter] = useState<'all' | 'lobby' | 'in_play'>('all');
  const [searching, setSearching] = useState(false);

  // Modals
  const [hostModalOpen, setHostModalOpen] = useState(false);
  const [projectorOpen, setProjectorOpen] = useState(false);

  // Host Room Form State
  const [hostTitle, setHostTitle] = useState('');
  const [hostMode, setHostMode] = useState<LiveRoomMode>('trivia');
  const [hostVisibility, setHostVisibility] = useState<LiveRoomVisibility>('open');
  const [hostUnion, setHostUnion] = useState<HostScope>(currentMember.union || 'ALL');
  const [restrictToHostUnion, setRestrictToHostUnion] = useState<boolean>(false);
  const [deckId, setDeckId] = useState<string>('all');
  const [questionCount, setQuestionCount] = useState<number>(5);

  const consumedPinRef = useRef<string | null>(null);
  const consumedWatchRef = useRef<string | null>(null);

  // Sync discovered rooms baseline from bootstrap when no filters active
  useEffect(() => {
    if (!searchQuery.trim() && unionFilter === 'ANY' && statusFilter === 'all') {
      setDiscoveredRooms(state.liveRooms || []);
    }
  }, [state.liveRooms, searchQuery, unionFilter, statusFilter]);

  // Fetch filtered rooms from backend
  const fetchOpenRooms = useCallback(
    async (silent = false) => {
      if (!silent) setSearching(true);
      try {
        const res = await api.listLiveRooms({
          q: searchQuery.trim() || undefined,
          union: unionFilter,
          status: statusFilter,
        });
        setDiscoveredRooms(res.rooms);
      } catch {
        // keep existing list
      } finally {
        if (!silent) setSearching(false);
      }
    },
    [searchQuery, unionFilter, statusFilter]
  );

  // Debounced search when on entry screen
  useEffect(() => {
    if (room) return;
    const t = window.setTimeout(() => fetchOpenRooms(false), 220);
    return () => window.clearTimeout(t);
  }, [room, fetchOpenRooms]);

  // Gentle auto-refresh of open rooms every 6s while browsing
  useEffect(() => {
    if (room) return;
    const id = window.setInterval(() => fetchOpenRooms(true), 6000);
    return () => window.clearInterval(id);
  }, [room, fetchOpenRooms]);

  // Join room handler
  const handleJoinRoom = useCallback(
    async (pinToJoin?: string, viaQr = false) => {
      const clean = (pinToJoin ?? joinPinInput).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      if (!clean) return;
      setBusy(true);
      try {
        const res = await api.joinLiveRoom(clean, currentMember.id);
        setRoom(res.room);
        setJoinPinInput('');
        onStateUpdate(res.state);
        gameSound.pinDrop();
        onToast(
          viaQr
            ? `Joined "${res.room.title}" (${res.room.gateName}) via QR invite!`
            : `Joined "${res.room.title}" · PIN ${formatRoomPin(res.room.code)}`
        );
      } catch (err) {
        const apiErr = err as Error & { restrictedUnion?: string; canWatch?: boolean };
        if (apiErr?.canWatch) {
          onToast(apiErr.message);
          setWatchingCode(clean);
          setWatchingInitialRoom(null);
        } else {
          onToast(apiErr instanceof Error ? apiErr.message : 'Room PIN not found.');
        }
      } finally {
        setBusy(false);
      }
    },
    [joinPinInput, currentMember.id, onStateUpdate, onToast]
  );

  // Deep-link QR auto-join when arriving with ?joinPin=XXXXXX
  useEffect(() => {
    if (!initialJoinPin) return;
    const clean = initialJoinPin.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (!clean || consumedPinRef.current === clean) return;
    consumedPinRef.current = clean;
    handleJoinRoom(clean, true).finally(() => {
      onConsumedJoinPin?.();
    });
  }, [initialJoinPin, handleJoinRoom, onConsumedJoinPin]);

  // Deep-link Live Spectator Dashboard when arriving with ?watchPin=XXXXXX
  useEffect(() => {
    if (!initialWatchPin) return;
    const clean = initialWatchPin.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (!clean || consumedWatchRef.current === clean) return;
    consumedWatchRef.current = clean;
    setWatchingCode(clean);
    setWatchingInitialRoom(
      (state.liveRooms || []).find((r) => r.code === clean) || null
    );
    onConsumedWatchPin?.();
  }, [initialWatchPin, onConsumedWatchPin, state.liveRooms]);

  // Live poll while inside an active room (every 1.5s)
  const pollRoom = useCallback(async (code: string) => {
    try {
      const res = await api.getLiveRoom(code);
      setRoom((prev) => {
        if (prev && prev.status !== 'finished' && res.room.status === 'finished') {
          gameSound.victory();
          confetti({ particleCount: 100, spread: 85, origin: { y: 0.55 } });
        }
        return res.room;
      });
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    if (!room || room.status === 'finished') return;
    const id = window.setInterval(() => pollRoom(room.code), 1500);
    return () => window.clearInterval(id);
  }, [room?.code, room?.status, pollRoom]);

  // Smooth countdown synced to server `questionEndsAt`
  useEffect(() => {
    if (!room || room.status !== 'question' || !room.questionEndsAt) return;
    const update = () => {
      const diff = Math.max(
        0,
        Math.ceil((new Date(room.questionEndsAt!).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
      if (diff <= 4 && diff > 0) gameSound.tick();
    };
    update();
    const id = window.setInterval(update, 500);
    return () => window.clearInterval(id);
  }, [room?.status, room?.questionEndsAt, room?.currentIndex]);

  async function handleHostRoom(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      let picked: {
        id: string;
        question: string;
        clues?: string[];
        options: [string, string, string, string];
        correctIndex: number;
        reference: string;
      }[] = [];

      let defaultTitle = 'Bible Arena Showdown';

      if (hostMode === 'mystery') {
        const mysteries = shuffle(WHO_AM_I_MYSTERIES).slice(0, 5);
        picked = mysteries.map((m) => {
          const shuffledChoices = shuffle(m.choices);
          const correctIndex = Math.max(0, shuffledChoices.indexOf(m.answer));
          return {
            id: m.id,
            question: 'Who Am I in Scripture?',
            clues: m.clues.slice(0, 3),
            options: [
              shuffledChoices[0],
              shuffledChoices[1],
              shuffledChoices[2],
              shuffledChoices[3],
            ] as [string, string, string, string],
            correctIndex,
            reference: m.reference,
          };
        });
        defaultTitle = 'Upper Room Mystery Race';
      } else {
        const pool =
          deckId === 'all'
            ? SOLOMON_QUESTIONS
            : SOLOMON_QUESTIONS.filter((q) => q.deck === deckId);
        picked = shuffle(pool)
          .slice(0, Math.min(questionCount, pool.length))
          .map((q) => ({
            id: q.id,
            question: q.question,
            options: q.options,
            correctIndex: q.correctIndex,
            reference: q.reference,
          }));
        const deckLabel = SOLOMON_DECKS.find((d) => d.id === deckId)?.label || 'All Scriptures';
        defaultTitle =
          hostMode === 'blitz' ? `${deckLabel} 12s Blitz` : `${deckLabel} Showdown`;
      }

      const restrictedUnion: SubUnionId | null =
        hostUnion !== 'ALL' && restrictToHostUnion ? (hostUnion as SubUnionId) : null;

      const res = await api.createLiveRoom({
        hostId: currentMember.id,
        title: hostTitle.trim() || defaultTitle,
        mode: hostMode,
        visibility: hostVisibility,
        hostUnion,
        restrictedUnion,
        questions: picked,
      });

      setRoom(res.room);
      setHostModalOpen(false);
      setHostTitle('');
      setRestrictToHostUnion(false);
      onStateUpdate(res.state);
      gameSound.pinDrop();
      onToast(
        restrictedUnion
          ? `${res.room.gateName} (${restrictedUnion} Only) is live! PIN ${formatRoomPin(res.room.code)}`
          : `${res.room.gateName} is live! PIN ${formatRoomPin(res.room.code)} · Show QR to invite.`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create room.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLeaveRoom() {
    if (!room) return;
    const code = room.code;
    setRoom(null);
    setProjectorOpen(false);
    try {
      const res = await api.leaveLiveRoom(code, currentMember.id);
      onStateUpdate(res.state);
    } catch {
      // ignore
    }
  }

  async function handleToggleLock() {
    if (!room) return;
    setBusy(true);
    try {
      const res = await api.toggleLockLiveRoom(room.code, currentMember.id);
      setRoom(res.room);
      onStateUpdate(res.state);
      gameSound.tap();
      onToast(res.room.locked ? 'Lobby locked — no new players can join.' : 'Lobby unlocked!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update lock.');
    } finally {
      setBusy(false);
    }
  }

  async function handleStart() {
    if (!room) return;
    setBusy(true);
    try {
      const res = await api.startLiveRoom(room.code, currentMember.id);
      setRoom(res.room);
      setProjectorOpen(false);
      onStateUpdate(res.state);
      gameSound.correct();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not start.');
    } finally {
      setBusy(false);
    }
  }

  async function handleAnswer(idx: number) {
    if (!room) return;
    gameSound.tap();
    try {
      const res = await api.answerLiveRoom(room.code, currentMember.id, idx);
      setRoom(res.room);
      const me = res.room.players.find((p) => p.memberId === currentMember.id);
      if (res.room.status === 'reveal' && me) {
        if (me.lastDelta > 0) gameSound.correct();
        else gameSound.wrong();
      }
    } catch {
      // ignore
    }
  }

  async function handleAdvance() {
    if (!room) return;
    setBusy(true);
    try {
      const res = await api.advanceLiveRoom(room.code, currentMember.id);
      setRoom(res.room);
      onStateUpdate(res.state);
      if (res.room.status === 'finished') {
        gameSound.victory();
        confetti({ particleCount: 110, spread: 90, origin: { y: 0.55 } });
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not advance.');
    } finally {
      setBusy(false);
    }
  }

  async function handleReact(emoji: string) {
    if (!room) return;
    gameSound.tap();
    try {
      const res = await api.reactLiveRoom(room.code, currentMember.id, emoji);
      setRoom(res.room);
    } catch {
      // ignore
    }
  }

  async function handleCopyWatchLink(targetCode: string) {
    const url = buildRoomWatchUrl(targetCode);
    try {
      await navigator.clipboard.writeText(url);
      onToast('Live Dashboard projector link copied! Share it or open on the main screen.');
    } catch {
      onToast(url);
    }
  }

  // ---------- LIVE SPECTATOR / PROJECTOR DASHBOARD VIEW ----------
  if (watchingCode) {
    return (
      <LiveRoomDashboard
        code={watchingCode}
        initialRoom={watchingInitialRoom}
        currentMember={currentMember}
        onExit={() => {
          setWatchingCode(null);
          setWatchingInitialRoom(null);
        }}
        onJoinAsPlayer={(pin) => {
          setWatchingCode(null);
          setWatchingInitialRoom(null);
          handleJoinRoom(pin);
        }}
        onToast={onToast}
      />
    );
  }

  // ---------- ENTRY SCREEN (JOIN BY PIN, HOST MODAL & SEARCH OPENED ROOMS) ----------
  if (!room) {
    const cleanPinDigits = joinPinInput.replace(/[^A-Za-z0-9]/g, '');
    const hasFilters = Boolean(searchQuery.trim() || unionFilter !== 'ANY' || statusFilter !== 'all');

    return (
      <div className="max-w-3xl mx-auto space-y-6 animate-enter">
        {/* Quick Join PIN + Host Room Action Bar */}
        <div className="min-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="micro-label">Join by PIN or QR</div>
              <p className="text-xs text-[#6E7178] mt-0.5">
                Enter a host’s 6-digit PIN or launch your own room with a scannable QR code
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setHostUnion(currentMember.union || 'ALL');
                setRestrictToHostUnion(false);
                setHostModalOpen(true);
              }}
              className="px-4 py-2.5 rounded-full bg-[#111315] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" /> Host Room
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleJoinRoom();
            }}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2"
          >
            <div className="relative flex-1 min-w-[160px]">
              <input
                type="text"
                inputMode="numeric"
                maxLength={7}
                value={joinPinInput}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                  setJoinPinInput(raw.length > 3 ? `${raw.slice(0, 3)} ${raw.slice(3)}` : raw);
                }}
                placeholder="482 915"
                aria-label="Enter 6-digit Room PIN"
                className="w-full px-4 py-3 bg-[#F7F6F2] rounded-2xl text-center font-mono-code text-base font-bold tracking-[0.2em] text-[#111315] placeholder:text-[#8A8E96]/70 focus:outline-none focus:ring-2 focus:ring-[#1F4B38]/20"
              />
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                disabled={busy || cleanPinDigits.length < 4}
                onClick={() => {
                  setWatchingCode(cleanPinDigits);
                  setWatchingInitialRoom(null);
                }}
                className="flex-1 sm:flex-initial px-4 py-3 rounded-2xl bg-[#F7F6F2] hover:bg-[#EFECE6] text-[#111315] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-40 shrink-0"
              >
                <Tv className="w-3.5 h-3.5 text-[#1F4B38]" /> Watch
              </button>
              <button
                type="submit"
                disabled={busy || cleanPinDigits.length < 4}
                className="flex-1 sm:flex-initial px-6 py-3 rounded-2xl bg-[#1F4B38] hover:bg-[#173A2B] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-40 shrink-0"
              >
                Join <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>

        {/* Search & Discover Opened Rooms */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="micro-label">Opened Campus Rooms</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E8F1EC] text-[#1F4B38] text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#1F4B38] animate-pulse" />
                {discoveredRooms.length} Found
              </span>
            </div>
            <button
              type="button"
              onClick={() => fetchOpenRooms(false)}
              title="Refresh open rooms"
              className="w-8 h-8 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.06] text-[#6E7178] flex items-center justify-center cursor-pointer transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${searching ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#8A8E96] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search opened rooms by title, host, gate, mode, or exact PIN…"
              aria-label="Search opened rooms"
              className="w-full pl-11 pr-10 py-3 bg-white border border-black/[0.07] rounded-2xl text-xs font-medium text-[#111315] placeholder:text-[#8A8E96] focus:outline-none focus:ring-2 focus:ring-[#1F4B38]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="w-6 h-6 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#52525B] flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Compact Filter Pills (Union + Status) */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ANY', label: 'All Unions' },
              { id: 'ALL', label: 'Joint PU' },
              ...SUB_UNION_LIST.map((u) => ({ id: u.id, label: u.name })),
            ].map((pill) => {
              const active = unionFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setUnionFilter(pill.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[#111315] text-white'
                      : 'bg-white border border-black/[0.06] text-[#6E7178] hover:text-[#111315]'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}

            <span className="h-4 w-px bg-black/[0.08] mx-1 hidden sm:inline-block" />

            {(
              [
                { id: 'all', label: 'Any Status' },
                { id: 'lobby', label: 'Lobby' },
                { id: 'in_play', label: 'In Play' },
              ] as const
            ).map((st) => {
              const active = statusFilter === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[#1F4B38] text-white'
                      : 'bg-white border border-black/[0.06] text-[#6E7178] hover:text-[#111315]'
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>

          {/* Discovered Rooms Grid */}
          {discoveredRooms.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {discoveredRooms.map((r) => {
                const modeInfo = MODE_META[r.mode || 'trivia'] || MODE_META.trivia;
                const isLobby = r.status === 'lobby';
                const isPrivate = r.visibility === 'private';
                const isUnionRestricted = Boolean(
                  r.restrictedUnion && currentMember.union !== r.restrictedUnion
                );
                const canDirectJoin =
                  !r.locked &&
                  !isUnionRestricted &&
                  (!isPrivate || r.hostId === currentMember.id || r.restrictedUnion === currentMember.union);

                return (
                  <div
                    key={r.code}
                    className="min-card min-card-interactive p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      {/* Status + Mode + Restriction */}
                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              isLobby
                                ? 'bg-[#E8F1EC] text-[#1F4B38]'
                                : 'bg-[#FEF2F2] text-[#B9382C]'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                                isLobby ? 'bg-[#1F4B38]' : 'bg-[#B9382C]'
                              }`}
                            />
                            {isLobby ? 'Open Lobby' : 'Live Now'}
                          </span>

                          {r.restrictedUnion && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold">
                              <Lock className="w-2.5 h-2.5" /> {r.restrictedUnion} Only
                            </span>
                          )}

                          {isPrivate && !r.restrictedUnion && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F7F6F2] text-[#6E7178] text-[10px] font-bold">
                              <Lock className="w-2.5 h-2.5" /> Private
                            </span>
                          )}
                        </div>

                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          style={{
                            backgroundColor: modeInfo.badgeBg,
                            color: modeInfo.badgeText,
                          }}
                        >
                          {modeInfo.emoji} {modeInfo.short}
                        </span>
                      </div>

                      {/* Title + Biblical Gate + Host */}
                      <div className="space-y-1">
                        <h3 className="text-[15px] font-bold text-[#111315] leading-snug line-clamp-1">
                          {r.title}
                        </h3>
                        <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-[#6E7178]">
                          <span>🏛️ {r.gateName || 'Mount Carmel'}</span>
                          <span>·</span>
                          <span className="truncate">{r.hostName}</span>
                          {r.hostUnion && r.hostUnion !== 'ALL' ? (
                            <UnionBadge union={r.hostUnion} size="xs" />
                          ) : (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#F7F6F2] text-[10px] font-semibold text-[#111315]">
                              Joint PU
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Footer: Players + PIN + Watch & Join Buttons */}
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-black/[0.05]">
                      <div className="flex items-center gap-2 min-w-0">
                        <AvatarStack
                          members={r.players.map((p) => ({
                            id: p.memberId,
                            name: p.name,
                            avatarColor: p.avatarColor,
                          }))}
                          max={3}
                          size="xs"
                        />
                        <span className="font-mono-code text-[11px] font-bold text-[#6E7178]">
                          {isPrivate && isUnionRestricted ? 'Watch Only' : formatRoomPin(r.code)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setWatchingCode(r.code);
                            setWatchingInitialRoom(r);
                          }}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                            !canDirectJoin
                              ? 'bg-[#111315] hover:bg-[#1F4B38] text-white'
                              : 'bg-[#F7F6F2] hover:bg-[#EFECE6] text-[#111315]'
                          }`}
                        >
                          <Tv className="w-3 h-3" />
                          {!canDirectJoin ? 'Watch Live' : 'Watch'}
                        </button>

                        {canDirectJoin && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleJoinRoom(r.code)}
                            className="px-3.5 py-1.5 rounded-full bg-[#111315] hover:bg-[#1F4B38] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition disabled:opacity-40"
                          >
                            Join <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="min-card p-8 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-[#F7F6F2] text-[#6E7178] flex items-center justify-center mx-auto">
                <Radio className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="text-sm font-bold text-[#111315]">
                  {hasFilters ? 'No matching rooms open' : 'No open rooms right now'}
                </div>
                <p className="text-xs text-[#6E7178]">
                  {hasFilters
                    ? 'Try clearing filters or enter a private room’s exact 6-digit PIN above.'
                    : 'Be the first host — create a room and share your QR code!'}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-1">
                {hasFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setUnionFilter('ANY');
                      setStatusFilter('all');
                    }}
                    className="px-4 py-2 rounded-full bg-[#F7F6F2] hover:bg-[#EFECE6] text-xs font-semibold text-[#111315] cursor-pointer"
                  >
                    Clear Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setHostModalOpen(true)}
                  className="px-4 py-2 rounded-full bg-[#1F4B38] hover:bg-[#173A2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Host Room
                </button>
              </div>
            </div>
          )}
        </div>

        {/* HOST ROOM STUDIO MODAL */}
        <Modal
          isOpen={hostModalOpen}
          onClose={() => setHostModalOpen(false)}
          title="Host a Live Room"
          subtitle="Generates a random 6-digit PIN & scannable QR invite"
          size="md"
        >
          <form onSubmit={handleHostRoom} className="space-y-5">
            {/* Room Name */}
            <div className="space-y-1.5">
              <label className="micro-label block">Room Title (Optional)</label>
              <input
                type="text"
                maxLength={60}
                value={hostTitle}
                onChange={(e) => setHostTitle(e.target.value)}
                placeholder="e.g. Sunday After-Service Showdown"
                className="w-full px-4 py-2.5 bg-[#F7F6F2] rounded-xl text-xs font-medium text-[#111315] placeholder:text-[#8A8E96] focus:outline-none focus:ring-2 focus:ring-[#1F4B38]/20"
              />
            </div>

            {/* 3 Creative Game Modes */}
            <div className="space-y-1.5">
              <label className="micro-label block">Game Mode</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(['trivia', 'blitz', 'mystery'] as LiveRoomMode[]).map((m) => {
                  const info = MODE_META[m];
                  const active = hostMode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setHostMode(m)}
                      className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-[#111315] text-white border-[#111315]'
                          : 'bg-[#F7F6F2] hover:bg-[#EFECE6] text-[#111315] border-transparent'
                      }`}
                    >
                      <div className="text-lg leading-none">{info.emoji}</div>
                      <div className="text-xs font-bold mt-2">{info.label}</div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          active ? 'text-white/75' : 'text-[#6E7178]'
                        }`}
                      >
                        {info.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Topic & Round Count */}
            {hostMode === 'mystery' ? (
              <div className="p-3.5 rounded-2xl bg-[#FEF3C7]/60 text-xs text-[#78350F] flex items-center gap-2.5">
                <Eye className="w-4 h-4 shrink-0" />
                <span>
                  <strong>5 Bible Character Mysteries</strong> — 3 progressive clues unlock live
                  every 5 seconds while players race to guess!
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <label className="micro-label block">Scripture Deck</label>
                  <select
                    value={deckId}
                    onChange={(e) => setDeckId(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#F7F6F2] rounded-xl text-xs font-semibold text-[#111315]"
                  >
                    {SOLOMON_DECKS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.emoji} {d.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="micro-label block">Rounds</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[5, 8].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setQuestionCount(cnt)}
                        className={`py-2.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                          questionCount === cnt
                            ? 'bg-[#111315] text-white'
                            : 'bg-[#F7F6F2] text-[#6E7178]'
                        }`}
                      >
                        {cnt} Qs
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Host Union Scope */}
            <div className="space-y-1.5">
              <label className="micro-label block">Hosted By</label>
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', ...SUB_UNION_LIST.map((u) => u.id)] as HostScope[]).map((scope) => {
                  const active = hostUnion === scope;
                  return (
                    <button
                      key={scope}
                      type="button"
                      onClick={() => {
                        setHostUnion(scope);
                        if (scope === 'ALL') setRestrictToHostUnion(false);
                      }}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer transition ${
                        active
                          ? 'bg-[#111315] text-white'
                          : 'bg-[#F7F6F2] text-[#6E7178] hover:text-[#111315]'
                      }`}
                    >
                      {scope === 'ALL' ? 'Joint PU' : scope}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visibility Toggle (Open vs Private) */}
            <div className="space-y-1.5">
              <label className="micro-label block">Room Visibility</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHostVisibility('open')}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-start gap-2.5 ${
                    hostVisibility === 'open'
                      ? 'bg-[#E8F1EC] border-[#1F4B38] text-[#111315]'
                      : 'bg-[#F7F6F2] border-transparent text-[#6E7178]'
                  }`}
                >
                  <Globe className="w-4 h-4 text-[#1F4B38] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-[#111315]">Open Campus</div>
                    <div className="text-[10px] text-[#6E7178]">Appears in room search</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHostVisibility('private');
                    if (hostUnion !== 'ALL') setRestrictToHostUnion(true);
                  }}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-start gap-2.5 ${
                    hostVisibility === 'private'
                      ? 'bg-[#FEF3C7] border-[#D97706] text-[#111315]'
                      : 'bg-[#F7F6F2] border-transparent text-[#6E7178]'
                  }`}
                >
                  <Lock className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-[#111315]">Private Invite</div>
                    <div className="text-[10px] text-[#6E7178]">QR &amp; PIN · Spectators watch</div>
                  </div>
                </button>
              </div>
            </div>

            {/* Sub-Union Player Restriction (when hosted by a specific sub-union) */}
            {hostUnion !== 'ALL' && (
              <div className="space-y-1.5">
                <label className="micro-label block">Who Can Join as Players</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRestrictToHostUnion(false)}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                      !restrictToHostUnion
                        ? 'bg-[#111315] text-white border-[#111315]'
                        : 'bg-[#F7F6F2] text-[#111315] border-transparent'
                    }`}
                  >
                    <div className="text-xs font-bold">All Sub-Unions</div>
                    <div
                      className={`text-[10px] mt-0.5 ${
                        !restrictToHostUnion ? 'text-white/75' : 'text-[#6E7178]'
                      }`}
                    >
                      Any PU member can play
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRestrictToHostUnion(true)}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                      restrictToHostUnion
                        ? 'bg-[#FEF3C7] border-[#D97706] text-[#111315]'
                        : 'bg-[#F7F6F2] text-[#111315] border-transparent'
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5 text-[#B45309]" /> {hostUnion} Only
                    </div>
                    <div className="text-[10px] text-[#6E7178] mt-0.5">
                      Other unions watch live only
                    </div>
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3.5 rounded-full bg-[#1F4B38] hover:bg-[#173A2B] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition shadow-sm disabled:opacity-50"
            >
              <QrCode className="w-4 h-4" />
              {busy ? 'Creating Room…' : 'Create Room & Generate QR Code'}
            </button>
          </form>
        </Modal>
      </div>
    );
  }

  // ---------- INSIDE LIVE ROOM ----------
  const isHost = room.hostId === currentMember.id;
  const myPlayer = room.players.find((p) => p.memberId === currentMember.id);
  const answeredCount = room.players.filter((p) => p.answeredIndex !== null).length;
  const sortedPlayers = [...room.players].sort((a, b) => b.score - a.score);
  const modeInfo = MODE_META[room.mode || 'trivia'] || MODE_META.trivia;
  const totalSeconds = room.secondsPerQuestion || (room.mode === 'blitz' ? 12 : 20);
  const elapsedSeconds = Math.max(0, totalSeconds - secondsLeft);

  const unionScores = SUB_UNION_LIST.map((u) => {
    const pts = room.players
      .filter((p) => p.union === u.id)
      .reduce((sum, p) => sum + p.score, 0);
    return { meta: u, pts };
  }).sort((a, b) => b.pts - a.pts);

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-enter">
      {/* Room Top Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(room.code).catch(() => {});
              onToast(`Copied PIN ${formatRoomPin(room.code)}!`);
            }}
            className="px-3.5 py-1.5 rounded-full bg-[#111315] text-white font-mono-code text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>{formatRoomPin(room.code)}</span>
            <Copy className="w-3 h-3 opacity-70" />
          </button>

          <button
            type="button"
            onClick={() => setProjectorOpen(true)}
            className="px-3 py-1.5 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.06] text-[#111315] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <QrCode className="w-3.5 h-3.5" /> Invite QR
          </button>

          <button
            type="button"
            onClick={() => {
              setWatchingCode(room.code);
              setWatchingInitialRoom(room);
            }}
            className="px-3 py-1.5 rounded-full bg-[#E8F1EC] hover:bg-[#D7E8DF] text-[#1F4B38] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <Tv className="w-3.5 h-3.5" /> Live Dashboard
          </button>

          <button
            type="button"
            onClick={() => handleCopyWatchLink(room.code)}
            title="Copy Projector Live Dashboard Link"
            className="px-3 py-1.5 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.06] text-[#6E7178] hover:text-[#111315] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition"
          >
            <ExternalLink className="w-3 h-3" /> Projector Link
          </button>

          <span className="text-xs text-[#6E7178] inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5" /> {room.players.length}
          </span>
        </div>

        <button
          type="button"
          onClick={handleLeaveRoom}
          className="text-xs font-semibold text-[#6E7178] hover:text-[#111315] cursor-pointer"
        >
          Leave Room
        </button>
      </div>

      {/* LOBBY PHASE */}
      {room.status === 'lobby' && (
        <div className="min-card p-5 sm:p-7 space-y-6">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                  style={{ backgroundColor: modeInfo.badgeBg, color: modeInfo.badgeText }}
                >
                  {modeInfo.emoji} {modeInfo.label}
                </span>
                <span className="text-[11px] font-mono-code text-[#6E7178]">
                  {room.totalQuestions} rounds · {totalSeconds}s
                </span>
                {room.restrictedUnion && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold inline-flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" /> {room.restrictedUnion} Players Only
                  </span>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#111315]">{room.title}</h2>
              <p className="text-xs text-[#6E7178]">Hosted by {room.hostName}</p>
            </div>
            {room.hostUnion && room.hostUnion !== 'ALL' && (
              <UnionBadge union={room.hostUnion} size="sm" />
            )}
          </div>

          {/* Embedded Scannable QR Code + 6-Digit PIN Card */}
          <QRCodeCard
            code={room.code}
            gateName={room.gateName || 'Mount Carmel Arena'}
            title={room.title}
            visibility={room.visibility || 'open'}
            variant="compact"
            onOpenProjector={() => setProjectorOpen(true)}
            onToast={onToast}
          />

          {/* Players in Lobby */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="micro-label">Players Ready ({room.players.length})</span>
              {room.locked && (
                <span className="text-[11px] font-semibold text-[#B9382C] inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Lobby Locked
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {room.players.map((p) => (
                <div
                  key={p.memberId}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F7F6F2] text-xs font-semibold"
                >
                  <Avatar name={p.name} color={p.avatarColor} size="xs" />
                  <span>{p.name}</span>
                  {p.memberId === room.hostId && (
                    <span className="text-[10px] font-bold text-[#1F4B38]">Host</span>
                  )}
                  <UnionBadge union={p.union} size="xs" />
                </div>
              ))}
            </div>
          </div>

          {/* Host Controls or Waiting Indicator */}
          {isHost ? (
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-black/[0.05]">
              <button
                type="button"
                onClick={handleToggleLock}
                disabled={busy}
                className="px-4 py-2.5 rounded-full bg-[#F7F6F2] hover:bg-[#EFECE6] text-[#111315] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                {room.locked ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" /> Unlock Lobby
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" /> Lock Lobby
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleStart}
                disabled={busy}
                className="flex-1 sm:flex-initial px-7 py-3 rounded-full bg-[#1F4B38] hover:bg-[#173A2B] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm transition"
              >
                <Play className="w-4 h-4" /> Start Showdown ({room.players.length})
              </button>
            </div>
          ) : (
            <div className="text-center py-2 text-xs font-medium text-[#6E7178] animate-pulse">
              Waiting for {room.hostName} to start the round…
            </div>
          )}
        </div>
      )}

      {/* LIVE QUESTION & REVEAL PHASES */}
      {(room.status === 'question' || room.status === 'reveal') && room.currentQuestion && (
        <div className="min-card p-6 sm:p-8 space-y-6">
          {/* Progress + Timer */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono-code font-bold">
              <span className="inline-flex items-center gap-1.5">
                {room.mode === 'blitz' && <Flame className="w-3.5 h-3.5 text-[#B9382C]" />}
                {room.mode === 'trivia' && <Zap className="w-3.5 h-3.5 text-[#1D4ED8]" />}
                {room.mode === 'mystery' && <Sparkles className="w-3.5 h-3.5 text-[#C68728]" />}
                R{room.currentIndex + 1}/{room.totalQuestions}
              </span>
              <span className="text-[#6E7178]">
                {answeredCount}/{room.players.length} answered
              </span>
              <span
                className={
                  secondsLeft <= 4 && room.status === 'question' ? 'text-[#B9382C]' : ''
                }
              >
                {room.status === 'question' ? `${secondsLeft}s` : 'REVEAL'}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#EFECE6] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  secondsLeft <= 4 && room.status === 'question' ? 'bg-[#B9382C]' : 'bg-[#1F4B38]'
                }`}
                style={{
                  width:
                    room.status === 'question'
                      ? `${Math.min(100, (secondsLeft / totalSeconds) * 100)}%`
                      : '0%',
                }}
              />
            </div>
          </div>

          <h2 className="text-xl sm:text-2xl font-bold text-[#111315] leading-snug">
            {room.currentQuestion.question}
          </h2>

          {/* Progressive Live Clues for Mystery Race Mode */}
          {room.mode === 'mystery' &&
            room.currentQuestion.clues &&
            room.currentQuestion.clues.length > 0 && (
              <div className="space-y-2">
                {room.currentQuestion.clues.map((clue, cIdx) => {
                  const unlockAt = cIdx * 5;
                  const unlocked = room.status === 'reveal' || elapsedSeconds >= unlockAt;
                  const waitSec = Math.max(1, unlockAt - elapsedSeconds);
                  return unlocked ? (
                    <div
                      key={cIdx}
                      className="p-3.5 rounded-2xl bg-[#FEF3C7]/60 border border-[#F59E0B]/25 text-xs sm:text-sm text-[#111315] flex items-start gap-2.5 animate-enter"
                    >
                      <span className="px-2 py-0.5 rounded-full bg-[#111315] text-white font-mono-code text-[10px] font-bold shrink-0 mt-0.5">
                        CLUE {cIdx + 1}
                      </span>
                      <span className="leading-snug">{clue}</span>
                    </div>
                  ) : (
                    <div
                      key={cIdx}
                      className="px-3.5 py-2.5 rounded-2xl border border-dashed border-black/[0.1] bg-[#F7F6F2]/70 text-[11px] font-medium text-[#8A8E96] flex items-center justify-between"
                    >
                      <span>Clue {cIdx + 1} locked…</span>
                      <span className="font-mono-code">unlocks in {waitSec}s</span>
                    </div>
                  );
                })}
              </div>
            )}

          {/* 4 Tactile Color Pads */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {room.currentQuestion.options.map((opt, idx) => {
              const pad = PAD_STYLES[idx];
              const myChoice = myPlayer?.answeredIndex;
              const isChosen = myChoice === idx;
              const isCorrect =
                room.status === 'reveal' && room.currentQuestion?.correctIndex === idx;
              const isWrongChosen = room.status === 'reveal' && isChosen && !isCorrect;

              let cls = pad.bg;
              if (room.status === 'reveal') {
                if (isCorrect) cls = 'bg-[#E8F1EC] border-[#1F4B38] ring-2 ring-[#1F4B38]/25';
                else if (isWrongChosen) cls = 'bg-[#FEF2F2] border-[#B9382C]';
                else cls = 'bg-[#F7F6F2] border-transparent opacity-45';
              } else if (isChosen) {
                cls = 'bg-[#111315] text-white border-[#111315]';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={room.status !== 'question' || myChoice !== null}
                  onClick={() => handleAnswer(idx)}
                  className={`p-4 rounded-2xl border text-left text-sm font-semibold flex items-center justify-between gap-3 transition cursor-pointer ${cls}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-7 h-7 rounded-xl text-white text-xs font-bold flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor:
                          isChosen && room.status === 'question' ? '#C68728' : pad.dot,
                      }}
                    >
                      {pad.label}
                    </span>
                    <span className="leading-snug">{opt}</span>
                  </div>
                  {isCorrect && <CheckCircle2 className="w-5 h-5 text-[#1F4B38] shrink-0" />}
                  {isWrongChosen && <XCircle className="w-5 h-5 text-[#B9382C] shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Live Reactions Strip */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.05]">
            <div className="flex gap-1.5">
              {['🔥', '🙌', '😂', '⚡', '🙏'].map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => handleReact(em)}
                  className="w-9 h-9 rounded-full bg-[#F7F6F2] hover:bg-[#EFECE6] active:scale-90 text-base transition cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 overflow-hidden">
              {room.reactions.slice(-5).map((r) => (
                <span
                  key={r.id}
                  className="px-2 py-0.5 rounded-full bg-[#F7F6F2] text-xs animate-enter"
                >
                  {r.emoji}
                </span>
              ))}
            </div>
          </div>

          {/* Reveal Mini Podium + Host Next Button */}
          {room.status === 'reveal' && (
            <div className="p-4 rounded-2xl bg-[#F7F6F2] space-y-3 animate-enter">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono-code font-bold text-[#1F4B38]">
                  📖 {room.currentQuestion.reference}
                </span>
                {myPlayer && (
                  <span className="font-bold text-[#111315]">
                    {myPlayer.lastDelta > 0 ? `+${myPlayer.lastDelta} pts!` : 'Next one!'}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                {sortedPlayers.slice(0, 4).map((p, i) => (
                  <div key={p.memberId} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-bold text-[#6E7178] w-4">#{i + 1}</span>
                      <span className="font-semibold truncate">{p.name}</span>
                      <UnionBadge union={p.union} size="xs" />
                    </div>
                    <span className="font-mono-code font-bold">{p.score}</span>
                  </div>
                ))}
              </div>

              {isHost && (
                <button
                  type="button"
                  onClick={handleAdvance}
                  disabled={busy}
                  className="w-full py-2.5 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer"
                >
                  {room.currentIndex + 1 < room.totalQuestions
                    ? 'Next Question →'
                    : 'Show Final Podium 🏆'}
                </button>
              )}
            </div>
          )}

          {room.status === 'question' && isHost && (
            <div className="text-right">
              <button
                type="button"
                onClick={handleAdvance}
                className="text-xs font-semibold text-[#6E7178] hover:text-[#111315] cursor-pointer"
              >
                Reveal Answer Now →
              </button>
            </div>
          )}
        </div>
      )}

      {/* FINAL PODIUM */}
      {room.status === 'finished' && (
        <div className="min-card p-6 sm:p-8 text-center space-y-6 animate-enter">
          <Trophy className="w-10 h-10 text-[#C68728] mx-auto" />
          <div>
            <div className="micro-label">{room.gateName || 'Mount Carmel'} Champion</div>
            <h2 className="text-2xl font-bold text-[#111315] mt-1">
              {sortedPlayers[0]?.name || 'Great Game!'}
            </h2>
            <p className="text-xs text-[#6E7178] mt-0.5">
              Talents &amp; Elijah’s Fire badge awarded to everyone!
            </p>
          </div>

          {/* Sub-Union Showdown Scores */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {unionScores.map(({ meta, pts }) => (
              <div
                key={meta.id}
                className="p-3 rounded-2xl border text-center space-y-1"
                style={{ backgroundColor: meta.softBg, borderColor: meta.border }}
              >
                <UnionBadge union={meta.id} size="xs" />
                <div className="font-mono-code text-sm font-bold text-[#111315]">{pts}</div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 text-left">
            {sortedPlayers.map((p, idx) => (
              <div
                key={p.memberId}
                className="p-3 rounded-2xl bg-[#F7F6F2] flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold w-6">
                    {idx < 3 ? ['🥇', '🥈', '🥉'][idx] : `#${idx + 1}`}
                  </span>
                  <Avatar name={p.name} color={p.avatarColor} size="xs" />
                  <span className="font-semibold">{p.name}</span>
                  <UnionBadge union={p.union} size="xs" />
                </div>
                <span className="font-mono-code font-bold">{p.score} pts</span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setRoom(null)}
            className="px-6 py-3 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer"
          >
            Back to Open Rooms
          </button>
        </div>
      )}

      {/* PROJECTOR / BIG SCREEN QR INVITE MODAL */}
      <Modal
        isOpen={projectorOpen}
        onClose={() => setProjectorOpen(false)}
        title={room.title}
        subtitle="Scan with any phone camera to jump straight into this room"
        size="md"
      >
        <div className="space-y-4">
          <QRCodeCard
            code={room.code}
            gateName={room.gateName || 'Mount Carmel Arena'}
            title={room.title}
            visibility={room.visibility || 'open'}
            variant="projector"
            onToast={onToast}
          />
          <div className="pt-3 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#6E7178] inline-flex items-center gap-1.5">
              <Tv className="w-3.5 h-3.5 text-[#1F4B38]" /> Project live rankings on big screen
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleCopyWatchLink(room.code)}
                className="px-3 py-1.5 rounded-full bg-[#F7F6F2] hover:bg-[#EFECE6] text-[#111315] text-[11px] font-semibold cursor-pointer"
              >
                Copy Dashboard Link
              </button>
              <a
                href={buildRoomWatchUrl(room.code)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-full bg-[#111315] hover:bg-[#27272A] text-white text-[11px] font-semibold inline-flex items-center gap-1"
              >
                Open Screen <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};
