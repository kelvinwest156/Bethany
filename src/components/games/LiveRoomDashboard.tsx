import React, { useState, useEffect, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Tv,
  Copy,
  Check,
  Maximize2,
  Minimize2,
  Users,
  Trophy,
  Flame,
  Lock,
  Eye,
  CheckCircle2,
  ArrowRight,
  Zap,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import type { LiveRoom, LiveRoomMode, Member } from '../../types';
import { api } from '../../api';
import { SUB_UNION_LIST } from '../../data/unions';
import { gameSound } from '../../utils/sound';
import { Avatar } from '../Avatar';
import { UnionBadge } from '../UnionBadge';
import { QRCodeCard, buildRoomWatchUrl, formatRoomPin } from '../QRCodeCard';

interface LiveRoomDashboardProps {
  code: string;
  initialRoom?: LiveRoom | null;
  currentMember: Member;
  onExit: () => void;
  onJoinAsPlayer?: (code: string) => void;
  onToast: (msg: string) => void;
}

const PAD_COLORS = [
  { label: 'A', bg: 'bg-[#EFF6FF] border-[#BFDBFE]', dot: '#1D4ED8', bar: '#3B82F6' },
  { label: 'B', bg: 'bg-[#FEF9C3] border-[#FDE047]', dot: '#B45309', bar: '#EAB308' },
  { label: 'C', bg: 'bg-[#FDF2F5] border-[#F5C2D1]', dot: '#721C34', bar: '#9D174D' },
  { label: 'D', bg: 'bg-[#F0FDFA] border-[#99F6E4]', dot: '#0F766E', bar: '#14B8A6' },
];

const MODE_LABELS: Record<LiveRoomMode, { label: string; emoji: string }> = {
  trivia: { label: '20s Classic Trivia', emoji: '⚡' },
  blitz: { label: '12s Elijah’s Blitz', emoji: '🔥' },
  mystery: { label: 'Mystery Race', emoji: '🔍' },
};

export const LiveRoomDashboard: React.FC<LiveRoomDashboardProps> = ({
  code,
  initialRoom = null,
  currentMember,
  onExit,
  onJoinAsPlayer,
  onToast,
}) => {
  const [room, setRoom] = useState<LiveRoom | null>(initialRoom);
  const [loading, setLoading] = useState(!initialRoom);
  const [error, setError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(20);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const pollRoom = useCallback(async () => {
    try {
      const res = await api.getLiveRoom(code);
      setError('');
      setRoom((prev) => {
        if (prev && prev.status !== 'finished' && res.room.status === 'finished') {
          gameSound.victory();
          confetti({ particleCount: 120, spread: 95, origin: { y: 0.55 } });
        }
        return res.room;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Live room not found.');
    } finally {
      setLoading(false);
    }
  }, [code]);

  // Initial fetch + live 1.5s polling
  useEffect(() => {
    pollRoom();
    const id = window.setInterval(pollRoom, 1500);
    return () => window.clearInterval(id);
  }, [pollRoom]);

  // Countdown timer synced with server
  useEffect(() => {
    if (!room || room.status !== 'question' || !room.questionEndsAt) return;
    const tick = () => {
      const diff = Math.max(
        0,
        Math.ceil((new Date(room.questionEndsAt!).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };
    tick();
    const id = window.setInterval(tick, 400);
    return () => window.clearInterval(id);
  }, [room?.status, room?.questionEndsAt, room?.currentIndex]);

  // Fullscreen state listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      onToast('Press F11 on your keyboard for full projector mode.');
    }
  }

  async function handleCopyDashboardLink() {
    const url = buildRoomWatchUrl(code);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      onToast('Live Dashboard link copied! Open it on your projector or share in chat.');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onToast(url);
    }
  }

  async function handleSpectatorCheer(emoji: string) {
    if (!room) return;
    gameSound.tap();
    try {
      const res = await api.reactLiveRoom(room.code, currentMember.id, emoji);
      setRoom(res.room);
    } catch {
      // silent
    }
  }

  if (loading && !room) {
    return (
      <div className="min-card p-10 text-center space-y-3 max-w-xl mx-auto">
        <Tv className="w-8 h-8 text-[#1F4B38] mx-auto animate-pulse" />
        <div className="text-sm font-bold text-[#111315]">Connecting to Live Dashboard…</div>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="min-card p-8 text-center space-y-4 max-w-md mx-auto">
        <Tv className="w-8 h-8 text-[#6E7178] mx-auto" />
        <div>
          <h2 className="text-base font-bold text-[#111315]">Live Room Unavailable</h2>
          <p className="text-xs text-[#6E7178] mt-1">{error || 'This game room could not be found.'}</p>
        </div>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={pollRoom}
            className="px-4 py-2 rounded-full bg-[#F7F6F2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer"
          >
            Back to Games
          </button>
        </div>
      </div>
    );
  }

  const sortedPlayers = [...room.players].sort(
    (a, b) => b.score - a.score || b.streak - a.streak
  );
  const topScore = Math.max(1, sortedPlayers[0]?.score || 1);
  const answeredCount = room.players.filter((p) => p.answeredIndex !== null).length;
  const totalSeconds = room.secondsPerQuestion || (room.mode === 'blitz' ? 12 : 20);
  const elapsedSeconds = Math.max(0, totalSeconds - secondsLeft);
  const modeInfo = MODE_LABELS[room.mode || 'trivia'] || MODE_LABELS.trivia;

  const isRestrictedFromJoining = Boolean(
    room.restrictedUnion && currentMember.union !== room.restrictedUnion
  );
  const alreadyPlaying = room.players.some((p) => p.memberId === currentMember.id);
  const canJoinFromDashboard =
    Boolean(onJoinAsPlayer) &&
    !alreadyPlaying &&
    !isRestrictedFromJoining &&
    !room.locked &&
    room.status !== 'finished' &&
    room.visibility === 'open';

  const canDisplayJoinQR =
    room.visibility === 'open' ||
    !isRestrictedFromJoining ||
    room.hostId === currentMember.id;

  const unionStandings = SUB_UNION_LIST.map((u) => {
    const membersInRoom = room.players.filter((p) => p.union === u.id);
    const pts = membersInRoom.reduce((sum, p) => sum + p.score, 0);
    return { meta: u, pts, count: membersInRoom.length };
  }).sort((a, b) => b.pts - a.pts);
  const topUnionPts = Math.max(1, unionStandings[0]?.pts || 1);

  return (
    <div className="space-y-5 animate-enter">
      {/* Broadcast / Projector Top Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onExit}
            className="px-3.5 py-2 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.06] text-xs font-semibold text-[#111315] inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Exit
          </button>

          {/* Live Status Chip */}
          <span
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 ${
              room.status === 'question'
                ? 'bg-[#FEF2F2] text-[#B9382C]'
                : room.status === 'reveal'
                ? 'bg-[#E8F1EC] text-[#1F4B38]'
                : room.status === 'finished'
                ? 'bg-[#FEF3C7] text-[#92400E]'
                : 'bg-white border border-black/[0.06] text-[#111315]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                room.status === 'question'
                  ? 'bg-[#B9382C] animate-pulse'
                  : room.status === 'reveal'
                  ? 'bg-[#1F4B38] animate-pulse'
                  : room.status === 'finished'
                  ? 'bg-[#D97706]'
                  : 'bg-[#1F4B38] animate-pulse'
              }`}
            />
            {room.status === 'lobby' && 'LIVE DASHBOARD · LOBBY'}
            {room.status === 'question' &&
              `LIVE · ROUND ${room.currentIndex + 1}/${room.totalQuestions}`}
            {room.status === 'reveal' &&
              `LIVE SCOREBOARD · R${room.currentIndex + 1}/${room.totalQuestions}`}
            {room.status === 'finished' && 'FINAL PODIUM'}
          </span>

          {/* Sub-Union Restriction Info */}
          {room.restrictedUnion && (
            <span className="px-3 py-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[11px] font-semibold inline-flex items-center gap-1">
              <Lock className="w-3 h-3" /> {room.restrictedUnion} Players Only · All Unions Watching
            </span>
          )}
        </div>

        {/* Right Projector Controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={handleCopyDashboardLink}
            className="px-3.5 py-2 rounded-full bg-[#111315] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedLink ? 'Dashboard Link Copied' : 'Copy Dashboard Link'}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Projector Fullscreen'}
            className="w-9 h-9 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.06] text-[#111315] flex items-center justify-center cursor-pointer transition"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {canJoinFromDashboard && onJoinAsPlayer && (
            <button
              type="button"
              onClick={() => onJoinAsPlayer(room.code)}
              className="px-3.5 py-2 rounded-full bg-[#1F4B38] hover:bg-[#173A2B] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition"
            >
              Join Game <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          {isRestrictedFromJoining && (
            <span className="px-3 py-2 rounded-full bg-white border border-black/[0.06] text-[#6E7178] text-xs font-semibold inline-flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[#1F4B38]" /> Spectator
            </span>
          )}
        </div>
      </div>

      {/* Main 2-Column Broadcast Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT STAGE: Question / Lobby QR / Final Podium */}
        <div className="lg:col-span-7 space-y-4">
          <div className="min-card p-6 sm:p-8 space-y-6">
            {/* Arena Title Header */}
            <div className="flex items-start justify-between gap-3 flex-wrap border-b border-black/[0.05] pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap text-xs text-[#6E7178]">
                  <span className="font-semibold text-[#111315]">🏛️ {room.gateName}</span>
                  <span>·</span>
                  <span>
                    {modeInfo.emoji} {modeInfo.label}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111315] tracking-tight">
                  {room.title}
                </h1>
                <p className="text-xs text-[#6E7178]">Hosted by {room.hostName}</p>
              </div>
              {room.hostUnion && room.hostUnion !== 'ALL' && (
                <UnionBadge union={room.hostUnion} size="sm" />
              )}
            </div>

            {/* STAGE 1: LOBBY */}
            {room.status === 'lobby' && (
              <div className="space-y-5">
                {canDisplayJoinQR ? (
                  <QRCodeCard
                    code={room.code}
                    gateName={room.gateName}
                    title={room.title}
                    visibility={room.visibility}
                    variant="compact"
                    onToast={onToast}
                  />
                ) : (
                  <div className="p-6 rounded-[24px] bg-[#F7F6F2] text-center space-y-2">
                    <Lock className="w-7 h-7 text-[#B45309] mx-auto" />
                    <div className="text-sm font-bold text-[#111315]">
                      Private {room.restrictedUnion} Lobby
                    </div>
                    <p className="text-xs text-[#6E7178] max-w-sm mx-auto">
                      Only {room.restrictedUnion} members can join as players. Stay right here — live
                      rankings and questions will appear automatically as soon as the host starts!
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="micro-label">Checked In ({room.players.length})</div>
                  <div className="flex flex-wrap gap-2">
                    {room.players.map((p) => (
                      <div
                        key={p.memberId}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F7F6F2] text-xs font-semibold"
                      >
                        <Avatar name={p.name} color={p.avatarColor} size="xs" />
                        <span>{p.name}</span>
                        <UnionBadge union={p.union} size="xs" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* STAGE 2: LIVE QUESTION OR REVEAL */}
            {(room.status === 'question' || room.status === 'reveal') && room.currentQuestion && (
              <div className="space-y-5">
                {/* Big Timer & Answered Bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono-code font-bold text-[#6E7178]">
                      {room.mode === 'blitz' ? (
                        <Flame className="w-4 h-4 text-[#B9382C]" />
                      ) : room.mode === 'mystery' ? (
                        <Sparkles className="w-4 h-4 text-[#C68728]" />
                      ) : (
                        <Zap className="w-4 h-4 text-[#1D4ED8]" />
                      )}
                      ROUND {room.currentIndex + 1} OF {room.totalQuestions}
                    </span>

                    <span className="text-xs font-semibold text-[#6E7178] inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" /> {answeredCount}/{room.players.length}{' '}
                      answered
                    </span>

                    <span
                      className={`font-mono-code text-xl font-extrabold ${
                        room.status === 'question' && secondsLeft <= 4
                          ? 'text-[#B9382C]'
                          : 'text-[#111315]'
                      }`}
                    >
                      {room.status === 'question' ? `${secondsLeft}s` : 'REVEAL'}
                    </span>
                  </div>

                  <div className="h-2 rounded-full bg-[#EFECE6] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        room.status === 'question' && secondsLeft <= 4
                          ? 'bg-[#B9382C]'
                          : 'bg-[#1F4B38]'
                      }`}
                      style={{
                        width:
                          room.status === 'question'
                            ? `${Math.min(100, (secondsLeft / totalSeconds) * 100)}%`
                            : '100%',
                      }}
                    />
                  </div>
                </div>

                {/* Big Projected Question */}
                <h2 className="text-xl sm:text-2xl font-bold text-[#111315] leading-snug">
                  {room.currentQuestion.question}
                </h2>

                {/* Mystery Progressive Clues */}
                {room.mode === 'mystery' &&
                  room.currentQuestion.clues &&
                  room.currentQuestion.clues.length > 0 && (
                    <div className="space-y-2">
                      {room.currentQuestion.clues.map((clue, cIdx) => {
                        const unlockAt = cIdx * 5;
                        const unlocked = room.status === 'reveal' || elapsedSeconds >= unlockAt;
                        return unlocked ? (
                          <div
                            key={cIdx}
                            className="p-3.5 rounded-2xl bg-[#FEF3C7]/65 border border-[#F59E0B]/25 text-xs sm:text-sm text-[#111315] flex items-start gap-2.5 animate-enter"
                          >
                            <span className="px-2 py-0.5 rounded-full bg-[#111315] text-white font-mono-code text-[10px] font-bold shrink-0">
                              CLUE {cIdx + 1}
                            </span>
                            <span>{clue}</span>
                          </div>
                        ) : (
                          <div
                            key={cIdx}
                            className="px-3.5 py-2 rounded-2xl border border-dashed border-black/[0.1] bg-[#F7F6F2] text-xs text-[#8A8E96]"
                          >
                            Clue {cIdx + 1} unlocking soon…
                          </div>
                        );
                      })}
                    </div>
                  )}

                {/* 4 Option Display Cards (with live vote distribution on reveal!) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {room.currentQuestion.options.map((opt, idx) => {
                    const pad = PAD_COLORS[idx];
                    const isReveal = room.status === 'reveal';
                    const isCorrect = isReveal && room.currentQuestion?.correctIndex === idx;
                    const pickCount = isReveal
                      ? room.players.filter((p) => p.answeredIndex === idx).length
                      : 0;
                    const pickPct =
                      isReveal && room.players.length > 0
                        ? Math.round((pickCount / room.players.length) * 100)
                        : 0;

                    return (
                      <div
                        key={idx}
                        className={`p-4 rounded-2xl border space-y-2.5 transition ${
                          isReveal
                            ? isCorrect
                              ? 'bg-[#E8F1EC] border-[#1F4B38] ring-2 ring-[#1F4B38]/20'
                              : 'bg-[#F7F6F2] border-transparent opacity-70'
                            : pad.bg
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-7 h-7 rounded-xl text-white text-xs font-bold flex items-center justify-center shrink-0"
                              style={{ backgroundColor: isCorrect ? '#1F4B38' : pad.dot }}
                            >
                              {pad.label}
                            </span>
                            <span className="text-sm font-semibold text-[#111315] leading-snug">
                              {opt}
                            </span>
                          </div>
                          {isCorrect && (
                            <CheckCircle2 className="w-5 h-5 text-[#1F4B38] shrink-0" />
                          )}
                        </div>

                        {isReveal && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-mono-code text-[#6E7178]">
                              <span>
                                {pickCount} {pickCount === 1 ? 'player' : 'players'}
                              </span>
                              <span>{pickPct}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-black/[0.06] overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: `${pickPct}%`,
                                  backgroundColor: isCorrect ? '#1F4B38' : pad.bar,
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {room.status === 'reveal' && (
                  <div className="px-4 py-2.5 rounded-2xl bg-[#F7F6F2] text-xs font-mono-code font-bold text-[#1F4B38] inline-flex items-center gap-1.5">
                    📖 Scripture Reference: {room.currentQuestion.reference}
                  </div>
                )}
              </div>
            )}

            {/* STAGE 3: FINAL CHAMPION PODIUM */}
            {room.status === 'finished' && (
              <div className="text-center space-y-6 py-2">
                <Trophy className="w-12 h-12 text-[#C68728] mx-auto" />
                <div>
                  <div className="micro-label">Arena Champion</div>
                  <h2 className="text-3xl font-extrabold text-[#111315] mt-1">
                    {sortedPlayers[0]?.name || 'Well Played!'}
                  </h2>
                </div>

                {/* Top 3 Podium Pedestals */}
                <div className="grid grid-cols-3 gap-3 items-end max-w-md mx-auto pt-4">
                  {[1, 0, 2].map((rankIdx) => {
                    const p = sortedPlayers[rankIdx];
                    if (!p) return <div key={rankIdx} />;
                    const heightCls =
                      rankIdx === 0 ? 'py-7 bg-[#FEF3C7]/80' : rankIdx === 1 ? 'py-5 bg-[#F7F6F2]' : 'py-4 bg-[#F7F6F2]';
                    const medal = ['🥇', '🥈', '🥉'][rankIdx];
                    return (
                      <div
                        key={p.memberId}
                        className={`rounded-2xl px-2.5 border border-black/[0.06] flex flex-col items-center gap-1.5 ${heightCls}`}
                      >
                        <span className="text-2xl leading-none">{medal}</span>
                        <Avatar name={p.name} color={p.avatarColor} size="sm" />
                        <div className="text-xs font-bold text-[#111315] line-clamp-1">
                          {p.name.replace(/^(Bro\.|Sis\.)\s+/i, '')}
                        </div>
                        <UnionBadge union={p.union} size="xs" />
                        <div className="font-mono-code text-xs font-extrabold text-[#1F4B38]">
                          {p.score} pts
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Live Audience Cheers (All Sub-Unions Can Cheer!) */}
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-black/[0.05] flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="micro-label mr-1">Cheer Live</span>
                {['🔥', '🙌', '👏', '⚡', '🙏'].map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => handleSpectatorCheer(em)}
                    className="w-9 h-9 rounded-full bg-[#F7F6F2] hover:bg-[#EFECE6] active:scale-90 text-base transition cursor-pointer"
                  >
                    {em}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {room.reactions.slice(-5).map((r) => (
                  <span
                    key={r.id}
                    className="px-2.5 py-1 rounded-full bg-[#F7F6F2] text-xs font-medium inline-flex items-center gap-1 animate-enter"
                  >
                    <span>{r.emoji}</span>
                    <span className="text-[10px] text-[#6E7178]">{r.memberName}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT SIDEBAR: LIVE RANKINGS + SUB-UNION SCOREBOARD */}
        <div className="lg:col-span-5 space-y-4">
          {/* Live Player Rankings */}
          <div className="min-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#C68728]" />
                <span className="micro-label">Live Rankings</span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1F4B38]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#1F4B38] animate-pulse" />
                Auto-updating
              </span>
            </div>

            {sortedPlayers.length === 0 ? (
              <p className="text-xs text-[#6E7178] py-4 text-center">
                Waiting for players to join…
              </p>
            ) : (
              <div className="space-y-2.5">
                {sortedPlayers.map((p, idx) => {
                  const pct = Math.max(8, Math.round((p.score / topScore) * 100));
                  const rankBadge = idx < 3 ? ['🥇', '🥈', '🥉'][idx] : `#${idx + 1}`;
                  return (
                    <div
                      key={p.memberId}
                      className={`p-3 rounded-2xl space-y-2 transition ${
                        idx === 0 && p.score > 0
                          ? 'bg-[#FEF3C7]/45 border border-[#F59E0B]/25'
                          : 'bg-[#F7F6F2]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono-code text-xs font-extrabold w-6 text-center shrink-0">
                            {rankBadge}
                          </span>
                          <Avatar name={p.name} color={p.avatarColor} size="xs" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#111315] truncate flex items-center gap-1.5">
                              <span className="truncate">{p.name}</span>
                              {p.streak >= 2 && (
                                <span className="inline-flex items-center text-[10px] font-bold text-[#B45309] shrink-0">
                                  🔥{p.streak}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5">
                              <UnionBadge union={p.union} size="xs" />
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-mono-code text-sm font-extrabold text-[#111315]">
                            {p.score}
                          </div>
                          {p.lastDelta > 0 && (
                            <div className="font-mono-code text-[10px] font-bold text-[#1F4B38]">
                              +{p.lastDelta}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="h-1 rounded-full bg-black/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#111315] transition-all duration-500"
                          style={{ width: p.score > 0 ? `${pct}%` : '0%' }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live Sub-Union Standings */}
          <div className="min-card p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="micro-label">Live Sub-Union Points</span>
              <span className="font-mono-code text-[11px] text-[#6E7178]">
                PIN {room.visibility === 'open' || !isRestrictedFromJoining ? formatRoomPin(room.code) : 'PRIVATE'}
              </span>
            </div>

            <div className="space-y-2.5">
              {unionStandings.map(({ meta, pts, count }) => {
                const pct = pts > 0 ? Math.max(12, Math.round((pts / topUnionPts) * 100)) : 0;
                return (
                  <div key={meta.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <UnionBadge union={meta.id} size="xs" />
                        <span className="text-[11px] text-[#6E7178]">
                          {count} {count === 1 ? 'player' : 'players'}
                        </span>
                      </div>
                      <span className="font-mono-code font-bold text-[#111315]">{pts} pts</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#EFECE6] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, background: meta.barFill }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
