import React, { useState, useEffect, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  Trophy,
  Compass,
  Clock,
  Wand2,
  Sun,
  Lightbulb,
  RotateCcw,
  Send,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Volume2,
  VolumeX,
  Flame,
  Share2,
  Tv,
  Lock,
} from 'lucide-react';
import type { AppState, Member } from '../types';
import { api } from '../api';
import {
  BIBLICAL_RANKS,
  CHARACTER_BADGES,
  EMMAUS_PLACES,
  EMMAUS_PROMPTS,
  JERICHO_WORDS,
  SOLOMON_DECKS,
  SOLOMON_QUESTIONS,
  WHO_AM_I_MYSTERIES,
  getDailyJerichoInfo,
  type EmmausPrompt,
  type TriviaQuestion,
} from '../data/bibleContent';
import { SUB_UNION_LIST } from '../data/unions';
import { gameSound, isSoundMuted, setSoundMuted } from '../utils/sound';
import { Avatar } from './Avatar';
import { UnionBadge } from './UnionBadge';
import { Modal } from './Modal';
import { MountCarmelLive } from './games/MountCarmelLive';
import { UpperRoomHeadsUp } from './games/UpperRoomHeadsUp';
import { DavidVsGoliathDuels } from './games/DavidVsGoliathDuels';
import { PaulsJourneyMap } from './games/PaulsJourneyMap';

interface CourtsOfGalileeViewProps {
  state: AppState;
  currentMember: Member;
  pendingJoinPin?: string | null;
  onClearJoinPin?: () => void;
  pendingWatchPin?: string | null;
  onClearWatchPin?: () => void;
  onStateUpdate: (state: AppState) => void;
  onToast: (msg: string) => void;
}

type GameId =
  | 'carmel'
  | 'duels'
  | 'headsup'
  | 'map'
  | 'jericho'
  | 'solomon'
  | 'whoami'
  | 'emmaus';

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const CLUE_TIER_NAMES = [
  { pts: 50, label: 'Prophet’s Vision' },
  { pts: 40, label: 'Watchman’s Eye' },
  { pts: 30, label: 'Scribe’s Recall' },
  { pts: 20, label: 'Shepherd’s Ear' },
  { pts: 10, label: 'Gleaner’s Harvest' },
];

