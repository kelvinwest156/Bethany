import React, { useState, useEffect, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  Trophy,
  Sparkles,
  BookOpen,
  Compass,
  Clock,
  Wand2,
  Sun,
  Lightbulb,
  RotateCcw,
  Send,
  Award,
  CheckCircle2,
  XCircle,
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
  getBiblicalRank,
  type EmmausPrompt,
  type TriviaQuestion,
} from '../data/bibleContent';
import { SUB_UNION_LIST } from '../data/unions';
import { Avatar } from './Avatar';
import { UnionBadge } from './UnionBadge';

interface CourtsOfGalileeViewProps {
  state: AppState;
  currentMember: Member;
  onStateUpdate: (state: AppState) => void;
  onToast: (msg: string) => void;
}

type GameTab = 'solomon' | 'jericho' | 'whoami' | 'emmaus' | 'heroes';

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
  onStateUpdate,
  onToast,
}) => {
  const [activeGame, setActiveGame] = useState<GameTab>('solomon');

  // ---------- GAME 1: SCROLLS OF SOLOMON ----------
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

  // ---------- GAME 2: WALLS OF JERICHO ----------
  const [jerWordIdx, setJerWordIdx] = useState(() => Math.floor(Math.random() * JERICHO_WORDS.length));
  const [jerGuessed, setJerGuessed] = useState<string[]>([]);
  const [jerRahabUsed, setJerRahabUsed] = useState(false);
  const [jerSavedResult, setJerSavedResult] = useState(false);

  // ---------- GAME 3: WHO AM I? UPPER ROOM MYSTERY ----------
  const [whoIdx, setWhoIdx] = useState(() => Math.floor(Math.random() * WHO_AM_I_MYSTERIES.length));
  const [whoCluesShown, setWhoCluesShown] = useState(1);
  const [whoResult, setWhoResult] = useState<'playing' | 'won' | 'lost'>('playing');
  const [whoWrongGuesses, setWhoWrongGuesses] = useState<string[]>([]);

  // ---------- GAME 4: ROAD TO EMMAUS ----------
  const [emmausPrompt, setEmmausPrompt] = useState<EmmausPrompt>(EMMAUS_PROMPTS[0]);
  const [emmausSpinning, setEmmausSpinning] = useState(false);
  const [emmausAnswer, setEmmausAnswer] = useState('');
  const [emmausPosting, setEmmausPosting] = useState(false);

  // Save score helper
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
          onToast(
            `🏅 New Character Badge Unlocked: ${CHARACTER_BADGES[res.newBadge].emoji} ${CHARACTER_BADGES[res.newBadge].title}!`
          );
        }
      } catch {
        // Silent fallback
      }
    },
    [currentMember.id, onStateUpdate, onToast]
  );

  // ---------- SOLOMON LOGIC ----------
  function startSolomon(deckId: string) {
    const pool =
      deckId === 'all'
        ? SOLOMON_QUESTIONS
        : SOLOMON_QUESTIONS.filter((q) => q.deck === deckId);
    const picked = shuffleArray(pool).slice(0, 5);
    setSelectedDeck(deckId);
    setSolQuestions(picked);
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
  }

  useEffect(() => {
    if (activeGame !== 'solomon' || solPhase !== 'playing' || solSelectedOpt !== null || solFrozen) {
      return;
    }
    if (solTimer <= 0) {
      setSolSelectedOpt(-1); // Timed out
      setSolStreak(0);
      return;
    }
    const id = window.setTimeout(() => setSolTimer((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [activeGame, solPhase, solSelectedOpt, solFrozen, solTimer]);

  function handleAnswerSolomon(optIdx: number) {
    if (solSelectedOpt !== null) return;
    const currentQ = solQuestions[solIdx];
    setSolSelectedOpt(optIdx);
    if (optIdx === currentQ.correctIndex) {
      const nextStreak = solStreak + 1;
      const earned = 20 + Math.round(solTimer / 3) + (nextStreak >= 3 ? 10 : 0);
      setSolScore((s) => s + 1);
      setSolStreak(nextStreak);
      setSolTalents((t) => t + earned);
    } else {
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
      const perfectOrGreat = solScore >= 4;
      if (perfectOrGreat) {
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
      }
      submitScore(
        'scrolls_of_solomon',
        solTalents,
        `${deckLabel} — ${solScore}/${solQuestions.length} correct!`,
        perfectOrGreat ? 'solomon_crown' : undefined
      );
    }
  }

  function useAaronsRod() {
    if (!lifelines.rod || solSelectedOpt !== null) return;
    const q = solQuestions[solIdx];
    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== q.correctIndex);
    const toHide = shuffleArray(wrongIndices).slice(0, 2);
    setSolHiddenOpts(toHide);
    setLifelines((prev) => ({ ...prev, rod: false }));
    onToast('Aaron’s Rod struck away 2 wrong choices!');
  }

  function useJoshuasSun() {
    if (!lifelines.sun || solSelectedOpt !== null) return;
    setSolFrozen(true);
    setLifelines((prev) => ({ ...prev, sun: false }));
    onToast('Joshua’s Sun stood still! Timer frozen for this scroll.');
  }

  function useSolomonsInsight() {
    if (!lifelines.insight || solSelectedOpt !== null) return;
    setSolShowHint(true);
    setLifelines((prev) => ({ ...prev, insight: false }));
  }

  // ---------- JERICHO LOGIC ----------
  const currentJericho = JERICHO_WORDS[jerWordIdx];
  const jerWrongLetters = jerGuessed.filter((l) => !currentJericho.word.includes(l));
  const jerMarchesUsed = jerWrongLetters.length;
  const jerMaxMarches = 7;
  const jerWon = currentJericho.word.split('').every((ch) => jerGuessed.includes(ch));
  const jerLost = jerMarchesUsed >= jerMaxMarches && !jerWon;

  const guessJerichoLetter = useCallback(
    (letter: string) => {
      if (jerWon || jerLost || jerGuessed.includes(letter)) return;
      const next = [...jerGuessed, letter];
      setJerGuessed(next);

      const nowWon = currentJericho.word.split('').every((ch) => next.includes(ch));
      const nowWrongCount = next.filter((l) => !currentJericho.word.includes(l)).length;
      if (nowWon && !jerSavedResult) {
        setJerSavedResult(true);
        const pts = Math.max(30, 100 - nowWrongCount * 10 - (jerRahabUsed ? 15 : 0));
        confetti({ particleCount: 95, spread: 80, origin: { y: 0.6 } });
        submitScore(
          'walls_of_jericho',
          pts,
          `Brought down Jericho wall for "${currentJericho.word}" (${nowWrongCount} wrong marches)`,
          'joshua_trumpet'
        );
      }
    },
    [jerWon, jerLost, jerGuessed, currentJericho.word, jerSavedResult, jerRahabUsed, submitScore]
  );

  // Physical keyboard support for Walls of Jericho
  useEffect(() => {
    if (activeGame !== 'jericho') return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toUpperCase();
      if (/^[A-Z]$/.test(key)) {
        guessJerichoLetter(key);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeGame, guessJerichoLetter]);

  function nextJerichoWord() {
    setJerWordIdx((i) => (i + 1) % JERICHO_WORDS.length);
    setJerGuessed([]);
    setJerRahabUsed(false);
    setJerSavedResult(false);
  }

  function useRahabCord() {
    if (jerRahabUsed || jerWon || jerLost) return;
    const unguessed = currentJericho.word.split('').filter((ch) => !jerGuessed.includes(ch));
    if (unguessed.length === 0) return;
    const reveal = unguessed[Math.floor(Math.random() * unguessed.length)];
    setJerRahabUsed(true);
    guessJerichoLetter(reveal);
    onToast(`Rahab’s Scarlet Cord revealed the letter "${reveal}"!`);
  }

  // ---------- WHO AM I LOGIC ----------
  const currentMystery = WHO_AM_I_MYSTERIES[whoIdx];
  const currentTier = CLUE_TIER_NAMES[whoCluesShown - 1] || CLUE_TIER_NAMES[4];

  function handleGuessWho(choice: string) {
    if (whoResult !== 'playing') return;
    if (choice === currentMystery.answer) {
      setWhoResult('won');
      confetti({ particleCount: 85, spread: 75, origin: { y: 0.6 } });
      submitScore(
        'who_am_i',
        currentTier.pts,
        `Identified ${currentMystery.answer} on Clue ${whoCluesShown} (${currentTier.label}!)`,
        whoCluesShown <= 2 ? 'daniel_wisdom' : undefined
      );
    } else {
      const nextWrong = [...whoWrongGuesses, choice];
      setWhoWrongGuesses(nextWrong);
      if (whoCluesShown < 5) {
        setWhoCluesShown((c) => c + 1);
      } else if (nextWrong.length >= 3) {
        setWhoResult('lost');
      }
    }
  }

  function nextMystery() {
    setWhoIdx((i) => (i + 1) % WHO_AM_I_MYSTERIES.length);
    setWhoCluesShown(1);
    setWhoResult('playing');
    setWhoWrongGuesses([]);
  }

  // ---------- ROAD TO EMMAUS LOGIC ----------
  function spinEmmaus(filterPlace?: keyof typeof EMMAUS_PLACES) {
    setEmmausSpinning(true);
    setEmmausAnswer('');
    const pool = filterPlace
      ? EMMAUS_PROMPTS.filter((p) => p.place === filterPlace)
      : EMMAUS_PROMPTS;
    let ticks = 0;
    const interval = window.setInterval(() => {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      setEmmausPrompt(pick);
      ticks++;
      if (ticks >= 8) {
        window.clearInterval(interval);
        setEmmausSpinning(false);
      }
    }, 80);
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
        title: `Road to Emmaus (${emmausPrompt.placeName}) — ${emmausPrompt.prompt}`,
        content: emmausAnswer.trim(),
        verse: emmausPrompt.verse,
      });
      onStateUpdate(res.state);
      await submitScore(
        'road_to_emmaus',
        20,
        `Shared a ${emmausPrompt.placeName} fellowship story in Galilee Lounge!`
      );
      setEmmausAnswer('');
      onToast('Posted your Road to Emmaus answer to Galilee Lounge! (+20 Talents)');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not share answer.');
    } finally {
      setEmmausPosting(false);
    }
  }

  const sortedHeroes = [...state.members].sort((a, b) => b.talents - a.talents);

  const subUnionCup = SUB_UNION_LIST.map((u) => {
    const members = state.members.filter((m) => m.union === u.id);
    const totalTalents = members.reduce((sum, m) => sum + (m.talents || 0), 0);
    const avgTalents = members.length ? Math.round(totalTalents / members.length) : 0;
    return { meta: u, count: members.length, totalTalents, avgTalents };
  }).sort((a, b) => b.totalTalents - a.totalTalents);

  const topUnionTalents = Math.max(1, subUnionCup[0]?.totalTalents || 1);

  return (
    <div className="space-y-6 animate-pop-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#1F2421]">
            Courts of Galilee — Biblical Games Hub
          </h1>
          <p className="text-sm text-[#59615C] mt-0.5">
            Play solo or together after Sunday service! Earn <strong>Talents</strong> (Matthew 25),
            climb <strong>Biblical Places</strong>, and add stones to <strong>Nehemiah’s Wall</strong>.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#FDF4E3] border border-[#EED7A8] self-start">
          <Trophy className="w-4 h-4 text-[#A66F1C]" />
          <span className="text-xs font-bold text-[#7D5112]">
            {currentMember.talents} Talents · {getBiblicalRank(currentMember.talents).current.name}
          </span>
        </div>
      </div>

      {/* Game Selector Tabs — smooth horizontal strip on phones, 5-col grid on tablet+ */}
      <div className="flex overflow-x-auto no-scrollbar sm:grid sm:grid-cols-5 gap-2 pb-1 -mx-1 px-1">
        {[
          { id: 'solomon' as GameTab, title: 'Scrolls of Solomon', sub: 'Book Trivia', emoji: '📜' },
          { id: 'jericho' as GameTab, title: 'Walls of Jericho', sub: '7-March Word', emoji: '🎺' },
          { id: 'whoami' as GameTab, title: 'Who Am I?', sub: '5-Clue Mystery', emoji: '🔍' },
          { id: 'emmaus' as GameTab, title: 'Road to Emmaus', sub: 'Icebreakers', emoji: '🧭' },
          { id: 'heroes' as GameTab, title: 'Hall of Heroes', sub: 'Hebrews 11 Board', emoji: '🏆' },
        ].map((tab) => {
          const active = activeGame === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveGame(tab.id)}
              className={`p-3 rounded-2xl border text-left cursor-pointer shrink-0 min-w-[138px] sm:min-w-0 ${
                active
                  ? 'bg-[#2F5D46] text-white border-[#2F5D46] shadow-sm'
                  : 'bg-white border-[#E7DFD2] hover:border-[#CFC0A7]'
              }`}
            >
              <div className="text-lg">{tab.emoji}</div>
              <div className={`text-xs font-bold mt-1 ${active ? 'text-white' : 'text-[#1F2421]'}`}>
                {tab.title}
              </div>
              <div className={`text-[11px] ${active ? 'text-white/80' : 'text-[#6B746E]'}`}>
                {tab.sub}
              </div>
            </button>
          );
        })}
      </div>

      {/* GAME 1: SCROLLS OF SOLOMON */}
      {activeGame === 'solomon' && (
        <div className="bethany-card p-6 sm:p-8 space-y-6">
          {solPhase === 'lobby' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#A66F1C]">
                    1 Kings 3 · Wisdom &amp; Scripture Challenge
                  </span>
                  <h2 className="text-2xl font-semibold text-[#1F2421] mt-0.5">
                    Scrolls of Solomon
                  </h2>
                  <p className="text-sm text-[#59615C] mt-1">
                    Pick a Bible Book scroll below! Use <strong>Aaron’s Rod</strong> (50/50),{' '}
                    <strong>Joshua’s Sun</strong> (Freeze Clock), and <strong>Solomon’s Insight</strong>{' '}
                    (Scripture Clue) to earn Talents and unlock <strong>Solomon’s Crown 👑</strong>.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {SOLOMON_DECKS.map((deck) => (
                  <button
                    key={deck.id}
                    onClick={() => startSolomon(deck.id)}
                    className="p-4 rounded-2xl bg-[#FAF7F2] hover:bg-[#FDF4E3] border border-[#E7DFD2] hover:border-[#C98A2B] text-left transition cursor-pointer group"
                  >
                    <div className="text-2xl mb-2">{deck.emoji}</div>
                    <div className="font-semibold text-base text-[#1F2421] group-hover:text-[#2F5D46]">
                      {deck.label}
                    </div>
                    <div className="text-xs text-[#6B746E] mt-0.5">{deck.bookTag}</div>
                    <div className="text-xs font-semibold text-[#2F5D46] mt-3">
                      Open 5-Question Scroll →
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {solPhase === 'playing' && solQuestions[solIdx] && (
            <div className="space-y-5 max-w-2xl mx-auto">
              {/* Top HUD */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFE8DC]">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-[#E8F1EC] text-[#2F5D46] text-xs font-bold">
                    Scroll {solIdx + 1} / {solQuestions.length}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-[#FDF4E3] text-[#9B6514] text-xs font-bold">
                    +{solTalents} Talents
                  </span>
                  {solStreak >= 2 && (
                    <span className="px-2.5 py-1 rounded-full bg-[#FCEEE9] text-[#C45D3E] text-xs font-bold">
                      🔥 {solStreak} Streak
                    </span>
                  )}
                </div>

                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono-code font-bold ${
                    solFrozen
                      ? 'bg-[#EAF3F7] text-[#2E6F8E]'
                      : solTimer <= 7
                        ? 'bg-[#FCEEE9] text-[#C45D3E]'
                        : 'bg-[#FAF7F2] text-[#1F2421]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {solFrozen ? 'SUN FROZEN ☀️' : `${solTimer}s`}
                </div>
              </div>

              {/* Biblical Lifelines */}
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={useAaronsRod}
                  disabled={!lifelines.rod || solSelectedOpt !== null}
                  className="px-3 py-1.5 rounded-xl bg-[#FDF4E3] hover:bg-[#F9E7C2] border border-[#EED7A8] text-xs font-semibold text-[#8E5B13] flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Wand2 className="w-3.5 h-3.5" /> Aaron’s Rod (50/50)
                </button>
                <button
                  onClick={useJoshuasSun}
                  disabled={!lifelines.sun || solSelectedOpt !== null}
                  className="px-3 py-1.5 rounded-xl bg-[#EAF3F7] hover:bg-[#D8EBF4] border border-[#C6DFEB] text-xs font-semibold text-[#245873] flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Sun className="w-3.5 h-3.5" /> Joshua’s Sun (Freeze)
                </button>
                <button
                  onClick={useSolomonsInsight}
                  disabled={!lifelines.insight || solSelectedOpt !== null}
                  className="px-3 py-1.5 rounded-xl bg-[#E8F1EC] hover:bg-[#D5E6DC] border border-[#C2DBCC] text-xs font-semibold text-[#234735] flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Lightbulb className="w-3.5 h-3.5" /> Solomon’s Insight (Hint)
                </button>
              </div>

              <h3 className="text-xl sm:text-2xl font-semibold text-[#1F2421] leading-snug">
                {solQuestions[solIdx].question}
              </h3>

              {solShowHint && (
                <div className="p-3.5 rounded-2xl bg-[#FDF4E3] border border-[#EED7A8] text-xs text-[#7D5112]">
                  <strong>👑 Solomon’s Insight:</strong> {solQuestions[solIdx].solomonHint}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {solQuestions[solIdx].options.map((opt, idx) => {
                  const hidden = solHiddenOpts.includes(idx);
                  const answered = solSelectedOpt !== null;
                  const isCorrect = idx === solQuestions[solIdx].correctIndex;
                  const isChosen = idx === solSelectedOpt;

                  let style =
                    'bg-white border-[#E7DFD2] hover:border-[#2F5D46] hover:bg-[#FAF7F2] text-[#1F2421]';
                  if (answered) {
                    if (isCorrect) style = 'bg-[#E8F1EC] border-[#2F5D46] text-[#1F2421] ring-2 ring-[#2F5D46]/20';
                    else if (isChosen) style = 'bg-[#FCEEE9] border-[#C45D3E] text-[#A8472B]';
                    else style = 'bg-[#FAF7F2] border-[#EFE8DC] text-[#848C87] opacity-65';
                  }

                  return (
                    <button
                      key={idx}
                      disabled={hidden || answered}
                      onClick={() => handleAnswerSolomon(idx)}
                      className={`p-4 rounded-2xl border text-left text-sm font-semibold transition cursor-pointer flex items-center justify-between gap-2 ${
                        hidden ? 'opacity-20 line-through cursor-not-allowed' : style
                      }`}
                    >
                      <span>{opt}</span>
                      {answered && isCorrect && <CheckCircle2 className="w-5 h-5 text-[#2F5D46] shrink-0" />}
                      {answered && isChosen && !isCorrect && (
                        <XCircle className="w-5 h-5 text-[#C45D3E] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {solSelectedOpt !== null && (
                <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E7DFD2] flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pop-in">
                  <div className="text-xs text-[#3E4641]">
                    <span className="font-bold text-[#2F5D46]">
                      {solSelectedOpt === solQuestions[solIdx].correctIndex
                        ? 'Well done, wise scholar!'
                        : solSelectedOpt === -1
                          ? 'Time ran out!'
                          : 'Close — keep growing in the Word!'}
                    </span>{' '}
                    · Scripture Reference:{' '}
                    <span className="font-mono-code font-bold text-[#A66F1C]">
                      {solQuestions[solIdx].reference}
                    </span>
                  </div>
                  <button
                    onClick={handleNextSolomon}
                    className="px-5 py-2.5 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    {solIdx + 1 < solQuestions.length ? 'Next Scroll →' : 'See Final Talents →'}
                  </button>
                </div>
              )}
            </div>
          )}

          {solPhase === 'done' && (
            <div className="text-center max-w-md mx-auto py-4 space-y-4 animate-pop-in">
              <div className="text-5xl">{solScore >= 4 ? '👑' : '📜'}</div>
              <h2 className="text-2xl font-semibold text-[#1F2421]">
                Scroll Completed — {solScore} / {solQuestions.length}!
              </h2>
              <p className="text-sm text-[#59615C]">
                You earned <strong className="text-[#A66F1C]">{solTalents} Talents</strong> and added
                new stones to Nehemiah’s Wall!
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <button
                  onClick={() => startSolomon(selectedDeck)}
                  className="px-5 py-2.5 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-sm font-semibold cursor-pointer"
                >
                  Play Again
                </button>
                <button
                  onClick={() => setSolPhase('lobby')}
                  className="px-4 py-2.5 rounded-xl border border-[#D8CCB8] bg-white text-sm font-semibold text-[#59615C] cursor-pointer"
                >
                  Pick Another Book
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* GAME 2: WALLS OF JERICHO */}
      {activeGame === 'jericho' && (
        <div className="bethany-card p-6 sm:p-8 space-y-6 max-w-3xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#C45D3E]">
                Joshua 6 · 7 Marches Word Challenge
              </span>
              <h2 className="text-2xl font-semibold text-[#1F2421]">Walls of Jericho</h2>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#FDF4E3] text-[#9B6514] text-xs font-bold">
              {currentJericho.category}
            </span>
          </div>

          {/* 7-Stone Visual Wall of Jericho */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#59615C]">
              <span>
                Marches Remaining:{' '}
                <strong className="text-[#C45D3E]">{jerMaxMarches - jerMarchesUsed}</strong> of 7
              </span>
              <span>🎺 Wrong guesses sound the Shofar &amp; chip the wall</span>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: 7 }).map((_, i) => {
                const cracked = i < jerMarchesUsed;
                return (
                  <div
                    key={i}
                    className={`h-9 rounded-xl border flex items-center justify-center text-xs font-bold transition-all ${
                      jerWon
                        ? 'bg-[#E8F1EC] border-[#2F5D46] text-[#2F5D46] translate-y-1'
                        : cracked
                          ? 'bg-[#FCEEE9] border-[#EFCBC0] text-[#C45D3E] opacity-55'
                          : 'bg-[#F3EDE2] border-[#D8CCB8] text-[#6B5A3E]'
                    }`}
                  >
                    {jerWon ? '✨' : cracked ? '🎺' : `M${i + 1}`}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Clue Banner */}
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E7DFD2] text-sm text-[#323A35] flex items-start gap-2.5">
            <BookOpen className="w-4 h-4 text-[#2F5D46] shrink-0 mt-0.5" />
            <div>
              <strong>Scroll Clue:</strong> {currentJericho.clue}
            </div>
          </div>

          {/* Word Tiles */}
          <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2 py-2">
            {currentJericho.word.split('').map((ch, idx) => {
              const revealed = jerGuessed.includes(ch) || jerLost;
              const isLongWord = currentJericho.word.length >= 9;
              return (
                <div
                  key={idx}
                  className={`${
                    isLongWord
                      ? 'w-7 h-10 sm:w-11 sm:h-13 text-base sm:text-2xl'
                      : 'w-9 h-11 sm:w-12 sm:h-14 text-lg sm:text-2xl'
                  } rounded-xl border-2 flex items-center justify-center font-bold font-serif-display transition ${
                    jerWon
                      ? 'bg-[#E8F1EC] border-[#2F5D46] text-[#2F5D46]'
                      : jerLost && !jerGuessed.includes(ch)
                        ? 'bg-[#FCEEE9] border-[#C45D3E] text-[#C45D3E]'
                        : revealed
                          ? 'bg-white border-[#C98A2B] text-[#1F2421]'
                          : 'bg-[#FAF7F2] border-[#D8CCB8] text-transparent'
                  }`}
                >
                  {revealed ? ch : '_'}
                </div>
              );
            })}
          </div>

          {/* Win / Loss Fact Card */}
          {(jerWon || jerLost) ? (
            <div
              className={`p-5 rounded-2xl border space-y-3 text-center animate-pop-in ${
                jerWon
                  ? 'bg-[#E8F1EC] border-[#2F5D46]/40'
                  : 'bg-[#FCEEE9] border-[#EFCBC0]'
              }`}
            >
              <h3 className="text-xl font-bold text-[#1F2421]">
                {jerWon
                  ? `🎺 The Walls Tumbled! It was ${currentJericho.word}!`
                  : `The 7 Marches Ended — The word was ${currentJericho.word}`}
              </h3>
              <p className="text-xs sm:text-sm text-[#3E4641] max-w-lg mx-auto">
                {currentJericho.fact}{' '}
                <span className="font-mono-code font-bold text-[#2F5D46]">
                  ({currentJericho.reference})
                </span>
              </p>
              <button
                onClick={nextJerichoWord}
                className="px-5 py-2.5 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Next Biblical Word →
              </button>
            </div>
          ) : (
            <>
              {/* Rahab's Scarlet Cord Lifeline */}
              <div className="flex justify-center">
                <button
                  onClick={useRahabCord}
                  disabled={jerRahabUsed}
                  className="px-4 py-2 rounded-xl bg-[#FCEEE9] hover:bg-[#F8DFD6] border border-[#EFCBC0] text-xs font-semibold text-[#A8472B] cursor-pointer disabled:opacity-45"
                >
                  🧵 Use Rahab’s Scarlet Cord (Reveal 1 Free Letter)
                </button>
              </div>

              {/* On-Screen Keyboard — 7-col touch grid on mobile, centered flex on desktop */}
              <div className="grid grid-cols-7 sm:flex sm:flex-wrap sm:justify-center gap-1.5">
                {ALPHABET.map((letter) => {
                  const used = jerGuessed.includes(letter);
                  const hit = used && currentJericho.word.includes(letter);
                  const miss = used && !currentJericho.word.includes(letter);
                  return (
                    <button
                      key={letter}
                      disabled={used}
                      onClick={() => guessJerichoLetter(letter)}
                      className={`h-11 sm:w-10 sm:h-11 rounded-xl text-sm font-bold border transition cursor-pointer ${
                        hit
                          ? 'bg-[#2F5D46] border-[#2F5D46] text-white'
                          : miss
                            ? 'bg-[#F3EDE2] border-[#E7DFD2] text-[#B0B6B2] line-through'
                            : 'bg-white border-[#D8CCB8] text-[#1F2421] hover:border-[#2F5D46] hover:bg-[#FAF7F2] active:scale-95'
                      }`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* GAME 3: WHO AM I? UPPER ROOM MYSTERY */}
      {activeGame === 'whoami' && (
        <div className="bethany-card p-6 sm:p-8 space-y-5 max-w-2xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#2E6F8E]">
                5-Clue Deduction · Upper Room Mystery
              </span>
              <h2 className="text-2xl font-semibold text-[#1F2421]">Who Am I in Scripture?</h2>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-[#EAF3F7] text-[#245873] text-xs font-bold">
              Reward Now: {currentTier.pts} Talents ({currentTier.label})
            </div>
          </div>

          {/* Progressive Clues */}
          <div className="space-y-2.5">
            {currentMystery.clues.slice(0, whoCluesShown).map((clue, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E7DFD2] flex items-start gap-3 animate-pop-in"
              >
                <span className="w-7 h-7 rounded-full bg-[#2E6F8E] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <p className="text-sm text-[#1F2421] leading-relaxed italic">“{clue}”</p>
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
                      className={`p-3.5 rounded-2xl border text-sm font-semibold transition cursor-pointer ${
                        wrong
                          ? 'bg-[#FCEEE9] border-[#EFCBC0] text-[#A8472B] line-through opacity-60'
                          : 'bg-white border-[#D8CCB8] hover:border-[#2F5D46] hover:bg-[#E8F1EC]/50 text-[#1F2421]'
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
                    onClick={() => setWhoCluesShown((c) => Math.min(5, c + 1))}
                    className="text-xs font-semibold text-[#2E6F8E] hover:underline cursor-pointer"
                  >
                    Need another clue? Reveal Clue #{whoCluesShown + 1} (for{' '}
                    {CLUE_TIER_NAMES[whoCluesShown].pts} Talents)
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="p-5 rounded-2xl bg-[#E8F1EC] border border-[#2F5D46]/35 space-y-3 text-center animate-pop-in">
              <h3 className="text-xl font-bold text-[#1F2421]">
                {whoResult === 'won'
                  ? `🎉 ${currentTier.label}! It is ${currentMystery.answer}!`
                  : `Mystery Revealed: ${currentMystery.answer}`}
              </h3>
              <p className="text-xs sm:text-sm text-[#3E4641]">
                {currentMystery.bio}{' '}
                <span className="font-mono-code font-bold text-[#2F5D46]">
                  ({currentMystery.reference})
                </span>
              </p>
              <button
                onClick={nextMystery}
                className="px-5 py-2.5 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-xs font-semibold cursor-pointer"
              >
                Next Bible Character Mystery →
              </button>
            </div>
          )}
        </div>
      )}

      {/* GAME 4: ROAD TO EMMAUS (FELLOWSHIP ICEBREAKER SPINNER) */}
      {activeGame === 'emmaus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bethany-card p-6 sm:p-7 space-y-5">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#2F5D46]">
                Luke 24 · Walk &amp; Talk Church Icebreaker
              </span>
              <h2 className="text-2xl font-semibold text-[#1F2421] mt-0.5">
                Road to Emmaus — Compass of Israel
              </h2>
              <p className="text-xs sm:text-sm text-[#59615C] mt-1">
                Spin the compass at your Sunday table or share your answer directly to the church
                feed so everyone can laugh and vibe together!
              </p>
            </div>

            {/* 4 Biblical Place Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(Object.keys(EMMAUS_PLACES) as (keyof typeof EMMAUS_PLACES)[]).map((key) => {
                const p = EMMAUS_PLACES[key];
                const isSelected = emmausPrompt.place === key;
                return (
                  <button
                    key={key}
                    onClick={() => spinEmmaus(key)}
                    className={`p-3 rounded-2xl border text-center transition cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-offset-1 shadow-xs'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      backgroundColor: p.bg,
                      borderColor: isSelected ? p.color : '#E7DFD2',
                    }}
                  >
                    <div className="text-xl">{p.emoji}</div>
                    <div className="text-xs font-bold mt-1" style={{ color: p.color }}>
                      {p.name}
                    </div>
                    <div className="text-[10px] text-[#59615C]">{p.vibe}</div>
                  </button>
                );
              })}
            </div>

            {/* Prompt Card */}
            <div
              className={`parchment-scroll rounded-3xl p-6 sm:p-7 text-center space-y-3 transition ${
                emmausSpinning ? 'scale-[0.98] opacity-80' : 'scale-100'
              }`}
            >
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: EMMAUS_PLACES[emmausPrompt.place].color }}
              >
                {EMMAUS_PLACES[emmausPrompt.place].emoji} {emmausPrompt.placeName} ·{' '}
                {emmausPrompt.vibe}
              </span>
              <p className="text-lg sm:text-xl font-serif-display font-semibold text-[#1F2421] leading-relaxed">
                “{emmausPrompt.prompt}”
              </p>
              <div className="text-xs font-mono-code text-[#8E5B13]">📖 {emmausPrompt.verse}</div>
            </div>

            <button
              onClick={() => spinEmmaus()}
              disabled={emmausSpinning}
              className="w-full py-3 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition shadow-xs"
            >
              <Compass className={`w-4 h-4 ${emmausSpinning ? 'animate-spin' : ''}`} />
              {emmausSpinning ? 'Spinning the Compass...' : 'Spin Random Place & Prompt'}
            </button>
          </div>

          {/* Right: Share to Upper Room */}
          <form onSubmit={shareEmmausToCommunity} className="lg:col-span-5 bethany-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#C98A2B]" />
              <div>
                <h3 className="text-base font-semibold">Share Your Answer with the Church!</h3>
                <p className="text-xs text-[#6B746E]">
                  Posts straight into #galilee-lounge and earns +20 Talents!
                </p>
              </div>
            </div>

            <textarea
              rows={4}
              value={emmausAnswer}
              onChange={(e) => setEmmausAnswer(e.target.value)}
              placeholder="Write your funny story, memory, or answer here..."
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] focus:bg-white border border-[#E7DFD2] focus:border-[#2F5D46] rounded-2xl text-sm focus:outline-none"
            />

            <button
              type="submit"
              disabled={emmausPosting || !emmausAnswer.trim()}
              className="w-full py-2.5 rounded-xl bg-[#C98A2B] hover:bg-[#A66F1C] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {emmausPosting ? 'Sharing...' : 'Post Answer to Galilee Lounge (+20 Talents)'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: HALL OF HEROES (HEBREWS 11 LEADERBOARD) + SUB-UNION CUP */}
      {activeGame === 'heroes' && (
        <div className="space-y-6">
          {/* Sub-Union Cup (GHAMSU vs EPSU vs ZISAM vs Associates) */}
          <div className="bethany-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#C98A2B]" />
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-[#1F2421]">
                    Protestant Union — Sub-Union Cup Standings
                  </h2>
                  <p className="text-xs text-[#6B746E]">
                    Every game you play adds Talents to your sub-union’s campus tally!
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#FDF4E3] text-[#9B6514]">
                🏆 Leading: {subUnionCup[0]?.meta.name}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {subUnionCup.map((entry, idx) => {
                const pct = Math.max(12, Math.round((entry.totalTalents / topUnionTalents) * 100));
                const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '#4';
                return (
                  <div
                    key={entry.meta.id}
                    className="p-4 rounded-2xl border space-y-2.5"
                    style={{
                      backgroundColor: entry.meta.softBg,
                      borderColor: entry.meta.border,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold">{medal}</span>
                        <UnionBadge union={entry.meta.id} size="sm" showSwatches />
                      </div>
                      <span className="font-mono-code text-sm font-extrabold text-[#1F2421]">
                        {entry.totalTalents}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-white/90 overflow-hidden border border-black/8">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{ width: `${pct}%`, background: entry.meta.barFill }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#59615C]">
                      <span>{entry.count} members</span>
                      <span>Avg {entry.avgTalents} / person</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Individual Leaderboard */}
            <div className="lg:col-span-7 bethany-card p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-[#C98A2B]" />
                  <div>
                    <h2 className="text-xl font-bold text-[#1F2421]">
                      Hall of Heroes — Hebrews 11
                    </h2>
                    <p className="text-xs text-[#6B746E]">
                      Individual rankings by Talents earned from games, prayers, and fellowship!
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {sortedHeroes.map((m, idx) => {
                  const rank = getBiblicalRank(m.talents);
                  const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                  return (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-2xl border flex items-center gap-3 ${
                        m.id === currentMember.id
                          ? 'bg-[#E8F1EC]/70 border-[#2F5D46]'
                          : 'bg-[#FAF7F2] border-[#EFE8DC]'
                      }`}
                    >
                      <div className="w-8 text-center font-bold text-sm text-[#9B6514]">{medal}</div>
                      <Avatar name={m.name} color={m.avatarColor} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-sm text-[#1F2421] truncate">
                            {m.name}
                          </span>
                          <UnionBadge union={m.union} size="xs" />
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white shrink-0"
                            style={{ backgroundColor: rank.current.color }}
                          >
                            {rank.current.name}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {m.badges.map((bId) => {
                            const b = CHARACTER_BADGES[bId];
                            return b ? (
                              <span key={bId} title={`${b.title}: ${b.description}`} className="text-xs">
                                {b.emoji}
                              </span>
                            ) : null;
                          })}
                          <span className="text-[11px] text-[#6B746E]">
                            · {m.gamesPlayed} games · {m.prayersOffered} prayers
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono-code font-bold text-base text-[#2F5D46]">
                          {m.talents}
                        </div>
                        <div className="text-[10px] text-[#848C87]">Talents</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Biblical Place Ladder + Character Badges Guide + Recent Feed */}
            <div className="lg:col-span-5 space-y-5">
              <div className="bethany-card p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1F2421]">
                  <Award className="w-4 h-4 text-[#C98A2B]" />
                  Biblical Place Rank Ladder
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {BIBLICAL_RANKS.map((r) => (
                    <div
                      key={r.name}
                      className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-[#FAF7F2]"
                    >
                      <span className="font-semibold" style={{ color: r.color }}>
                        {r.name}{' '}
                        <span className="font-normal text-[#6B746E]">— {r.subtitle}</span>
                      </span>
                      <span className="font-mono-code text-[11px] font-bold text-[#59615C]">
                        {r.minTalents}+ Talents
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bethany-card p-5 space-y-3">
                <div className="text-sm font-semibold text-[#1F2421]">
                  Unlockable Bible Character Badges
                </div>
                <div className="space-y-2">
                  {Object.values(CHARACTER_BADGES).map((b) => {
                    const unlocked = currentMember.badges.includes(b.id);
                    return (
                      <div
                        key={b.id}
                        className={`p-2.5 rounded-xl border flex items-center gap-2.5 text-xs ${
                          unlocked
                            ? 'bg-white border-[#C8DED1]'
                            : 'bg-[#FAF7F2] border-[#EFE8DC] opacity-65'
                        }`}
                      >
                        <span className="text-lg">{b.emoji}</span>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-[#1F2421]">{b.title}</div>
                          <div className="text-[11px] text-[#6B746E]">{b.description}</div>
                        </div>
                        {unlocked && (
                          <span className="text-[10px] font-bold text-[#2F5D46] shrink-0">✓ Earned</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {state.gameHistory.length > 0 && (
                <div className="bethany-card p-5 space-y-2.5">
                  <div className="text-sm font-semibold text-[#1F2421]">Recent Victories</div>
                  {state.gameHistory.slice(0, 6).map((h) => (
                    <div key={h.id} className="text-xs text-[#59615C] flex justify-between gap-2">
                      <span>
                        <strong className="text-[#1F2421]">{h.memberName}</strong> · {h.detail}
                      </span>
                      <span className="font-mono-code font-bold text-[#A66F1C] shrink-0">
                        +{h.talentsEarned}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
