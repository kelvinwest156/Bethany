import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Play, Check, SkipForward, RotateCcw, Clock } from 'lucide-react';
import { HEADS_UP_CARDS, PARTY_DECKS, type PartyCard } from '../../data/bibleContent';
import { gameSound } from '../../utils/sound';

interface UpperRoomHeadsUpProps {
  onComplete: (talents: number, detail: string) => void;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const UpperRoomHeadsUp: React.FC<UpperRoomHeadsUpProps> = ({ onComplete }) => {
  const [mode, setMode] = useState<'taboo' | 'headsup'>('taboo');
  const [deckId, setDeckId] = useState<string>('all');
  const [phase, setPhase] = useState<'setup' | 'playing' | 'done'>('setup');
  const [cards, setCards] = useState<PartyCard[]>([]);
  const [idx, setIdx] = useState(0);
  const [seconds, setSeconds] = useState(60);
  const [results, setResults] = useState<{ card: PartyCard; gotIt: boolean }[]>([]);

  function startRound() {
    const pool =
      deckId === 'all' ? HEADS_UP_CARDS : HEADS_UP_CARDS.filter((c) => c.deck === deckId);
    setCards(shuffle(pool));
    setIdx(0);
    setSeconds(60);
    setResults([]);
    setPhase('playing');
    gameSound.pinDrop();
  }

  useEffect(() => {
    if (phase !== 'playing') return;
    if (seconds <= 0) {
      setPhase('done');
      const solved = results.filter((r) => r.gotIt).length;
      if (solved >= 4) {
        gameSound.victory();
        confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
      } else {
        gameSound.shofar();
      }
      const pts = Math.max(15, solved * 15);
      onComplete(pts, `Upper Room Party (${mode === 'taboo' ? 'Taboo' : 'Heads-Up'}) — ${solved} solved!`);
      return;
    }
    if (seconds <= 5) gameSound.tick();
    const id = window.setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [phase, seconds, results, mode, onComplete]);

  function handleAction(gotIt: boolean) {
    const current = cards[idx];
    if (!current) return;
    if (gotIt) gameSound.correct();
    else gameSound.tap();

    const nextResults = [...results, { card: current, gotIt }];
    setResults(nextResults);

    if (idx + 1 >= cards.length) {
      setPhase('done');
      const solved = nextResults.filter((r) => r.gotIt).length;
      gameSound.victory();
      confetti({ particleCount: 80, spread: 75, origin: { y: 0.6 } });
      onComplete(Math.max(15, solved * 15), `Upper Room Party — ${solved} solved!`);
    } else {
      setIdx((i) => i + 1);
    }
  }

  if (phase === 'setup') {
    return (
      <div className="min-card p-6 sm:p-8 max-w-xl mx-auto space-y-6 animate-enter">
        <div className="space-y-3">
          <div className="micro-label">Party Style (1 Phone Per Table)</div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => setMode('taboo')}
              className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                mode === 'taboo'
                  ? 'bg-[#111315] text-white border-[#111315]'
                  : 'bg-[#F7F6F2] border-transparent text-[#111315]'
              }`}
            >
              <div className="text-sm font-bold">🚫 Taboo</div>
              <div className={`text-[11px] mt-0.5 ${mode === 'taboo' ? 'text-white/75' : 'text-[#6E7178]'}`}>
                Describe without 3 forbidden words
              </div>
            </button>
            <button
              onClick={() => setMode('headsup')}
              className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                mode === 'headsup'
                  ? 'bg-[#111315] text-white border-[#111315]'
                  : 'bg-[#F7F6F2] border-transparent text-[#111315]'
              }`}
            >
              <div className="text-sm font-bold">🙌 Heads-Up</div>
              <div className={`text-[11px] mt-0.5 ${mode === 'headsup' ? 'text-white/75' : 'text-[#6E7178]'}`}>
                Hold phone up · Friends act or clue!
              </div>
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="micro-label">Card Deck</div>
          <div className="flex flex-wrap gap-1.5">
            {PARTY_DECKS.map((d) => (
              <button
                key={d.id}
                onClick={() => setDeckId(d.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition ${
                  deckId === d.id ? 'bg-[#1F4B38] text-white' : 'bg-[#F7F6F2] text-[#52525B]'
                }`}
              >
                {d.emoji} {d.label}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={startRound}
          className="w-full py-3.5 rounded-full bg-[#111315] hover:bg-[#27272A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4" /> Start 60-Second Round
        </button>
      </div>
    );
  }

  if (phase === 'playing' && cards[idx]) {
    const card = cards[idx];
    const solvedCount = results.filter((r) => r.gotIt).length;
    return (
      <div className="max-w-xl mx-auto space-y-5 animate-enter">
        <div className="flex items-center justify-between px-1">
          <span className="px-3 py-1 rounded-full bg-[#E8F1EC] text-[#1F4B38] font-mono-code text-xs font-bold">
            ✓ {solvedCount}
          </span>
          <span
            className={`px-3.5 py-1.5 rounded-full font-mono-code text-sm font-extrabold inline-flex items-center gap-1.5 ${
              seconds <= 10 ? 'bg-[#FEF2F2] text-[#B9382C] animate-pulse' : 'bg-white text-[#111315]'
            }`}
          >
            <Clock className="w-4 h-4" /> {seconds}s
          </span>
        </div>

        {/* Giant High-Contrast Party Card */}
        <div className="scroll-surface rounded-[32px] p-8 sm:p-12 text-center space-y-6">
          <div className="micro-label">{card.reference}</div>
          <div className="text-4xl sm:text-5xl font-extrabold text-[#111315] tracking-tight break-words">
            {card.word}
          </div>

          {mode === 'taboo' ? (
            <div className="space-y-2 pt-2">
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#B9382C]">
                Do Not Say
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {card.taboo.map((word) => (
                  <span
                    key={word}
                    className="px-3.5 py-1.5 rounded-full bg-[#FEF2F2] text-[#991B1B] text-sm font-bold"
                  >
                    {word}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#6E7178]">Hold toward your table — don’t peek!</p>
          )}
        </div>

        {/* Giant Thumb Pads */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => handleAction(false)}
            className="py-5 rounded-3xl bg-white hover:bg-[#EFECE6] border border-black/[0.08] text-[#52525B] text-base font-bold inline-flex items-center justify-center gap-2 active:scale-95 transition cursor-pointer"
          >
            <SkipForward className="w-5 h-5" /> Pass
          </button>
          <button
            onClick={() => handleAction(true)}
            className="py-5 rounded-3xl bg-[#1F4B38] hover:bg-[#173A2B] text-white text-base font-bold inline-flex items-center justify-center gap-2 active:scale-95 transition cursor-pointer shadow-sm"
          >
            <Check className="w-5 h-5" /> Got It!
          </button>
        </div>
      </div>
    );
  }

  const solved = results.filter((r) => r.gotIt).length;
  return (
    <div className="min-card p-6 sm:p-8 max-w-xl mx-auto text-center space-y-5 animate-enter">
      <div className="text-4xl">🙌</div>
      <div>
        <div className="micro-label">Time’s Up!</div>
        <h2 className="text-2xl font-bold text-[#111315] mt-1">{solved} Cards Solved</h2>
        <p className="text-xs text-[#6E7178]">+{Math.max(15, solved * 15)} Talents earned</p>
      </div>

      <div className="flex flex-wrap justify-center gap-1.5 max-h-44 overflow-y-auto">
        {results.map((r, i) => (
          <span
            key={i}
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              r.gotIt ? 'bg-[#E8F1EC] text-[#1F4B38]' : 'bg-[#F7F6F2] text-[#8A8E96] line-through'
            }`}
          >
            {r.gotIt ? '✓ ' : ''}
            {r.card.word}
          </span>
        ))}
      </div>

      <div className="flex justify-center gap-2">
        <button
          onClick={startRound}
          className="px-6 py-3 rounded-full bg-[#111315] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Play Next Player
        </button>
        <button
          onClick={() => setPhase('setup')}
          className="px-4 py-3 rounded-full bg-[#F7F6F2] text-xs font-semibold cursor-pointer"
        >
          Switch Mode
        </button>
      </div>
    </div>
  );
};