export const CourtsOfGalileeView: React.FC<CourtsOfGalileeViewProps> = ({
  state,
  currentMember,
  pendingJoinPin,
  onClearJoinPin,
  pendingWatchPin,
  onClearWatchPin,
  onStateUpdate,
  onToast,
}) => {
  const [activeGame, setActiveGame] = useState<GameId | null>(() =>
    pendingJoinPin || pendingWatchPin ? 'carmel' : null
  );
  const [localWatchPin, setLocalWatchPin] = useState<string | null>(null);
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [leaderboardTab, setLeaderboardTab] = useState<'cup' | 'heroes' | 'badges'>('cup');

  useEffect(() => {
    if (pendingJoinPin || pendingWatchPin) {
      setActiveGame('carmel');
    }
  }, [pendingJoinPin, pendingWatchPin]);

  // Daily Shared Jericho Word info
  const dailyInfo = getDailyJerichoInfo();
  const todayEntries = (state.dailyCompletions || {})[dailyInfo.dateKey] || [];
  const myDailyDone = todayEntries.find((e) => e.memberId === currentMember.id) || null;

  // ---------- GAME: SCROLLS OF SOLOMON ----------
  const [selectedDeck, setSelectedDeck] = useState<string>('all');
  const [solQuestions, setSolQuestions] = useState<TriviaQuestion[]>([]);
  const [solIdx, setSolIdx] = useState(0);
  const [solSelectedOpt, setSolSelectedOpt] = useState<number | null>(null);
  const [solScore, setSolScore] = useState(0);
  const [solTalents, setSolTalents] = useState(0);
  const [solStreak, setSolStreak] = useState(0);
  const [solTimer, setSolTimer] = useState(25);
  const [solFrozen, setSolFrozen] = useState(false);
  const [solHiddenOpts, setSolHiddenOpts] = useState<number[]>([]);
  const [solShowHint, setSolShowHint] = useState(false);
  const [lifelines, setLifelines] = useState({ rod: true, sun: true, insight: true });
  const [solPhase, setSolPhase] = useState<'lobby' | 'playing' | 'done'>('lobby');

  // ---------- GAME: WALLS OF JERICHO (DAILY WORDLE + PRACTICE) ----------
  const [jerMode, setJerMode] = useState<'daily' | 'practice'>('daily');
  const [jerWordIdx, setJerWordIdx] = useState(() =>
    Math.floor(Math.random() * JERICHO_WORDS.length)
  );
  const [jerGuessed, setJerGuessed] = useState<string[]>([]);
  const [jerRahabUsed, setJerRahabUsed] = useState(false);
  const [jerSavedResult, setJerSavedResult] = useState(false);
  const [jerLastCrackTick, setJerLastCrackTick] = useState(0);

  // ---------- GAME: WHO AM I? ----------
  const [whoIdx, setWhoIdx] = useState(() => Math.floor(Math.random() * WHO_AM_I_MYSTERIES.length));
  const [whoCluesShown, setWhoCluesShown] = useState(1);
  const [whoResult, setWhoResult] = useState<'playing' | 'won' | 'lost'>('playing');
  const [whoWrongGuesses, setWhoWrongGuesses] = useState<string[]>([]);

  // ---------- GAME: ROAD TO EMMAUS ----------
  const [emmausPrompt, setEmmausPrompt] = useState<EmmausPrompt>(EMMAUS_PROMPTS[0]);
  const [emmausSpinning, setEmmausSpinning] = useState(false);
  const [emmausShareOpen, setEmmausShareOpen] = useState(false);
  const [emmausAnswer, setEmmausAnswer] = useState('');
  const [emmausPosting, setEmmausPosting] = useState(false);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) gameSound.tap();
  };

  const submitScore = useCallback(
    async (game: string, talentsEarned: number, detail: string, unlockedBadge?: string) => {
      try {
        const res = await api.recordGameScore({
          memberId: currentMember.id,
          game,
          talentsEarned,
          detail,
          unlockedBadge,
        });
        onStateUpdate(res.state);
        if (res.newBadge && CHARACTER_BADGES[res.newBadge]) {
          onToast(`🏅 Unlocked ${CHARACTER_BADGES[res.newBadge].title}!`);
        }
      } catch {
        // silent
      }
    },
    [currentMember.id, onStateUpdate, onToast]
  );

  // ---------- SOLOMON ----------
  function startSolomon(deckId: string) {
    const pool =
      deckId === 'all' ? SOLOMON_QUESTIONS : SOLOMON_QUESTIONS.filter((q) => q.deck === deckId);
    setSelectedDeck(deckId);
    setSolQuestions(shuffleArray(pool).slice(0, 5));
    setSolIdx(0);
    setSolSelectedOpt(null);
    setSolScore(0);
    setSolTalents(0);
    setSolStreak(0);
    setSolTimer(25);
    setSolFrozen(false);
    setSolHiddenOpts([]);
    setSolShowHint(false);
    setLifelines({ rod: true, sun: true, insight: true });
    setSolPhase('playing');
    gameSound.pinDrop();
  }

  useEffect(() => {
    if (activeGame !== 'solomon' || solPhase !== 'playing' || solSelectedOpt !== null || solFrozen) {
      return;
    }
    if (solTimer <= 0) {
      setSolSelectedOpt(-1);
      setSolStreak(0);
      gameSound.wrong();
      return;
    }
    if (solTimer <= 5) gameSound.tick();
    const id = window.setTimeout(() => setSolTimer((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [activeGame, solPhase, solSelectedOpt, solFrozen, solTimer]);

  function handleAnswerSolomon(optIdx: number) {
    if (solSelectedOpt !== null) return;
    const q = solQuestions[solIdx];
    setSolSelectedOpt(optIdx);
    if (optIdx === q.correctIndex) {
      gameSound.correct();
      const nextStreak = solStreak + 1;
      const earned = 20 + Math.round(solTimer / 3) + (nextStreak >= 3 ? 10 : 0);
      setSolScore((s) => s + 1);
      setSolStreak(nextStreak);
      setSolTalents((t) => t + earned);
    } else {
      gameSound.wrong();
      setSolStreak(0);
    }
  }

  function handleNextSolomon() {
    if (solIdx + 1 < solQuestions.length) {
      setSolIdx((i) => i + 1);
      setSolSelectedOpt(null);
      setSolTimer(25);
      setSolFrozen(false);
      setSolHiddenOpts([]);
      setSolShowHint(false);
    } else {
      setSolPhase('done');
      const deckLabel = SOLOMON_DECKS.find((d) => d.id === selectedDeck)?.label || 'All Scrolls';
      if (solScore >= 4) {
        gameSound.victory();
        confetti({ particleCount: 85, spread: 75, origin: { y: 0.6 } });
      }
      submitScore(
        'scrolls_of_solomon',
        solTalents,
        `${deckLabel} — ${solScore}/${solQuestions.length}`,
        solScore >= 4 ? 'solomon_crown' : undefined
      );
    }
  }

  // ---------- JERICHO (DAILY + PRACTICE + ANIMATED BRICKS) ----------
  const currentJericho = jerMode === 'daily' ? dailyInfo.wordObj : JERICHO_WORDS[jerWordIdx];
  const jerWrongLetters = jerGuessed.filter((l) => !currentJericho.word.includes(l));
  const jerMarchesUsed = jerWrongLetters.length;
  const jerWon =
    (jerMode === 'daily' && Boolean(myDailyDone?.won)) ||
    currentJericho.word.split('').every((ch) => jerGuessed.includes(ch));
  const jerLost =
    (jerMode === 'daily' && Boolean(myDailyDone && !myDailyDone.won)) ||
    (jerMarchesUsed >= 7 && !jerWon);

  function buildSpoilerFreeGrid(guessed: string[], word: string): string {
    return guessed
      .slice(0, 14)
      .map((l) => (word.includes(l) ? '🟩' : '⬜'))
      .join('');
  }

  const guessJerichoLetter = useCallback(
    (letter: string) => {
      if (jerWon || jerLost || jerGuessed.includes(letter)) return;
      const next = [...jerGuessed, letter];
      setJerGuessed(next);

      const hit = currentJericho.word.includes(letter);
      if (hit) {
        gameSound.tap();
      } else {
        gameSound.shofar();
        setJerLastCrackTick((t) => t + 1);
      }

      const nowWon = currentJericho.word.split('').every((ch) => next.includes(ch));
      const nowWrong = next.filter((l) => !currentJericho.word.includes(l)).length;
      const nowLost = nowWrong >= 7 && !nowWon;

      if ((nowWon || nowLost) && !jerSavedResult) {
        setJerSavedResult(true);
        const pts = nowWon ? Math.max(30, 100 - nowWrong * 10 - (jerRahabUsed ? 15 : 0)) : 10;
        if (nowWon) {
          gameSound.victory();
          confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
        }

        if (jerMode === 'daily') {
          const grid = buildSpoilerFreeGrid(next, currentJericho.word);
          api
            .recordDailyPuzzle({
              memberId: currentMember.id,
              dateKey: dailyInfo.dateKey,
              won: nowWon,
              marchesUsed: nowWrong,
              grid,
              talentsEarned: pts,
            })
            .then((res) => {
              onStateUpdate(res.state);
              if (nowWon) onToast(`🔥 Daily Jericho #${dailyInfo.puzzleNumber} solved! Streak: ${res.streak}`);
            })
            .catch(() => {});
        } else if (nowWon) {
          submitScore('walls_of_jericho', pts, `Solved "${currentJericho.word}"`, 'joshua_trumpet');
        }
      }
    },
    [
      jerWon,
      jerLost,
      jerGuessed,
      currentJericho.word,
      jerSavedResult,
      jerRahabUsed,
      jerMode,
      currentMember.id,
      dailyInfo.dateKey,
      dailyInfo.puzzleNumber,
      onStateUpdate,
      onToast,
      submitScore,
    ]
  );

  useEffect(() => {
    if (activeGame !== 'jericho') return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toUpperCase();
      if (/^[A-Z]$/.test(key)) guessJerichoLetter(key);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeGame, guessJerichoLetter]);

  async function handleShareDailyGrid() {
    const grid =
      myDailyDone?.grid || buildSpoilerFreeGrid(jerGuessed, currentJericho.word) || '🟩🟩🟩';
    const marches = myDailyDone ? myDailyDone.marchesUsed : jerMarchesUsed;
    const streak = currentMember.dailyStreak || 1;
    const content = `🎺 Daily Jericho #${dailyInfo.puzzleNumber} · ${
      jerWon ? `${7 - marches}/7 Marches Left` : 'Walls Held'
    }\n${grid}\n🔥 ${streak}-day streak · ${currentMember.union} (No spoilers!)`;

    try {
      const res = await api.createPost({
        authorId: currentMember.id,
        channel: 'galilee-lounge',
        type: 'update',
        title: `Daily Jericho #${dailyInfo.puzzleNumber}`,
        content,
        verse: 'Joshua 6',
      });
      onStateUpdate(res.state);
      gameSound.correct();
      onToast('Shared your spoiler-free grid to Galilee Lounge!');
    } catch {
      onToast('Could not share right now.');
    }
  }

  // ---------- WHO AM I ----------
  const currentMystery = WHO_AM_I_MYSTERIES[whoIdx];
  const currentTier = CLUE_TIER_NAMES[whoCluesShown - 1] || CLUE_TIER_NAMES[4];

  function handleGuessWho(choice: string) {
    if (whoResult !== 'playing') return;
    if (choice === currentMystery.answer) {
      setWhoResult('won');
      gameSound.victory();
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      submitScore(
        'who_am_i',
        currentTier.pts,
        `Found ${currentMystery.answer} on Clue ${whoCluesShown}`,
        whoCluesShown <= 2 ? 'daniel_wisdom' : undefined
      );
    } else {
      gameSound.wrong();
      const nextWrong = [...whoWrongGuesses, choice];
      setWhoWrongGuesses(nextWrong);
      if (whoCluesShown < 5) setWhoCluesShown((c) => c + 1);
      else if (nextWrong.length >= 3) setWhoResult('lost');
    }
  }

  // ---------- ROAD TO EMMAUS ----------
  function spinEmmaus(filterPlace?: keyof typeof EMMAUS_PLACES) {
    setEmmausSpinning(true);
    gameSound.tap();
    const pool = filterPlace
      ? EMMAUS_PROMPTS.filter((p) => p.place === filterPlace)
      : EMMAUS_PROMPTS;
    let ticks = 0;
    const interval = window.setInterval(() => {
      setEmmausPrompt(pool[Math.floor(Math.random() * pool.length)]);
      ticks++;
      if (ticks >= 7) {
        window.clearInterval(interval);
        setEmmausSpinning(false);
        gameSound.pinDrop();
      }
    }, 75);
  }

  async function shareEmmausToCommunity(e: React.FormEvent) {
    e.preventDefault();
    if (!emmausAnswer.trim()) return;
    setEmmausPosting(true);
    try {
      const res = await api.createPost({
        authorId: currentMember.id,
        channel: 'galilee-lounge',
        type: 'testimony',
        title: `${emmausPrompt.placeName}: ${emmausPrompt.prompt}`,
        content: emmausAnswer.trim(),
        verse: emmausPrompt.verse,
      });
      onStateUpdate(res.state);
      await submitScore('road_to_emmaus', 20, `Shared ${emmausPrompt.placeName} story`);
      setEmmausAnswer('');
      setEmmausShareOpen(false);
      onToast('Shared to Galilee Lounge! (+20 Talents)');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not share.');
    } finally {
      setEmmausPosting(false);
    }
  }

  // Computed metrics for lobby badges
  const openRoomsCount = (state.liveRooms || []).length;
  const incomingDuelsCount = (state.duels || []).filter(
    (d) => d.status === 'pending' && d.opponentId === currentMember.id
  ).length;

  const sortedHeroes = [...state.members].sort((a, b) => b.talents - a.talents);
  const subUnionCup = SUB_UNION_LIST.map((u) => {
    const members = state.members.filter((m) => m.union === u.id);
    const totalTalents = members.reduce((sum, m) => sum + (m.talents || 0), 0);
    const avgTalents = members.length ? Math.round(totalTalents / members.length) : 0;
    return { meta: u, count: members.length, totalTalents, avgTalents };
  }).sort((a, b) => b.totalTalents - a.totalTalents);
  const topUnionTalents = Math.max(1, subUnionCup[0]?.totalTalents || 1);

  const GAME_TITLES: Record<GameId, string> = {
    carmel: 'Mount Carmel Live',
    duels: 'David vs. Goliath',
    headsup: 'Upper Room Party',
    map: 'Paul’s Journey Map',
    jericho: 'Walls of Jericho',
    solomon: 'Scrolls of Solomon',
    whoami: 'Who Am I?',
    emmaus: 'Road to Emmaus',
  };

  return (
    <div className="space-y-8 animate-enter">
      {/* Minimal Header */}
      <div className="flex items-end justify-between gap-3">
        <div>
          {activeGame ? (
            <button
              onClick={() => setActiveGame(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E7178] hover:text-[#111315] mb-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> All Games
            </button>
          ) : (
            <span className="micro-label">Courts of Galilee</span>
          )}
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111315]">
            {activeGame ? GAME_TITLES[activeGame] : 'Interactive Games'}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={toggleMute}
            title={muted ? 'Unmute game sounds' : 'Mute game sounds'}
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            className="w-9 h-9 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.06] text-[#52525B] flex items-center justify-center cursor-pointer transition"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#1F4B38]" />}
          </button>

          <button
            onClick={() => setLeaderboardOpen(true)}
            className="px-3.5 py-2 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.06] text-xs font-semibold text-[#111315] inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <Trophy className="w-3.5 h-3.5 text-[#C68728]" />
            <span className="font-mono-code">{currentMember.talents}</span>
          </button>
        </div>
      </div>

      {/* GALLERY LOBBY */}
      {activeGame === null && (
        <div className="space-y-7">
          {/* Daily Shared Campus Puzzle Strip */}
          <button
            onClick={() => {
              setJerMode('daily');
              setActiveGame('jericho');
            }}
            className="w-full invite-canvas rounded-[24px] p-5 flex items-center justify-between gap-4 text-left hover:shadow-md transition cursor-pointer"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#111315] text-white flex items-center justify-center text-xl shrink-0">
                🎺
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="micro-label">Daily Campus Puzzle #{dailyInfo.puzzleNumber}</span>
                  {(currentMember.dailyStreak || 0) > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#B45309]">
                      <Flame className="w-3 h-3" /> {currentMember.dailyStreak}
                    </span>
                  )}
                </div>
                <div className="text-base font-bold text-[#111315] truncate mt-0.5">
                  Daily Walls of Jericho
                </div>
                <div className="text-xs text-[#6E7178]">
                  {myDailyDone
                    ? 'Solved today ✓ · Share your grid!'
                    : `Same Bible word for everyone today · ${todayEntries.length} played`}
                </div>
              </div>
            </div>
            <span className="px-4 py-2 rounded-full bg-[#1F4B38] text-white text-xs font-semibold shrink-0">
              {myDailyDone ? 'Share' : 'Play'}
            </span>
          </button>

          {/* Live Spectator Broadcasts Strip (All Sub-Unions Can Watch!) */}
          {state.liveRooms && state.liveRooms.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="micro-label">Watch Live Dashboards</span>
                <span className="text-[11px] font-semibold text-[#6E7178]">
                  Open to all sub-unions
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {state.liveRooms.slice(0, 4).map((r) => (
                  <button
                    key={r.code}
                    type="button"
                    onClick={() => {
                      setLocalWatchPin(r.code);
                      setActiveGame('carmel');
                    }}
                    className="min-card min-card-interactive p-3.5 text-left flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          r.status === 'lobby'
                            ? 'bg-[#E8F1EC] text-[#1F4B38]'
                            : 'bg-[#FEF2F2] text-[#B9382C]'
                        }`}
                      >
                        <Tv className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-[#111315] truncate">
                            {r.title}
                          </span>
                          {r.restrictedUnion && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[9px] font-bold shrink-0">
                              <Lock className="w-2.5 h-2.5" /> {r.restrictedUnion}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#6E7178] truncate">
                          {r.status === 'lobby' ? 'Lobby' : 'Live Rankings'} · {r.players.length}{' '}
                          players
                        </div>
                      </div>
                    </div>
                    <span className="px-3 py-1.5 rounded-full bg-[#111315] text-white text-[11px] font-semibold shrink-0">
                      Watch
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* LIVE & MULTIPLAYER SECTION */}
          <div className="space-y-3">
            <span className="micro-label">Live &amp; Multiplayer</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {/* Mount Carmel Live */}
              <button
                onClick={() => setActiveGame('carmel')}
                className="min-card min-card-interactive p-5 text-left flex flex-col justify-between gap-4 cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="w-11 h-11 rounded-2xl bg-[#FEF2F2] flex items-center justify-center text-xl">
                    ⚡
                  </span>
                  {openRoomsCount > 0 ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F1EC] text-[#1F4B38] text-[10px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1F4B38] animate-pulse" />
                      {openRoomsCount} Live
                    </span>
                  ) : (
                    <span className="micro-label">1 Kings 18</span>
                  )}
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#111315]">Mount Carmel Live</h2>
                  <p className="text-xs text-[#6E7178] mt-0.5">QR code, 6-digit PIN &amp; open rooms</p>
                </div>
              </button>

              {/* David vs Goliath 1v1 */}
              <button
                onClick={() => setActiveGame('duels')}
                className="min-card min-card-interactive p-5 text-left flex flex-col justify-between gap-4 cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="w-11 h-11 rounded-2xl bg-[#FEF3C7] flex items-center justify-center text-xl">
                    ⚔️
                  </span>
                  {incomingDuelsCount > 0 ? (
                    <span className="px-2.5 py-1 rounded-full bg-[#B9382C] text-white text-[10px] font-bold">
                      {incomingDuelsCount} Waiting
                    </span>
                  ) : (
                    <span className="micro-label">1 Samuel 17</span>
                  )}
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#111315]">David vs. Goliath</h2>
                  <p className="text-xs text-[#6E7178] mt-0.5">1v1 friend &amp; rival union duels</p>
                </div>
              </button>

              {/* Upper Room Party (Heads-Up / Taboo) */}
              <button
                onClick={() => setActiveGame('headsup')}
                className="min-card min-card-interactive p-5 text-left flex flex-col justify-between gap-4 cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="w-11 h-11 rounded-2xl bg-[#E8F1EC] flex items-center justify-center text-xl">
                    🙌
                  </span>
                  <span className="micro-label">Table Party</span>
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#111315]">Upper Room Party</h2>
                  <p className="text-xs text-[#6E7178] mt-0.5">60s Taboo &amp; Heads-Up</p>
                </div>
              </button>
            </div>
          </div>

          {/* SOLO & EXPLORATION SECTION */}
          <div className="space-y-3">
            <span className="micro-label">Explore &amp; Solo</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {[
                { id: 'map' as GameId, emoji: '🗺️', title: 'Paul’s Journey Map', tag: 'Pinpoint biblical cities' },
                { id: 'solomon' as GameId, emoji: '📜', title: 'Scrolls of Solomon', tag: 'Timed book trivia · 3 lifelines' },
                { id: 'jericho' as GameId, emoji: '🧱', title: 'Walls of Jericho', tag: '7-march crumbling brick word' },
                { id: 'whoami' as GameId, emoji: '🔍', title: 'Who Am I?', tag: '5 progressive character clues' },
                { id: 'emmaus' as GameId, emoji: '🧭', title: 'Road to Emmaus', tag: 'Fellowship table spinner' },
              ].map((g) => (
                <button
                  key={g.id}
                  onClick={() => {
                    if (g.id === 'jericho') setJerMode('practice');
                    setActiveGame(g.id);
                  }}
                  className="min-card min-card-interactive p-4 text-left flex items-center justify-between gap-3 cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-xl bg-[#F7F6F2] flex items-center justify-center text-lg shrink-0">
                      {g.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#111315] truncate">{g.title}</div>
                      <div className="text-[11px] text-[#6E7178] truncate">{g.tag}</div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#8A8E96] group-hover:translate-x-0.5 transition shrink-0" />
                </button>
              ))}
            </div>
          </div>

          {/* Compact Sub-Union Cup Bar */}
          <button
            onClick={() => {
              setLeaderboardTab('cup');
              setLeaderboardOpen(true);
            }}
            className="w-full min-card min-card-interactive p-5 text-left space-y-3 cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="micro-label">Sub-Union Cup</span>
              <span className="text-xs font-semibold text-[#6E7178]">
                🏆 {subUnionCup[0]?.meta.name} leads →
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {subUnionCup.map((entry) => {
                const pct = Math.max(14, Math.round((entry.totalTalents / topUnionTalents) * 100));
                return (
                  <div key={entry.meta.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <UnionBadge union={entry.meta.id} size="xs" />
                      <span className="font-mono-code font-bold text-[#111315]">
                        {entry.totalTalents}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#EFECE6] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, background: entry.meta.barFill }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </button>
        </div>
      )}

      {/* NEW INTERACTIVE GAMES */}
      {activeGame === 'carmel' && (
        <MountCarmelLive
          state={state}
          currentMember={currentMember}
          initialJoinPin={pendingJoinPin}
          onConsumedJoinPin={onClearJoinPin}
          initialWatchPin={pendingWatchPin || localWatchPin}
          onConsumedWatchPin={() => {
            onClearWatchPin?.();
            setLocalWatchPin(null);
          }}
          onStateUpdate={onStateUpdate}
          onToast={onToast}
        />
      )}

      {activeGame === 'duels' && (
        <DavidVsGoliathDuels
          state={state}
          currentMember={currentMember}
          onStateUpdate={onStateUpdate}
          onToast={onToast}
        />
      )}

      {activeGame === 'headsup' && (
        <UpperRoomHeadsUp
          onComplete={(pts, detail) => submitScore('upper_room_party', pts, detail)}
        />
      )}

      {activeGame === 'map' && (
        <PaulsJourneyMap
          onComplete={(pts, detail, badge) => submitScore('pauls_journey_map', pts, detail, badge)}
        />
      )}

      {/* SCROLLS OF SOLOMON */}
      {activeGame === 'solomon' && (
        <div className="min-card p-6 sm:p-8 max-w-2xl mx-auto space-y-6 animate-enter">
          {solPhase === 'lobby' && (
            <div className="space-y-4">
              <div className="micro-label">Choose a Bible Scroll</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SOLOMON_DECKS.map((deck) => (
                  <button
                    key={deck.id}
                    onClick={() => startSolomon(deck.id)}
                    className="p-4 rounded-2xl bg-[#F7F6F2] hover:bg-[#EFECE6] text-left flex items-center gap-3 transition cursor-pointer"
                  >
                    <span className="text-2xl">{deck.emoji}</span>
                    <div>
                      <div className="text-sm font-bold text-[#111315]">{deck.label}</div>
                      <div className="text-[11px] text-[#6E7178]">{deck.bookTag}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {solPhase === 'playing' && solQuestions[solIdx] && (
            <div className="space-y-5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono-code font-bold text-[#111315]">
                    {solIdx + 1}/{solQuestions.length}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] font-mono-code font-bold">
                    +{solTalents}
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1 font-mono-code font-bold ${
                    solTimer <= 7 && !solFrozen ? 'text-[#B9382C]' : 'text-[#52525B]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" /> {solFrozen ? 'FROZEN' : `${solTimer}s`}
                </span>
              </div>

              <h3 className="text-xl font-bold text-[#111315] leading-snug">
                {solQuestions[solIdx].question}
              </h3>

              <div className="flex flex-wrap gap-1.5">
                <button
                  disabled={!lifelines.rod || solSelectedOpt !== null}
                  onClick={() => {
                    gameSound.tap();
                    const wrong = [0, 1, 2, 3].filter((i) => i !== solQuestions[solIdx].correctIndex);
                    setSolHiddenOpts(shuffleArray(wrong).slice(0, 2));
                    setLifelines((p) => ({ ...p, rod: false }));
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#F7F6F2] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-35"
                >
                  <Wand2 className="w-3 h-3" /> Aaron’s Rod
                </button>
                <button
                  disabled={!lifelines.sun || solSelectedOpt !== null}
                  onClick={() => {
                    gameSound.tap();
                    setSolFrozen(true);
                    setLifelines((p) => ({ ...p, sun: false }));
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#F7F6F2] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-35"
                >
                  <Sun className="w-3 h-3" /> Joshua’s Sun
                </button>
                <button
                  disabled={!lifelines.insight || solSelectedOpt !== null}
                  onClick={() => {
                    gameSound.tap();
                    setSolShowHint(true);
                    setLifelines((p) => ({ ...p, insight: false }));
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#F7F6F2] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-35"
                >
                  <Lightbulb className="w-3 h-3" /> Solomon’s Hint
                </button>
              </div>

              {solShowHint && (
                <div className="p-3 rounded-2xl bg-[#FEF3C7]/70 text-xs text-[#78350F]">
                  {solQuestions[solIdx].solomonHint}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {solQuestions[solIdx].options.map((opt, idx) => {
                  const hidden = solHiddenOpts.includes(idx);
                  const answered = solSelectedOpt !== null;
                  const isCorrect = idx === solQuestions[solIdx].correctIndex;
                  const isChosen = idx === solSelectedOpt;
                  let cls = 'bg-[#F7F6F2] hover:bg-[#EFECE6] border-transparent text-[#111315]';
                  if (answered) {
                    if (isCorrect) cls = 'bg-[#E8F1EC] border-[#1F4B38] text-[#111315]';
                    else if (isChosen) cls = 'bg-[#FEF2F2] border-[#B9382C] text-[#991B1B]';
                    else cls = 'bg-[#F7F6F2] opacity-45';
                  }
                  return (
                    <button
                      key={idx}
                      disabled={hidden || answered}
                      onClick={() => handleAnswerSolomon(idx)}
                      className={`p-4 rounded-2xl border text-left text-sm font-semibold flex items-center justify-between gap-2 cursor-pointer transition ${
                        hidden ? 'opacity-15 line-through' : cls
                      }`}
                    >
                      <span>{opt}</span>
                      {answered && isCorrect && <CheckCircle2 className="w-4 h-4 text-[#1F4B38]" />}
                      {answered && isChosen && !isCorrect && (
                        <XCircle className="w-4 h-4 text-[#B9382C]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {solSelectedOpt !== null && (
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-black/[0.06]">
                  <span className="font-mono-code text-xs font-semibold text-[#1F4B38]">
                    {solQuestions[solIdx].reference}
                  </span>
                  <button
                    onClick={handleNextSolomon}
                    className="px-5 py-2.5 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer"
                  >
                    {solIdx + 1 < solQuestions.length ? 'Next →' : 'Finish'}
                  </button>
                </div>
              )}
            </div>
          )}

          {solPhase === 'done' && (
            <div className="text-center py-4 space-y-4">
              <div className="text-4xl">{solScore >= 4 ? '👑' : '📜'}</div>
              <h2 className="text-2xl font-bold">
                {solScore} / {solQuestions.length} Correct
              </h2>
              <p className="text-sm text-[#6E7178]">+{solTalents} Talents added</p>
              <div className="flex justify-center gap-2 pt-2">
                <button
                  onClick={() => startSolomon(selectedDeck)}
                  className="px-5 py-2.5 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer"
                >
                  Play Again
                </button>
                <button
                  onClick={() => setSolPhase('lobby')}
                  className="px-4 py-2.5 rounded-full bg-[#F7F6F2] text-xs font-semibold cursor-pointer"
                >
                  Change Scroll
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* WALLS OF JERICHO — DAILY CAMPUS WORDLE + ANIMATED CRUMBLING BRICKS */}
      {activeGame === 'jericho' && (
        <div className="min-card p-6 sm:p-8 max-w-2xl mx-auto space-y-6 animate-enter">
          {/* Daily vs Practice Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex bg-[#F7F6F2] p-1 rounded-full">
              <button
                onClick={() => {
                  setJerMode('daily');
                  setJerGuessed([]);
                  setJerRahabUsed(false);
                  setJerSavedResult(false);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  jerMode === 'daily' ? 'bg-[#111315] text-white' : 'text-[#6E7178]'
                }`}
              >
                Daily #{dailyInfo.puzzleNumber}
              </button>
              <button
                onClick={() => {
                  setJerMode('practice');
                  setJerGuessed([]);
                  setJerRahabUsed(false);
                  setJerSavedResult(false);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  jerMode === 'practice' ? 'bg-[#111315] text-white' : 'text-[#6E7178]'
                }`}
              >
                Practice
              </button>
            </div>

            <span className="px-3 py-1 rounded-full bg-[#F7F6F2] text-xs font-semibold text-[#52525B]">
              {currentJericho.category} · {7 - jerMarchesUsed} marches left
            </span>
          </div>

          {/* 7 Animated Crumbling Stone Bricks */}
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 7 }).map((_, i) => {
              const cracked = i < jerMarchesUsed;
              const justCracked = i === jerMarchesUsed - 1 && jerLastCrackTick > 0;
              return (
                <div
                  key={`${i}-${justCracked ? jerLastCrackTick : 0}`}
                  className={`h-8 rounded-xl border flex items-center justify-center text-[11px] font-bold transition-all ${
                    jerWon
                      ? 'bg-[#E8F1EC] border-[#1F4B38] text-[#1F4B38] animate-brick-tumble'
                      : cracked
                        ? `bg-[#FEF2F2] border-[#FCA5A5] text-[#B9382C] opacity-55 ${
                            justCracked ? 'animate-brick-crack' : ''
                          }`
                        : 'bg-[#EDE6D8] border-[#D5C6AF] text-[#6B5D47]'
                  }`}
                >
                  {jerWon ? '✨' : cracked ? '💥' : `M${i + 1}`}
                </div>
              );
            })}
          </div>

          <p className="text-sm text-center text-[#52525B]">{currentJericho.clue}</p>

          {/* Word Tiles */}
          <div className="flex flex-wrap justify-center gap-1.5 py-2">
            {currentJericho.word.split('').map((ch, idx) => {
              const revealed = jerGuessed.includes(ch) || jerWon || jerLost;
              const isLong = currentJericho.word.length >= 9;
              return (
                <div
                  key={idx}
                  className={`${
                    isLong
                      ? 'w-7 h-10 sm:w-10 sm:h-12 text-base sm:text-xl'
                      : 'w-9 h-11 sm:w-11 sm:h-13 text-lg sm:text-2xl'
                  } rounded-xl border flex items-center justify-center font-bold transition ${
                    jerWon
                      ? 'bg-[#E8F1EC] border-[#1F4B38] text-[#1F4B38]'
                      : revealed
                        ? 'bg-white border-[#111315] text-[#111315]'
                        : 'bg-[#F7F6F2] border-black/[0.08] text-transparent'
                  }`}
                >
                  {revealed ? ch : '_'}
                </div>
              );
            })}
          </div>

          {jerWon || jerLost ? (
            <div className="p-5 rounded-3xl bg-[#F7F6F2] text-center space-y-3.5 animate-enter">
              <div className="text-lg font-bold">
                {jerWon ? `🎺 ${currentJericho.word}!` : currentJericho.word}
              </div>
              <p className="text-xs text-[#52525B]">
                {currentJericho.fact}{' '}
                <span className="font-mono-code font-bold">({currentJericho.reference})</span>
              </p>

              {jerMode === 'daily' && (
                <div className="text-base tracking-widest py-1">
                  {myDailyDone?.grid || buildSpoilerFreeGrid(jerGuessed, currentJericho.word)}
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-2">
                {jerMode === 'daily' && (
                  <button
                    onClick={handleShareDailyGrid}
                    className="px-5 py-2.5 rounded-full bg-[#1F4B38] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" /> Share Grid to Lounge
                  </button>
                )}
                <button
                  onClick={() => {
                    setJerMode('practice');
                    setJerWordIdx((i) => (i + 1) % JERICHO_WORDS.length);
                    setJerGuessed([]);
                    setJerRahabUsed(false);
                    setJerSavedResult(false);
                  }}
                  className="px-5 py-2.5 rounded-full bg-[#111315] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Play Practice Word
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex justify-center">
                <button
                  disabled={jerRahabUsed}
                  onClick={() => {
                    const left = currentJericho.word
                      .split('')
                      .filter((c) => !jerGuessed.includes(c));
                    if (!left.length) return;
                    setJerRahabUsed(true);
                    guessJerichoLetter(left[Math.floor(Math.random() * left.length)]);
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-[#FEF2F2] text-[#991B1B] text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  🧵 Rahab’s Cord (Free Letter)
                </button>
              </div>

              <div className="grid grid-cols-7 sm:flex sm:flex-wrap sm:justify-center gap-1.5">
                {ALPHABET.map((letter) => {
                  const used = jerGuessed.includes(letter);
                  const hit = used && currentJericho.word.includes(letter);
                  return (
                    <button
                      key={letter}
                      disabled={used}
                      onClick={() => guessJerichoLetter(letter)}
                      className={`h-11 sm:w-10 rounded-xl text-sm font-semibold transition cursor-pointer active:scale-95 ${
                        hit
                          ? 'bg-[#1F4B38] text-white'
                          : used
                            ? 'bg-[#F7F6F2] text-[#C4C4CC] line-through'
                            : 'bg-[#F7F6F2] hover:bg-[#111315] hover:text-white text-[#111315]'
                      }`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* WHO AM I? */}
      {activeGame === 'whoami' && (
        <div className="min-card p-6 sm:p-8 max-w-2xl mx-auto space-y-5 animate-enter">
          <div className="flex items-center justify-between text-xs">
            <span className="micro-label">Clue {whoCluesShown} of 5</span>
            <span className="font-mono-code font-bold text-[#1F4B38]">
              {currentTier.pts} Talents · {currentTier.label}
            </span>
          </div>

          <div className="space-y-2">
            {currentMystery.clues.slice(0, whoCluesShown).map((clue, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-[#F7F6F2] text-sm text-[#111315]">
                “{clue}”
              </div>
            ))}
          </div>

          {whoResult === 'playing' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                {currentMystery.choices.map((choice) => {
                  const wrong = whoWrongGuesses.includes(choice);
                  return (
                    <button
                      key={choice}
                      disabled={wrong}
                      onClick={() => handleGuessWho(choice)}
                      className={`p-3.5 rounded-2xl text-sm font-semibold transition cursor-pointer ${
                        wrong
                          ? 'bg-[#FEF2F2] text-[#991B1B] line-through opacity-50'
                          : 'bg-[#F7F6F2] hover:bg-[#111315] hover:text-white text-[#111315]'
                      }`}
                    >
                      {choice}
                    </button>
                  );
                })}
              </div>
              {whoCluesShown < 5 && (
                <div className="text-center">
                  <button
                    onClick={() => {
                      gameSound.tap();
                      setWhoCluesShown((c) => Math.min(5, c + 1));
                    }}
                    className="text-xs font-semibold text-[#6E7178] hover:text-[#111315] cursor-pointer"
                  >
                    Reveal Clue #{whoCluesShown + 1} →
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="p-5 rounded-3xl bg-[#E8F1EC] text-center space-y-3">
              <h3 className="text-xl font-bold text-[#111315]">{currentMystery.answer}</h3>
              <p className="text-xs text-[#3F3F46]">
                {currentMystery.bio} ({currentMystery.reference})
              </p>
              <button
                onClick={() => {
                  setWhoIdx((i) => (i + 1) % WHO_AM_I_MYSTERIES.length);
                  setWhoCluesShown(1);
                  setWhoResult('playing');
                  setWhoWrongGuesses([]);
                }}
                className="px-5 py-2.5 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer"
              >
                Next Mystery →
              </button>
            </div>
          )}
        </div>
      )}

      {/* ROAD TO EMMAUS */}
      {activeGame === 'emmaus' && (
        <div className="max-w-xl mx-auto space-y-5 animate-enter">
          <div className="flex justify-center gap-2 flex-wrap">
            {(Object.keys(EMMAUS_PLACES) as (keyof typeof EMMAUS_PLACES)[]).map((key) => {
              const p = EMMAUS_PLACES[key];
              const active = emmausPrompt.place === key;
              return (
                <button
                  key={key}
                  onClick={() => spinEmmaus(key)}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
                    active ? 'bg-[#111315] text-white' : 'bg-white border border-black/[0.06] text-[#52525B]'
                  }`}
                >
                  <span>{p.emoji}</span> {p.name}
                </button>
              );
            })}
          </div>

          <div
            className={`scroll-surface rounded-[32px] p-8 text-center space-y-5 transition ${
              emmausSpinning ? 'opacity-70 scale-[0.98]' : ''
            }`}
          >
            <div className="micro-label">
              {emmausPrompt.placeName} · {emmausPrompt.vibe}
            </div>
            <p className="text-xl sm:text-2xl font-bold text-[#111315] leading-snug">
              “{emmausPrompt.prompt}”
            </p>
            <div className="font-mono-code text-xs text-[#6E7178]">{emmausPrompt.verse}</div>

            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                onClick={() => spinEmmaus()}
                disabled={emmausSpinning}
                className="px-5 py-2.5 rounded-full bg-[#111315] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Compass className={`w-3.5 h-3.5 ${emmausSpinning ? 'animate-spin' : ''}`} />
                Spin Again
              </button>
              <button
                onClick={() => setEmmausShareOpen(true)}
                className="px-5 py-2.5 rounded-full bg-white border border-black/[0.08] text-xs font-semibold text-[#111315] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Share Answer (+20)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EMMAUS SHARE */}
      <Modal
        isOpen={emmausShareOpen}
        onClose={() => setEmmausShareOpen(false)}
        title="Share to Galilee Lounge"
        subtitle={emmausPrompt.prompt}
        size="sm"
      >
        <form onSubmit={shareEmmausToCommunity} className="space-y-4">
          <textarea
            rows={4}
            required
            value={emmausAnswer}
            onChange={(e) => setEmmausAnswer(e.target.value)}
            placeholder="Type your story or answer…"
            className="w-full px-3.5 py-2.5 bg-[#F7F6F2] rounded-2xl text-sm focus:outline-none"
          />
          <button
            type="submit"
            disabled={emmausPosting || !emmausAnswer.trim()}
            className="w-full py-3 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer"
          >
            {emmausPosting ? 'Sharing…' : 'Post & Earn +20 Talents'}
          </button>
        </form>
      </Modal>

      {/* MODAL: HALL OF HEROES & SUB-UNION CUP */}
      <Modal
        isOpen={leaderboardOpen}
        onClose={() => setLeaderboardOpen(false)}
        title="Hall of Heroes"
        subtitle="Hebrews 11 Standings & Sub-Union Cup"
        size="lg"
      >
        <div className="space-y-5">
          <div className="inline-flex bg-[#F7F6F2] p-1 rounded-full">
            {(
              [
                { id: 'cup', label: 'Sub-Union Cup' },
                { id: 'heroes', label: 'Individuals' },
                { id: 'badges', label: 'Ranks & Badges' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setLeaderboardTab(t.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  leaderboardTab === t.id ? 'bg-white text-[#111315] shadow-2xs' : 'text-[#6E7178]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {leaderboardTab === 'cup' && (
            <div className="space-y-3">
              {subUnionCup.map((entry, idx) => {
                const pct = Math.max(12, Math.round((entry.totalTalents / topUnionTalents) * 100));
                const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '#4';
                return (
                  <div
                    key={entry.meta.id}
                    className="p-4 rounded-2xl border space-y-2"
                    style={{ backgroundColor: entry.meta.softBg, borderColor: entry.meta.border }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">{medal}</span>
                        <UnionBadge union={entry.meta.id} size="sm" showSwatches />
                      </div>
                      <span className="font-mono-code font-bold text-sm">
                        {entry.totalTalents} pts
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/90 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, background: entry.meta.barFill }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-[#52525B]">
                      <span>{entry.count} members</span>
                      <span>Avg {entry.avgTalents}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {leaderboardTab === 'heroes' && (
            <div className="space-y-2">
              {sortedHeroes.map((m, idx) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-2xl flex items-center gap-3 ${
                    m.id === currentMember.id ? 'bg-[#E8F1EC]' : 'bg-[#F7F6F2]'
                  }`}
                >
                  <span className="w-6 text-center text-xs font-bold text-[#6E7178]">
                    {idx < 3 ? ['🥇', '🥈', '🥉'][idx] : `#${idx + 1}`}
                  </span>
                  <Avatar name={m.name} color={m.avatarColor} size="xs" />
                  <div className="flex-1 min-w-0 flex items-center gap-1.5">
                    <span className="text-xs font-bold text-[#111315] truncate">{m.name}</span>
                    <UnionBadge union={m.union} size="xs" />
                  </div>
                  <span className="font-mono-code text-xs font-bold text-[#1F4B38]">
                    {m.talents}
                  </span>
                </div>
              ))}
            </div>
          )}

          {leaderboardTab === 'badges' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="micro-label flex items-center gap-1">
                  <Award className="w-3 h-3" /> Biblical Places
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {BIBLICAL_RANKS.map((r) => (
                    <div
                      key={r.name}
                      className="px-3 py-2 rounded-xl bg-[#F7F6F2] flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold" style={{ color: r.color }}>
                        {r.name}
                      </span>
                      <span className="font-mono-code text-[11px] text-[#6E7178]">
                        {r.minTalents}+
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="micro-label">Character Badges</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.values(CHARACTER_BADGES).map((b) => {
                    const unlocked = currentMember.badges.includes(b.id);
                    return (
                      <div
                        key={b.id}
                        className={`p-3 rounded-2xl flex items-center gap-2.5 text-xs ${
                          unlocked ? 'bg-[#E8F1EC]' : 'bg-[#F7F6F2] opacity-60'
                        }`}
                      >
                        <span className="text-base">{b.emoji}</span>
                        <div className="min-w-0">
                          <div className="font-bold text-[#111315]">{b.title}</div>
                          <div className="text-[11px] text-[#6E7178] truncate">{b.description}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
