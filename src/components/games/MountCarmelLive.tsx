import React, { useState, useEffect, useCallback } from 'react';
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
  Sparkles,
} from 'lucide-react';
import type { AppState, LiveRoom, Member } from '../../types';
import { api } from '../../api';
import { SOLOMON_DECKS, SOLOMON_QUESTIONS } from '../../data/bibleContent';
import { SUB_UNION_LIST } from '../../data/unions';
import { gameSound } from '../../utils/sound';
import { Avatar } from '../Avatar';
import { UnionBadge } from '../UnionBadge';

interface MountCarmelLiveProps {
  state: AppState;
  currentMember: Member;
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

export const MountCarmelLive: React.FC<MountCarmelLiveProps> = ({
  state,
  currentMember,
  onStateUpdate,
  onToast,
}) => {
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [deckId, setDeckId] = useState<string>('all');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(20);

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

  // Smooth local countdown synced to server `questionEndsAt`
  useEffect(() => {
    if (!room || room.status !== 'question' || !room.questionEndsAt) return;
    const update = () => {
      const diff = Math.max(
        0,
        Math.ceil((new Date(room.questionEndsAt!).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
      if (diff <= 5 && diff > 0) gameSound.tick();
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [room?.status, room?.questionEndsAt, room?.currentIndex]);

  async function handleHostRoom() {
    setBusy(true);
    try {
      const pool =
        deckId === 'all'
          ? SOLOMON_QUESTIONS
          : SOLOMON_QUESTIONS.filter((q) => q.deck === deckId);
      const picked = shuffle(pool)
        .slice(0, Math.min(questionCount, pool.length))
        .map((q) => ({
          id: q.id,
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          reference: q.reference,
        }));
      const deckLabel = SOLOMON_DECKS.find((d) => d.id === deckId)?.label || 'All Scriptures';
      const res = await api.createLiveRoom({
        hostId: currentMember.id,
        title: `${deckLabel} Showdown`,
        questions: picked,
      });
      setRoom(res.room);
      onStateUpdate(res.state);
      gameSound.pinDrop();
      onToast(`Room ${res.room.code} is live! Share the 4-letter code.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create room.');
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinRoom(codeToJoin?: string) {
    const clean = (codeToJoin || joinCode).trim().toUpperCase();
    if (!clean) return;
    setBusy(true);
    try {
      const res = await api.joinLiveRoom(clean, currentMember.id);
      setRoom(res.room);
      onStateUpdate(res.state);
      gameSound.pinDrop();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Room not found.');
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

  // ---------- ENTRY SCREEN (HOST OR JOIN) ----------
  if (!room) {
    return (
      <div className="max-w-xl mx-auto space-y-5 animate-enter">
        {/* Join by Code */}
        <div className="min-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="micro-label">Join Live Room</span>
            <Radio className="w-4 h-4 text-[#B9382C]" />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleJoinRoom();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              maxLength={4}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="CODE (e.g. ZION)"
              className="flex-1 px-4 py-3 bg-[#F7F6F2] rounded-2xl text-center font-mono-code font-bold tracking-widest uppercase focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || joinCode.trim().length < 3}
              className="px-6 py-3 rounded-2xl bg-[#111315] hover:bg-[#27272A] text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              Join
            </button>
          </form>

          {state.liveRooms && state.liveRooms.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-black/[0.05]">
              <div className="micro-label">Active Now on Campus</div>
              {state.liveRooms.map((r) => (
                <button
                  key={r.code}
                  onClick={() => handleJoinRoom(r.code)}
                  className="w-full p-3.5 rounded-2xl bg-[#F7F6F2] hover:bg-[#EFECE6] flex items-center justify-between gap-2 transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="px-2.5 py-1 rounded-lg bg-[#111315] text-white font-mono-code text-xs font-bold">
                      {r.code}
                    </span>
                    <div className="text-left min-w-0">
                      <div className="text-xs font-bold text-[#111315] truncate">{r.title}</div>
                      <div className="text-[11px] text-[#6E7178]">
                        Host: {r.hostName} · {r.players.length} in room
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#6E7178] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Host a New Room */}
        <div className="min-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="micro-label">Host a Showdown</span>
            <Sparkles className="w-4 h-4 text-[#C68728]" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={deckId}
              onChange={(e) => setDeckId(e.target.value)}
              className="px-3.5 py-2.5 bg-[#F7F6F2] rounded-xl text-xs font-semibold"
            >
              {SOLOMON_DECKS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.emoji} {d.label}
                </option>
              ))}
            </select>
            <select
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="px-3.5 py-2.5 bg-[#F7F6F2] rounded-xl text-xs font-semibold"
            >
              <option value={5}>5 Questions</option>
              <option value={8}>8 Questions</option>
            </select>
          </div>

          <button
            onClick={handleHostRoom}
            disabled={busy}
            className="w-full py-3 rounded-full bg-[#1F4B38] hover:bg-[#173A2B] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Radio className="w-4 h-4" /> Create Live Room
          </button>
        </div>
      </div>
    );
  }

  // ---------- INSIDE LIVE ROOM ----------
  const isHost = room.hostId === currentMember.id;
  const myPlayer = room.players.find((p) => p.memberId === currentMember.id);
  const answeredCount = room.players.filter((p) => p.answeredIndex !== null).length;
  const sortedPlayers = [...room.players].sort((a, b) => b.score - a.score);

  const unionScores = SUB_UNION_LIST.map((u) => {
    const pts = room.players
      .filter((p) => p.union === u.id)
      .reduce((sum, p) => sum + p.score, 0);
    return { meta: u, pts };
  }).sort((a, b) => b.pts - a.pts);

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-enter">
      {/* Room Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              navigator.clipboard?.writeText(room.code).catch(() => {});
              onToast(`Copied room code ${room.code}!`);
            }}
            className="px-3.5 py-1.5 rounded-full bg-[#111315] text-white font-mono-code text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>{room.code}</span>
            <Copy className="w-3 h-3 opacity-70" />
          </button>
          <span className="text-xs text-[#6E7178] inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5" /> {room.players.length}
          </span>
        </div>

        <button
          onClick={() => setRoom(null)}
          className="text-xs font-semibold text-[#6E7178] hover:text-[#111315] cursor-pointer"
        >
          Leave Room
        </button>
      </div>

      {/* LOBBY PHASE */}
      {room.status === 'lobby' && (
        <div className="min-card p-6 sm:p-8 text-center space-y-6">
          <div className="space-y-1">
            <div className="micro-label">Share This Code With Your Church</div>
            <div className="text-5xl font-extrabold font-mono-code tracking-[0.2em] text-[#111315] py-2">
              {room.code}
            </div>
            <p className="text-xs text-[#6E7178]">{room.title}</p>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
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

          {isHost ? (
            <button
              onClick={handleStart}
              disabled={busy}
              className="px-8 py-3.5 rounded-full bg-[#1F4B38] hover:bg-[#173A2B] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <Play className="w-4 h-4" /> Start Showdown ({room.players.length} ready)
            </button>
          ) : (
            <div className="text-xs font-medium text-[#6E7178] animate-pulse">
              Waiting for {room.hostName} to start…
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
              <span>
                Q{room.currentIndex + 1}/{room.totalQuestions}
              </span>
              <span className="text-[#6E7178]">
                {answeredCount}/{room.players.length} answered
              </span>
              <span className={secondsLeft <= 5 && room.status === 'question' ? 'text-[#B9382C]' : ''}>
                {room.status === 'question' ? `${secondsLeft}s` : 'REVEAL'}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#EFECE6] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1F4B38] transition-all duration-500"
                style={{
                  width: room.status === 'question' ? `${(secondsLeft / 20) * 100}%` : '0%',
                }}
              />
            </div>
          </div>

          <h2 className="text-xl sm:text-2xl font-bold text-[#111315] leading-snug">
            {room.currentQuestion.question}
          </h2>

          {/* 4 Tactile Color Pads */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {room.currentQuestion.options.map((opt, idx) => {
              const pad = PAD_STYLES[idx];
              const myChoice = myPlayer?.answeredIndex;
              const isChosen = myChoice === idx;
              const isCorrect =
                room.status === 'reveal' && room.currentQuestion?.correctIndex === idx;
              const isWrongChosen =
                room.status === 'reveal' && isChosen && !isCorrect;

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
                  disabled={room.status !== 'question' || myChoice !== null}
                  onClick={() => handleAnswer(idx)}
                  className={`p-4 rounded-2xl border text-left text-sm font-semibold flex items-center justify-between gap-3 transition cursor-pointer ${cls}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-7 h-7 rounded-xl text-white text-xs font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: isChosen && room.status === 'question' ? '#C68728' : pad.dot }}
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
            <div className="micro-label">Mount Carmel Champion</div>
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
            onClick={() => setRoom(null)}
            className="px-6 py-3 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer"
          >
            Back to Mount Carmel Lobby
          </button>
        </div>
      )}
    </div>
  );
};
