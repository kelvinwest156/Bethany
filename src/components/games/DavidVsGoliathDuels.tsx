import React, { useState, useRef } from 'react';
import confetti from 'canvas-confetti';
import { Swords, Trophy, Plus, CheckCircle2, XCircle, Clock } from 'lucide-react';
import type { AppState, DuelChallenge, Member, SubUnionId } from '../../types';
import { api } from '../../api';
import { SOLOMON_QUESTIONS, type TriviaQuestion } from '../../data/bibleContent';
import { SUB_UNION_LIST } from '../../data/unions';
import { gameSound } from '../../utils/sound';
import { Avatar } from '../Avatar';
import { UnionBadge } from '../UnionBadge';
import { Modal } from '../Modal';

interface DavidVsGoliathDuelsProps {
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

export const DavidVsGoliathDuels: React.FC<DavidVsGoliathDuelsProps> = ({
  state,
  currentMember,
  onStateUpdate,
  onToast,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [unionFilter, setUnionFilter] = useState<'ALL' | SubUnionId>('ALL');

  // Active duel gameplay state
  const [playingMode, setPlayingMode] = useState<
    | null
    | { type: 'new'; opponent: Member; questions: TriviaQuestion[] }
    | { type: 'accept'; duel: DuelChallenge; questions: TriviaQuestion[] }
  >(null);
  const [qIdx, setQIdx] = useState(0);
  const [chosenOpt, setChosenOpt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const startTimeRef = useRef<number>(Date.now());
  const [submitting, setSubmitting] = useState(false);

  const incoming = (state.duels || []).filter(
    (d) => d.status === 'pending' && d.opponentId === currentMember.id
  );
  const outgoing = (state.duels || []).filter(
    (d) => d.status === 'pending' && d.challengerId === currentMember.id
  );
  const completed = (state.duels || []).filter((d) => d.status === 'completed');

  const potentialOpponents = state.members.filter(
    (m) => m.id !== currentMember.id && (unionFilter === 'ALL' || m.union === unionFilter)
  );

  function startNewChallenge(opponent: Member) {
    const picked = shuffle(SOLOMON_QUESTIONS).slice(0, 5);
    setPickerOpen(false);
    setPlayingMode({ type: 'new', opponent, questions: picked });
    setQIdx(0);
    setChosenOpt(null);
    setScore(0);
    startTimeRef.current = Date.now();
    gameSound.pinDrop();
  }

  function startAcceptDuel(duel: DuelChallenge) {
    const qMap = new Map(SOLOMON_QUESTIONS.map((q) => [q.id, q]));
    const qs = duel.questionIds
      .map((id) => qMap.get(id))
      .filter((q): q is TriviaQuestion => Boolean(q));
    const finalQs = qs.length >= 5 ? qs : shuffle(SOLOMON_QUESTIONS).slice(0, 5);
    setPlayingMode({ type: 'accept', duel, questions: finalQs });
    setQIdx(0);
    setChosenOpt(null);
    setScore(0);
    startTimeRef.current = Date.now();
    gameSound.pinDrop();
  }

  async function handleSelectOption(optIdx: number) {
    if (!playingMode || chosenOpt !== null) return;
    const currentQ = playingMode.questions[qIdx];
    const correct = optIdx === currentQ.correctIndex;
    const nextScore = correct ? score + 1 : score;
    setChosenOpt(optIdx);
    setScore(nextScore);
    if (correct) gameSound.correct();
    else gameSound.wrong();

    window.setTimeout(async () => {
      if (qIdx + 1 < playingMode.questions.length) {
        setQIdx((i) => i + 1);
        setChosenOpt(null);
      } else {
        const elapsedMs = Math.max(1000, Date.now() - startTimeRef.current);
        setSubmitting(true);
        try {
          if (playingMode.type === 'new') {
            const res = await api.createDuel({
              challengerId: currentMember.id,
              opponentId: playingMode.opponent.id,
              questionIds: playingMode.questions.map((q) => q.id),
              challengerScore: nextScore,
              challengerTimeMs: elapsedMs,
            });
            onStateUpdate(res.state);
            gameSound.victory();
            onToast(
              `Challenge sent to ${playingMode.opponent.name}! You set ${nextScore}/5 to beat.`
            );
          } else {
            const res = await api.completeDuel(playingMode.duel.id, {
              opponentId: currentMember.id,
              opponentScore: nextScore,
              opponentTimeMs: elapsedMs,
            });
            onStateUpdate(res.state);
            if (res.winnerId === currentMember.id) {
              gameSound.victory();
              confetti({ particleCount: 95, spread: 80, origin: { y: 0.55 } });
              onToast(`🪨 Victory! You defeated ${playingMode.duel.challengerName} (+55 Talents)!`);
            } else if (res.winnerId === 'tie') {
              onToast('Dead heat tie! (+25 Talents each)');
            } else {
              onToast(`${playingMode.duel.challengerName} won this round (+15 Talents for playing)!`);
            }
          }
        } catch (err) {
          onToast(err instanceof Error ? err.message : 'Could not save duel.');
        } finally {
          setSubmitting(false);
          setPlayingMode(null);
        }
      }
    }, 650);
  }

  // ---------- ACTIVE 5-QUESTION DUEL STAGE ----------
  if (playingMode) {
    const q = playingMode.questions[qIdx];
    const opponentName =
      playingMode.type === 'new' ? playingMode.opponent.name : playingMode.duel.challengerName;
    const targetScore =
      playingMode.type === 'accept' ? `${playingMode.duel.challengerScore}/5 to beat` : 'Setting score';

    return (
      <div className="min-card p-6 sm:p-8 max-w-2xl mx-auto space-y-6 animate-enter">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#111315]">
            <Swords className="w-4 h-4 text-[#C68728]" /> vs. {opponentName}
          </span>
          <span className="font-mono-code font-bold text-[#6E7178]">
            Q{qIdx + 1}/5 · {targetScore}
          </span>
        </div>

        <h3 className="text-xl font-bold text-[#111315] leading-snug">{q.question}</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {q.options.map((opt, idx) => {
            const answered = chosenOpt !== null;
            const isCorrect = idx === q.correctIndex;
            const isPicked = idx === chosenOpt;
            let cls = 'bg-[#F7F6F2] hover:bg-[#EFECE6] border-transparent';
            if (answered) {
              if (isCorrect) cls = 'bg-[#E8F1EC] border-[#1F4B38]';
              else if (isPicked) cls = 'bg-[#FEF2F2] border-[#B9382C]';
              else cls = 'bg-[#F7F6F2] opacity-40';
            }
            return (
              <button
                key={idx}
                disabled={answered || submitting}
                onClick={() => handleSelectOption(idx)}
                className={`p-4 rounded-2xl border text-left text-sm font-semibold flex items-center justify-between gap-2 transition cursor-pointer ${cls}`}
              >
                <span>{opt}</span>
                {answered && isCorrect && <CheckCircle2 className="w-4 h-4 text-[#1F4B38]" />}
                {answered && isPicked && !isCorrect && <XCircle className="w-4 h-4 text-[#B9382C]" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------- DUELS HUB ----------
  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-enter">
      {/* Primary CTA */}
      <div className="min-card p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#FEF3C7] text-[#92400E] flex items-center justify-center">
            <Swords className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-[#111315]">1v1 Scripture Duel</div>
            <div className="text-xs text-[#6E7178]">Same 5 questions · Winner earns +55 Talents</div>
          </div>
        </div>
        <button
          onClick={() => setPickerOpen(true)}
          className="px-4 py-2.5 rounded-full bg-[#111315] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> Challenge
        </button>
      </div>

      {/* Incoming Challenges */}
      {incoming.length > 0 && (
        <div className="space-y-2.5">
          <div className="micro-label">Waiting For You ({incoming.length})</div>
          {incoming.map((d) => (
            <div
              key={d.id}
              className="min-card p-4 flex items-center justify-between gap-3 border-[#C68728]/35"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={d.challengerName} color={d.challengerColor} size="sm" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-[#111315] truncate">
                      {d.challengerName}
                    </span>
                    <UnionBadge union={d.challengerUnion} size="xs" />
                  </div>
                  <div className="text-xs text-[#6E7178] font-mono-code">
                    Beat {d.challengerScore}/5 · {(d.challengerTimeMs / 1000).toFixed(1)}s
                  </div>
                </div>
              </div>
              <button
                onClick={() => startAcceptDuel(d)}
                className="px-4 py-2 rounded-full bg-[#1F4B38] hover:bg-[#173A2B] text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                Accept ⚔️
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Outgoing Pending */}
      {outgoing.length > 0 && (
        <div className="space-y-2.5">
          <div className="micro-label">Sent Challenges</div>
          {outgoing.map((d) => (
            <div key={d.id} className="min-card p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar name={d.opponentName} color={d.opponentColor} size="xs" />
                <span className="text-xs font-semibold text-[#111315] truncate">
                  vs. {d.opponentName}
                </span>
                <UnionBadge union={d.opponentUnion} size="xs" />
              </div>
              <span className="text-xs font-mono-code text-[#6E7178] inline-flex items-center gap-1 shrink-0">
                <Clock className="w-3 h-3" /> Your score: {d.challengerScore}/5
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Completed Duels */}
      {completed.length > 0 && (
        <div className="space-y-2.5">
          <div className="micro-label">Recent Results</div>
          {completed.slice(0, 6).map((d) => {
            const cWon = d.winnerId === d.challengerId;
            const oWon = d.winnerId === d.opponentId;
            return (
              <div key={d.id} className="min-card p-4 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  {cWon && <Trophy className="w-3.5 h-3.5 text-[#C68728] shrink-0" />}
                  <span className={`truncate ${cWon ? 'font-bold' : 'text-[#6E7178]'}`}>
                    {d.challengerName}
                  </span>
                </div>
                <span className="font-mono-code font-bold px-2.5 py-0.5 rounded-full bg-[#F7F6F2] shrink-0">
                  {d.challengerScore} – {d.opponentScore}
                </span>
                <div className="flex items-center gap-1.5 min-w-0 justify-end">
                  <span className={`truncate ${oWon ? 'font-bold' : 'text-[#6E7178]'}`}>
                    {d.opponentName}
                  </span>
                  {oWon && <Trophy className="w-3.5 h-3.5 text-[#C68728] shrink-0" />}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Opponent Picker Modal */}
      <Modal
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Pick an Opponent"
        subtitle="Challenge a friend or rival sub-union"
        size="md"
      >
        <div className="space-y-4">
          <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-0.5">
            <button
              onClick={() => setUnionFilter('ALL')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${
                unionFilter === 'ALL' ? 'bg-[#111315] text-white' : 'bg-[#F7F6F2] text-[#6E7178]'
              }`}
            >
              All
            </button>
            {SUB_UNION_LIST.map((u) => (
              <button
                key={u.id}
                onClick={() => setUnionFilter(u.id)}
                className="px-3 py-1.5 rounded-full text-xs font-bold shrink-0 cursor-pointer border"
                style={{
                  backgroundColor: u.badgeBg,
                  color: u.badgeText,
                  borderColor: u.badgeRing,
                }}
              >
                {u.name}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {potentialOpponents.map((m) => (
              <button
                key={m.id}
                onClick={() => startNewChallenge(m)}
                className="w-full p-3 rounded-2xl bg-[#F7F6F2] hover:bg-[#EFECE6] flex items-center justify-between gap-2 transition cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={m.name} color={m.avatarColor} size="xs" />
                  <span className="text-xs font-bold text-[#111315] truncate">{m.name}</span>
                  <UnionBadge union={m.union} size="xs" />
                </div>
                <span className="text-xs font-semibold text-[#1F4B38] shrink-0">Duel →</span>
              </button>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
};
