import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  Gift,
  Sparkles,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  Shield,
  Shuffle,
  RotateCcw,
  Send,
  BookOpen,
  PartyPopper,
  Users,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  AlertTriangle,
  SlidersHorizontal,
} from 'lucide-react';
import type { AppState, Member, MyScrollResponse } from '../types';
import { api } from '../api';
import { BETHLEHEM_LEFT_RIGHT_STORY } from '../data/bibleContent';
import { SUB_UNION_LIST } from '../data/unions';
import { Avatar } from './Avatar';
import { AvatarStack } from './AvatarStack';
import { PinPromptModal } from './PinPromptModal';
import { UnionBadge } from './UnionBadge';
import { Modal } from './Modal';

interface MagisDrawViewProps {
  state: AppState;
  currentMember: Member;
  selectedEventId: string | null;
  organizerPin: string;
  onUnlockOrganizer: (pin: string) => void;
  onSelectEvent: (id: string) => void;
  onOpenCreateEvent: () => void;
  onStateUpdate: (state: AppState) => void;
  onToast: (msg: string) => void;
}

export const MagisDrawView: React.FC<MagisDrawViewProps> = ({
  state,
  currentMember,
  selectedEventId,
  organizerPin,
  onUnlockOrganizer,
  onSelectEvent,
  onOpenCreateEvent,
  onStateUpdate,
  onToast,
}) => {
  const exchangeEvents = state.events.filter((e) => e.giftExchange);
  const activeEvent =
    exchangeEvents.find((e) => e.id === selectedEventId) || exchangeEvents[0] || null;
  const gx = activeEvent?.giftExchange || null;

  // Modal controls (keeps main canvas clean & single-focus!)
  const [wishlistModalOpen, setWishlistModalOpen] = useState(false);
  const [rosterModalOpen, setRosterModalOpen] = useState(false);
  const [controlsModalOpen, setControlsModalOpen] = useState(false);
  const [whisperModalOpen, setWhisperModalOpen] = useState(false);
  const [storyModalOpen, setStoryModalOpen] = useState(false);

  // Wishlist state
  const myParticipant = gx?.participants.find((p) => p.memberId === currentMember.id) || null;
  const [gold, setGold] = useState('');
  const [frankincense, setFrankincense] = useState('');
  const [myrrh, setMyrrh] = useState('');
  const [avoid, setAvoid] = useState('');

  // Scroll Reveal & PIN state
  const [scrollData, setScrollData] = useState<MyScrollResponse | null>(null);
  const [scrollVisible, setScrollVisible] = useState(false);
  const [pinPromptVisible, setPinPromptVisible] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // Nicodemus Whisper state
  const [whisperTab, setWhisperTab] = useState<'to_recipient' | 'to_secret_giver'>('to_recipient');
  const [whisperText, setWhisperText] = useState('');

  // Household Guard exclusion builder
  const [excA, setExcA] = useState('');
  const [excB, setExcB] = useState('');
  const [excReason, setExcReason] = useState('Household / Roommates');

  // Organizer Audit
  const [auditPairs, setAuditPairs] = useState<
    | {
        giverId: string;
        giverName: string;
        receiverId: string;
        receiverName: string;
        opened: boolean;
        giftReady: boolean;
      }[]
    | null
  >(null);

  // Story Teleprompter
  const [storyStep, setStoryStep] = useState(0);

  // Mobile-safe Steward PIN modal
  const [pinModal, setPinModal] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onResolved: (pin: string) => void;
  } | null>(null);

  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setScrollData(null);
    setScrollVisible(false);
    setPinPromptVisible(false);
    setPinInput('');
    setPinError('');
    setAuditPairs(null);
    if (myParticipant) {
      setGold(myParticipant.gold);
      setFrankincense(myParticipant.frankincense);
      setMyrrh(myParticipant.myrrh);
      setAvoid(myParticipant.avoid);
    } else {
      setGold('');
      setFrankincense('');
      setMyrrh('');
      setAvoid('');
    }
  }, [currentMember.id, activeEvent?.id, myParticipant?.joinedAt]);

  const memberMap = new Map(state.members.map((m) => [m.id, m]));

  function withOrganizerPin(
    title: string,
    description: string,
    confirmLabel: string,
    action: (pin: string) => void
  ) {
    if (organizerPin) {
      action(organizerPin);
      return;
    }
    setPinModal({ title, description, confirmLabel, onResolved: action });
  }

  async function handleSaveWishlist(e: React.FormEvent) {
    e.preventDefault();
    if (!activeEvent) return;
    setBusy(true);
    try {
      const res = await api.joinExchange(activeEvent.id, {
        memberId: currentMember.id,
        gold,
        frankincense,
        myrrh,
        avoid,
      });
      onStateUpdate(res.state);
      setWishlistModalOpen(false);
      if (res.splicedLatecomer) {
        onToast(res.note || 'Joined via 11th Hour Worker!');
      } else if (res.updated) {
        onToast('Wishlist updated.');
      } else {
        onToast('You’re in! (+15 Talents)');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not join exchange.');
    } finally {
      setBusy(false);
    }
  }

  async function handleBreakSeal(submittedPin?: string) {
    if (!activeEvent) return;
    setPinError('');
    setBusy(true);
    try {
      const res = await api.openMyScroll(activeEvent.id, currentMember.id, submittedPin);
      setScrollData(res);
      setScrollVisible(true);
      setPinPromptVisible(false);
      onStateUpdate(res.state);
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#1F4B38', '#C68728', '#EAB308', '#721C34'],
      });
    } catch (err: unknown) {
      const e = err as Error & { requiresPin?: boolean };
      if (e.requiresPin) {
        setPinPromptVisible(true);
        if (submittedPin !== undefined) setPinError(e.message);
      } else {
        onToast(e.message || 'Could not open scroll.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleGiftReady() {
    if (!activeEvent || !scrollData) return;
    const nextReady = !scrollData.assignment.giftReady;
    setBusy(true);
    try {
      const res = await api.setGiftReady(activeEvent.id, currentMember.id, nextReady);
      setScrollData((prev) =>
        prev ? { ...prev, assignment: { ...prev.assignment, giftReady: res.giftReady } } : prev
      );
      onStateUpdate(res.state);
      if (res.giftReady) onToast('Marked gift ready! (+20 Talents)');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update status.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSendWhisper(e: React.FormEvent) {
    e.preventDefault();
    if (!activeEvent || !whisperText.trim()) return;
    setBusy(true);
    try {
      const res = await api.sendWhisper(
        activeEvent.id,
        currentMember.id,
        whisperTab,
        whisperText.trim()
      );
      setWhisperText('');
      setScrollData((prev) => {
        if (!prev) return prev;
        if (whisperTab === 'to_recipient') {
          return {
            ...prev,
            assignment: { ...prev.assignment, whispersToRecipient: res.whispers },
          };
        }
        return { ...prev, incomingWhispers: res.whispers };
      });
      onStateUpdate(res.state);
      onToast('Whisper sent anonymously.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not send whisper.');
    } finally {
      setBusy(false);
    }
  }

  async function executeRunDraw(pin: string) {
    if (!activeEvent) return;
    setBusy(true);
    try {
      const res = await api.runExchangeDraw(activeEvent.id, pin);
      onUnlockOrganizer(pin);
      onStateUpdate(res.state);
      setControlsModalOpen(false);
      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.55 },
        colors: ['#1F4B38', '#C68728', '#EAB308', '#721C34'],
      });
      onToast(
        res.crossUnionCount
          ? `Matched ${res.matchedCount} members (${res.crossUnionCount}/${res.matchedCount} Cross-Union!)`
          : `Matched ${res.matchedCount} members secretly!`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not run draw.');
    } finally {
      setBusy(false);
    }
  }

  function handleRunDraw() {
    withOrganizerPin(
      'Run Star of Bethlehem Draw',
      'Enter Steward PIN to match everyone secretly.',
      'Run Draw',
      executeRunDraw
    );
  }

  async function executeResetDraw(pin: string) {
    if (!activeEvent) return;
    setBusy(true);
    try {
      const res = await api.resetExchangeDraw(activeEvent.id, pin);
      onUnlockOrganizer(pin);
      setScrollData(null);
      setScrollVisible(false);
      setAuditPairs(null);
      onStateUpdate(res.state);
      onToast('Draw reset.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not reset.');
    } finally {
      setBusy(false);
    }
  }

  function handleResetDraw() {
    withOrganizerPin(
      'Reset Draw',
      'Enter Steward PIN to clear current pairings.',
      'Reset',
      executeResetDraw
    );
  }

  async function executeToggleRevealDay(pin: string) {
    if (!activeEvent) return;
    setBusy(true);
    try {
      const res = await api.toggleRevealDay(activeEvent.id, pin);
      onUnlockOrganizer(pin);
      onStateUpdate(res.state);
      const nowRevealed =
        res.state.events.find((e) => e.id === activeEvent.id)?.giftExchange?.status === 'revealed';
      if (nowRevealed) {
        confetti({ particleCount: 110, spread: 90, origin: { y: 0.55 } });
        onToast('Reveal Day is live!');
      } else {
        onToast('Back to Secret Mode.');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not toggle Reveal Day.');
    } finally {
      setBusy(false);
    }
  }

  function handleToggleRevealDay() {
    withOrganizerPin(
      'Alabaster Box Reveal Day',
      'Toggle public reveal of all pairings.',
      'Confirm',
      executeToggleRevealDay
    );
  }

  async function handleToggleCrossUnion() {
    if (!activeEvent || !gx) return;
    setBusy(true);
    try {
      const res = await api.updateExchangeSettings(activeEvent.id, !gx.crossUnionMode);
      onStateUpdate(res.state);
      onToast(!gx.crossUnionMode ? 'Cross-Union Mixing ON.' : 'Cross-Union Mixing OFF.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update setting.');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddExclusion(e: React.FormEvent) {
    e.preventDefault();
    if (!activeEvent || !excA || !excB) return;
    setBusy(true);
    try {
      const res = await api.manageExclusion(activeEvent.id, {
        a: excA,
        b: excB,
        reason: excReason,
      });
      onStateUpdate(res.state);
      setExcA('');
      setExcB('');
      onToast('Guard added.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add guard.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveExclusion(removeId: string) {
    if (!activeEvent) return;
    setBusy(true);
    try {
      const res = await api.manageExclusion(activeEvent.id, { removeId });
      onStateUpdate(res.state);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not remove.');
    } finally {
      setBusy(false);
    }
  }

  async function executeEmergencyAudit(pin: string) {
    if (!activeEvent) return;
    setBusy(true);
    try {
      const res = await api.organizerAudit(activeEvent.id, pin);
      onUnlockOrganizer(pin);
      setAuditPairs(res.pairs);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not run audit.');
    } finally {
      setBusy(false);
    }
  }

  function handleEmergencyAudit() {
    withOrganizerPin(
      'Emergency Audit',
      'Reveals all pairings to help a member who forgot theirs.',
      'View Pairs',
      executeEmergencyAudit
    );
  }

  function renderHighlightedStory(text: string) {
    const tokens = text.split(/(\bLEFT\b|\bRIGHT\b)/g);
    return tokens.map((tok, i) => {
      if (tok === 'LEFT') {
        return (
          <span
            key={i}
            className="inline-flex items-center gap-1 mx-1 px-2.5 py-0.5 rounded-full bg-[#B9382C] text-white font-bold text-sm align-baseline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> LEFT
          </span>
        );
      }
      if (tok === 'RIGHT') {
        return (
          <span
            key={i}
            className="inline-flex items-center gap-1 mx-1 px-2.5 py-0.5 rounded-full bg-[#1F4B38] text-white font-bold text-sm align-baseline"
          >
            RIGHT <ArrowRight className="w-3.5 h-3.5" />
          </span>
        );
      }
      return <React.Fragment key={i}>{tok}</React.Fragment>;
    });
  }

  if (!activeEvent || !gx) {
    return (
      <div className="min-card p-12 text-center max-w-md mx-auto space-y-4">
        <Gift className="w-10 h-10 text-[#C68728] mx-auto" />
        <h2 className="text-xl font-bold">No Gift Exchange Active</h2>
        <button
          onClick={onOpenCreateEvent}
          className="px-5 py-2.5 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer"
        >
          + Create Gift Exchange
        </button>
      </div>
    );
  }

  const participantsList = gx.participants
    .map((p) => memberMap.get(p.memberId))
    .filter((m): m is Member => Boolean(m));

  return (
    <div className="space-y-8 animate-enter">
      {/* Clean Editorial Header */}
      <div className="text-center max-w-xl mx-auto space-y-2.5">
        <div className="inline-flex items-center gap-2">
          <span className="micro-label">The Magi’s Draw · Matthew 2:11</span>
          {gx.crossUnionMode && (
            <span className="px-2 py-0.5 rounded-full bg-[#E8F1EC] text-[#1F4B38] text-[10px] font-semibold">
              Cross-Union
            </span>
          )}
        </div>
        <h1 className="text-2xl sm:text-4xl font-bold text-[#111315] tracking-tight">
          {activeEvent.title}
        </h1>
        <p className="text-xs sm:text-sm text-[#6E7178] font-mono-code">
          {activeEvent.date} · {activeEvent.time} · {gx.budget}
        </p>

        {exchangeEvents.length > 1 && (
          <div className="pt-1">
            <select
              value={activeEvent.id}
              onChange={(e) => onSelectEvent(e.target.value)}
              className="px-3.5 py-1.5 rounded-full bg-white border border-black/[0.08] text-xs font-medium text-[#111315]"
            >
              {exchangeEvents.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Minimal Action Pill Bar — All Secondary Tools Open in Crisp Modals */}
      <div className="flex overflow-x-auto no-scrollbar sm:justify-center gap-2 pb-1">
        <button
          onClick={() => setWishlistModalOpen(true)}
          className="px-4 py-2 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.07] text-xs font-semibold text-[#111315] inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#C68728]" />
          {myParticipant ? 'My Wishlist' : 'Join & Wishlist'}
        </button>

        <button
          onClick={() => setRosterModalOpen(true)}
          className="px-4 py-2 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.07] text-xs font-semibold text-[#111315] inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer"
        >
          <Users className="w-3.5 h-3.5 text-[#1F4B38]" />
          Roster ({gx.stats.totalParticipants})
        </button>

        <button
          onClick={() => setControlsModalOpen(true)}
          className="px-4 py-2 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.07] text-xs font-semibold text-[#111315] inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#6E7178]" />
          Draw &amp; Guards
        </button>

        {gx.status !== 'open' && scrollData && (
          <button
            onClick={() => setWhisperModalOpen(true)}
            className="px-4 py-2 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.07] text-xs font-semibold text-[#111315] inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#0284C7]" />
            Whispers
          </button>
        )}

        <button
          onClick={() => setStoryModalOpen(true)}
          className="px-4 py-2 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.07] text-xs font-semibold text-[#111315] inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#721C34]" />
          Left–Right Game
        </button>
      </div>

      {/* SINGLE-FOCUS CENTERPIECE CARD */}
      <div className="max-w-xl mx-auto space-y-6">
        {gx.status === 'open' ? (
          <div className="scroll-surface rounded-[32px] p-8 sm:p-10 text-center space-y-6">
            <div className="w-14 h-14 rounded-2xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center mx-auto">
              <Gift className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <div className="micro-label">Registration Open</div>
              <h2 className="text-2xl font-bold text-[#111315]">
                {gx.stats.totalParticipants} Members Ready
              </h2>
            </div>

            <div className="flex justify-center">
              <AvatarStack members={participantsList} max={7} size="sm" />
            </div>

            {/* Compact 4-Union Turnout Dots */}
            <div className="flex flex-wrap justify-center gap-2">
              {SUB_UNION_LIST.map((u) => {
                const count = gx.participants.filter(
                  (p) => memberMap.get(p.memberId)?.union === u.id
                ).length;
                return (
                  <span
                    key={u.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-black/[0.06] text-[11px] font-semibold"
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: u.primary }}
                    />
                    {u.name} <span className="font-mono-code text-[#6E7178]">{count}</span>
                  </span>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                onClick={() => setWishlistModalOpen(true)}
                className="w-full sm:w-auto px-5 py-3 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.08] text-xs font-semibold text-[#111315] cursor-pointer"
              >
                {myParticipant ? 'Edit My Wishlist' : 'Join & Add Wishlist'}
              </button>
              <button
                onClick={handleRunDraw}
                disabled={busy || gx.stats.totalParticipants < 2}
                className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#111315] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-40"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Align Star &amp; Draw
              </button>
            </div>
          </div>
        ) : !myParticipant ? (
          <div className="scroll-surface rounded-[32px] p-8 sm:p-10 text-center space-y-5">
            <div className="micro-label">11th Hour Worker · Matthew 20</div>
            <h2 className="text-2xl font-bold text-[#111315]">Arrived Late? Jump Right In</h2>
            <button
              onClick={() => setWishlistModalOpen(true)}
              className="px-6 py-3 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer"
            >
              Join Active Exchange
            </button>
          </div>
        ) : !scrollVisible ? (
          <div className="scroll-surface rounded-[32px] p-8 sm:p-12 text-center space-y-6">
            <div className="space-y-1.5">
              <div className="micro-label">
                Scroll of Lots · {currentMember.name}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#111315]">
                Your Match Is Sealed
              </h2>
            </div>

            {pinPromptVisible ? (
              <div className="max-w-xs mx-auto bg-white p-5 rounded-3xl border border-black/[0.07] space-y-3 shadow-xs">
                <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#111315]">
                  <Lock className="w-3.5 h-3.5 text-[#1F4B38]" /> Scroll PIN
                </div>
                {pinError && <p className="text-xs text-[#B9382C]">{pinError}</p>}
                <input
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="••••"
                  className="w-full px-3 py-2.5 rounded-2xl border border-black/[0.1] text-center font-mono-code tracking-widest bg-[#F7F6F2]"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleBreakSeal(pinInput);
                  }}
                />
                <p className="text-[11px] text-[#8A8E96]">
                  Demo: Kwame <code>1111</code> · Abena <code>2222</code> · Kofi <code>3333</code>
                </p>
                <button
                  onClick={() => handleBreakSeal(pinInput)}
                  disabled={busy}
                  className="w-full py-2.5 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer"
                >
                  Unlock Seal
                </button>
              </div>
            ) : (
              <div className="py-2">
                <button
                  onClick={() => handleBreakSeal()}
                  disabled={busy}
                  className="wax-seal w-32 h-32 rounded-full text-white flex flex-col items-center justify-center mx-auto cursor-pointer select-none"
                >
                  <Gift className="w-7 h-7 mb-1" />
                  <span className="text-[11px] font-bold uppercase tracking-wider">Break Seal</span>
                </button>
              </div>
            )}

            <div className="text-xs text-[#8A8E96] font-mono-code">
              {gx.stats.openedCount}/{gx.stats.totalAssigned} opened · {gx.stats.readyCount} ready
            </div>
          </div>
        ) : (
          scrollData && (
            <div className="scroll-surface rounded-[32px] p-6 sm:p-8 space-y-6 animate-enter">
              <div className="flex items-center justify-between">
                <span className="micro-label">You Are Blessing</span>
                <button
                  onClick={() => setScrollVisible(false)}
                  className="px-3 py-1.5 rounded-full bg-white border border-black/[0.07] text-xs font-medium text-[#52525B] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <EyeOff className="w-3.5 h-3.5" /> Hide
                </button>
              </div>

              {scrollData.assignment.recipient && (
                <div className="flex flex-col items-center text-center space-y-3 py-2">
                  <Avatar
                    name={scrollData.assignment.recipient.name}
                    color={scrollData.assignment.recipient.avatarColor}
                    size="xl"
                  />
                  <div className="space-y-1.5">
                    <h2 className="text-2xl sm:text-3xl font-bold text-[#111315]">
                      {scrollData.assignment.recipient.name}
                    </h2>
                    <div className="flex items-center justify-center gap-2">
                      <UnionBadge
                        union={scrollData.assignment.recipient.union}
                        size="sm"
                        showSwatches
                      />
                      <span className="text-xs text-[#6E7178]">
                        {scrollData.assignment.recipient.group}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {scrollData.assignment.wishlist && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-3.5 rounded-2xl bg-white border border-black/[0.05]">
                    <div className="text-[11px] font-bold text-[#B45309] mb-1">🥇 Gold</div>
                    <p className="text-xs text-[#3F3F46] leading-relaxed">
                      {scrollData.assignment.wishlist.gold || 'Any practical gift'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white border border-black/[0.05]">
                    <div className="text-[11px] font-bold text-[#1F4B38] mb-1">🕯️ Frankincense</div>
                    <p className="text-xs text-[#3F3F46] leading-relaxed">
                      {scrollData.assignment.wishlist.frankincense || 'Spiritual or thoughtful'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white border border-black/[0.05]">
                    <div className="text-[11px] font-bold text-[#721C34] mb-1">🌿 Myrrh</div>
                    <p className="text-xs text-[#3F3F46] leading-relaxed">
                      {scrollData.assignment.wishlist.myrrh || 'Treats or cozy gift'}
                    </p>
                  </div>
                </div>
              )}

              {scrollData.assignment.wishlist?.avoid && (
                <div className="px-4 py-2.5 rounded-2xl bg-[#FEF2F2] text-xs text-[#991B1B]">
                  <strong>Avoid:</strong> {scrollData.assignment.wishlist.avoid}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 border-t border-black/[0.06]">
                <button
                  onClick={handleToggleGiftReady}
                  disabled={busy}
                  className={`px-4 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    scrollData.assignment.giftReady
                      ? 'bg-[#1F4B38] text-white'
                      : 'bg-white border border-black/[0.1] text-[#111315] hover:bg-[#F7F6F2]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {scrollData.assignment.giftReady ? 'Gift Ready ✓' : 'Mark Gift Ready'}
                </button>

                <button
                  onClick={() => setWhisperModalOpen(true)}
                  className="px-4 py-2.5 rounded-full bg-[#111315] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Nicodemus Whisper
                </button>
              </div>
            </div>
          )
        )}

        {/* Reveal Day Pairings */}
        {gx.status === 'revealed' && (
          <div className="min-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <PartyPopper className="w-5 h-5 text-[#C68728]" />
              <h3 className="text-base font-bold">Alabaster Box — Reveal Day</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {gx.revealedPairs.map((pair) => {
                const g = memberMap.get(pair.giverId);
                const r = memberMap.get(pair.receiverId);
                if (!g || !r) return null;
                return (
                  <div
                    key={pair.giverId}
                    className="p-3 rounded-2xl bg-[#F7F6F2] flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-semibold truncate">{g.name}</span>
                    <span className="text-[#C68728] shrink-0">→</span>
                    <span className="font-semibold truncate">{r.name}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: GOLD, FRANKINCENSE & MYRRH WISHLIST */}
      <Modal
        isOpen={wishlistModalOpen}
        onClose={() => setWishlistModalOpen(false)}
        title="My Magi Wishlist"
        subtitle="Gold (Practical) · Frankincense (Thoughtful) · Myrrh (Treats)"
        size="md"
      >
        <form onSubmit={handleSaveWishlist} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#B45309] mb-1.5">🥇 Gold</label>
            <input
              type="text"
              value={gold}
              onChange={(e) => setGold(e.target.value)}
              placeholder="Notebook, flask, tote bag, desk lamp..."
              className="w-full px-3.5 py-2.5 bg-[#F7F6F2] focus:bg-white border border-black/[0.08] rounded-xl text-sm focus:outline-none focus:border-[#111315]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1F4B38] mb-1.5">
              🕯️ Frankincense
            </label>
            <input
              type="text"
              value={frankincense}
              onChange={(e) => setFrankincense(e.target.value)}
              placeholder="Devotional, scented candle, highlighters..."
              className="w-full px-3.5 py-2.5 bg-[#F7F6F2] focus:bg-white border border-black/[0.08] rounded-xl text-sm focus:outline-none focus:border-[#111315]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#721C34] mb-1.5">🌿 Myrrh</label>
            <input
              type="text"
              value={myrrh}
              onChange={(e) => setMyrrh(e.target.value)}
              placeholder="Chocolate, herbal tea, warm socks, coffee..."
              className="w-full px-3.5 py-2.5 bg-[#F7F6F2] focus:bg-white border border-black/[0.08] rounded-xl text-sm focus:outline-none focus:border-[#111315]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6E7178] mb-1.5">
              Allergies / Avoid (Optional)
            </label>
            <input
              type="text"
              value={avoid}
              onChange={(e) => setAvoid(e.target.value)}
              placeholder="No peanuts, no strong perfume..."
              className="w-full px-3.5 py-2.5 bg-[#F7F6F2] focus:bg-white border border-black/[0.08] rounded-xl text-sm focus:outline-none focus:border-[#111315]"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-full bg-[#111315] hover:bg-[#27272A] text-white text-xs font-semibold cursor-pointer"
          >
            {myParticipant
              ? 'Save Wishlist'
              : gx.status === 'drawn'
                ? 'Join via 11th Hour Worker'
                : 'Join Gift Exchange'}
          </button>
        </form>
      </Modal>

      {/* MODAL 2: ROSTER & UNION TURNOUT */}
      <Modal
        isOpen={rosterModalOpen}
        onClose={() => setRosterModalOpen(false)}
        title={`Exchange Roster (${gx.participants.length})`}
        subtitle={
          gx.status === 'open'
            ? 'All registered participants'
            : `${gx.stats.openedCount} opened · ${gx.stats.readyCount} gifts ready`
        }
        size="md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {SUB_UNION_LIST.map((u) => {
              const count = gx.participants.filter(
                (p) => memberMap.get(p.memberId)?.union === u.id
              ).length;
              return (
                <div
                  key={u.id}
                  className="p-2.5 rounded-2xl border flex items-center justify-between"
                  style={{ backgroundColor: u.softBg, borderColor: u.border }}
                >
                  <UnionBadge union={u.id} size="xs" />
                  <span className="font-mono-code text-xs font-bold">{count}</span>
                </div>
              );
            })}
          </div>

          <div className="space-y-2">
            {gx.participants.map((p) => {
              const m = memberMap.get(p.memberId);
              if (!m) return null;
              const prog = gx.progressByGiver[p.memberId];
              return (
                <div
                  key={p.memberId}
                  className="p-3 rounded-2xl bg-[#F7F6F2] flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={m.name} color={m.avatarColor} size="xs" />
                    <span className="text-xs font-semibold text-[#111315] truncate">{m.name}</span>
                    <UnionBadge union={m.union} size="xs" />
                  </div>
                  <div className="shrink-0 text-[11px] font-semibold">
                    {gx.status === 'open' ? (
                      <span className="text-[#1F4B38]">Ready ✓</span>
                    ) : prog?.giftReady ? (
                      <span className="text-[#1F4B38]">Gift Ready ✓</span>
                    ) : prog?.opened ? (
                      <span className="text-[#B45309]">Opened</span>
                    ) : (
                      <span className="text-[#8A8E96]">Sealed</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* MODAL 3: DRAW CONTROLS, ANTIOCH BRIDGE & HOUSEHOLD GUARDS */}
      <Modal
        isOpen={controlsModalOpen}
        onClose={() => setControlsModalOpen(false)}
        title="Draw & Household Guards"
        subtitle="Steward PIN default: 7777"
        size="md"
      >
        <div className="space-y-6">
          {/* Antioch Bridge Cross-Union Toggle */}
          <div className="p-4 rounded-2xl bg-[#F7F6F2] flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-[#111315]">
                Antioch Bridge (Cross-Union Mixing)
              </div>
              <div className="text-[11px] text-[#6E7178] mt-0.5">
                Pair students across different sub-unions.
              </div>
            </div>
            <button
              type="button"
              disabled={busy || gx.status !== 'open'}
              onClick={handleToggleCrossUnion}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer disabled:opacity-45 ${
                gx.crossUnionMode ? 'bg-[#1F4B38] text-white' : 'bg-white text-[#6E7178]'
              }`}
            >
              {gx.crossUnionMode ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Household Guards */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#111315]">
              <Shield className="w-4 h-4 text-[#B9382C]" /> Household Guards ({gx.exclusions.length})
            </div>

            <div className="space-y-1.5">
              {gx.exclusions.map((ex) => {
                const ma = memberMap.get(ex.a);
                const mb = memberMap.get(ex.b);
                return (
                  <div
                    key={ex.id}
                    className="px-3.5 py-2.5 rounded-xl bg-[#FEF2F2] flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-semibold text-[#111315]">
                      {ma?.name} ↔ {mb?.name}
                    </span>
                    {gx.status === 'open' && (
                      <button
                        onClick={() => handleRemoveExclusion(ex.id)}
                        className="text-[#991B1B] hover:opacity-70 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {gx.status === 'open' && (
              <form onSubmit={handleAddExclusion} className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={excA}
                    onChange={(e) => setExcA(e.target.value)}
                    className="px-3 py-2 bg-[#F7F6F2] rounded-xl text-xs"
                  >
                    <option value="">Person 1…</option>
                    {gx.participants.map((p) => (
                      <option key={p.memberId} value={p.memberId}>
                        {memberMap.get(p.memberId)?.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={excB}
                    onChange={(e) => setExcB(e.target.value)}
                    className="px-3 py-2 bg-[#F7F6F2] rounded-xl text-xs"
                  >
                    <option value="">Person 2…</option>
                    {gx.participants.map((p) => (
                      <option key={p.memberId} value={p.memberId}>
                        {memberMap.get(p.memberId)?.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={excReason}
                    onChange={(e) => setExcReason(e.target.value)}
                    placeholder="Reason (optional)"
                    className="flex-1 px-3 py-2 bg-[#F7F6F2] rounded-xl text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy || !excA || !excB || excA === excB}
                    className="px-3.5 py-2 rounded-xl bg-[#111315] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Primary Draw / Reveal / Reset Actions */}
          <div className="space-y-2 pt-3 border-t border-black/[0.06]">
            {gx.status === 'open' ? (
              <button
                onClick={handleRunDraw}
                disabled={busy || gx.participants.length < 2}
                className="w-full py-3 rounded-full bg-[#1F4B38] hover:bg-[#173A2B] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Shuffle className="w-4 h-4" /> Align Star &amp; Run Draw
              </button>
            ) : (
              <>
                <button
                  onClick={handleToggleRevealDay}
                  disabled={busy}
                  className="w-full py-2.5 rounded-full bg-[#C68728] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <PartyPopper className="w-4 h-4" />
                  {gx.status === 'revealed' ? 'Back to Secret Mode' : 'Trigger Reveal Day'}
                </button>
                <button
                  onClick={handleResetDraw}
                  disabled={busy}
                  className="w-full py-2.5 rounded-full bg-[#FEF2F2] text-[#991B1B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Draw
                </button>
                {!auditPairs ? (
                  <button
                    onClick={handleEmergencyAudit}
                    disabled={busy}
                    className="w-full py-2 text-xs font-medium text-[#6E7178] hover:text-[#111315] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" /> Emergency Audit (Spoilers)
                  </button>
                ) : (
                  <div className="p-3 rounded-2xl bg-[#FEF2F2] space-y-1.5 text-xs">
                    <div className="flex justify-between font-bold text-[#991B1B]">
                      <span className="inline-flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> Match Sheet
                      </span>
                      <button onClick={() => setAuditPairs(null)} className="underline cursor-pointer">
                        Hide
                      </button>
                    </div>
                    {auditPairs.map((pair) => (
                      <div key={pair.giverId} className="flex justify-between">
                        <span>{pair.giverName}</span>
                        <span>→ {pair.receiverName}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </Modal>

      {/* MODAL 4: NICODEMUS WHISPER */}
      <Modal
        isOpen={whisperModalOpen && Boolean(scrollData)}
        onClose={() => setWhisperModalOpen(false)}
        title="Nicodemus Whisper"
        subtitle="Anonymous hints & questions (John 3)"
        size="md"
      >
        {scrollData && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1 bg-[#F7F6F2] p-1 rounded-full">
              <button
                onClick={() => setWhisperTab('to_recipient')}
                className={`py-2 px-3 rounded-full text-xs font-semibold cursor-pointer ${
                  whisperTab === 'to_recipient' ? 'bg-white text-[#111315] shadow-2xs' : 'text-[#6E7178]'
                }`}
              >
                To {scrollData.assignment.recipient?.name.split(' ').slice(-1)[0]} (
                {scrollData.assignment.whispersToRecipient.length})
              </button>
              <button
                onClick={() => setWhisperTab('to_secret_giver')}
                className={`py-2 px-3 rounded-full text-xs font-semibold cursor-pointer ${
                  whisperTab === 'to_secret_giver'
                    ? 'bg-white text-[#111315] shadow-2xs'
                    : 'text-[#6E7178]'
                }`}
              >
                My Secret Giver ({scrollData.incomingWhispers.length})
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {(whisperTab === 'to_recipient'
                ? scrollData.assignment.whispersToRecipient
                : scrollData.incomingWhispers
              ).map((w) => {
                const isMine =
                  (whisperTab === 'to_recipient' && w.senderRole === 'secret_giver') ||
                  (whisperTab === 'to_secret_giver' && w.senderRole === 'recipient');
                return (
                  <div key={w.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs ${
                        isMine ? 'bg-[#111315] text-white' : 'bg-[#F7F6F2] text-[#111315]'
                      }`}
                    >
                      {w.text}
                    </div>
                  </div>
                );
              })}
              {(whisperTab === 'to_recipient'
                ? scrollData.assignment.whispersToRecipient
                : scrollData.incomingWhispers
              ).length === 0 && (
                <p className="text-xs text-center text-[#8A8E96] py-6">No whispers yet.</p>
              )}
            </div>

            <form onSubmit={handleSendWhisper} className="flex gap-2">
              <input
                type="text"
                value={whisperText}
                onChange={(e) => setWhisperText(e.target.value)}
                placeholder="Write an anonymous clue…"
                className="flex-1 px-4 py-2.5 bg-[#F7F6F2] rounded-full text-xs focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !whisperText.trim()}
                className="w-10 h-10 rounded-full bg-[#111315] text-white flex items-center justify-center cursor-pointer disabled:opacity-40 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </Modal>

      {/* MODAL 5: LIVE SUNDAY LEFT-RIGHT STORY TELEPROMPTER */}
      <Modal
        isOpen={storyModalOpen}
        onClose={() => setStoryModalOpen(false)}
        title="Journey to Bethlehem"
        subtitle={`Live Left–Right Circle Game · Part ${storyStep + 1} of ${BETHLEHEM_LEFT_RIGHT_STORY.length}`}
        size="xl"
      >
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-[#F7F6F2] space-y-3">
            <div className="micro-label">{BETHLEHEM_LEFT_RIGHT_STORY[storyStep].title}</div>
            <p className="text-lg sm:text-xl leading-loose text-[#111315] font-medium">
              {renderHighlightedStory(BETHLEHEM_LEFT_RIGHT_STORY[storyStep].text)}
            </p>
          </div>

          <div className="flex items-center justify-between">
            <button
              onClick={() => setStoryStep((s) => Math.max(0, s - 1))}
              disabled={storyStep === 0}
              className="px-4 py-2.5 rounded-full bg-[#F7F6F2] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </button>
            <button
              onClick={() => {
                if (storyStep < BETHLEHEM_LEFT_RIGHT_STORY.length - 1) {
                  setStoryStep((s) => s + 1);
                } else {
                  confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
                  setStoryModalOpen(false);
                  onToast('Unwrap your gifts!');
                }
              }}
              className="px-5 py-2.5 rounded-full bg-[#111315] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              {storyStep < BETHLEHEM_LEFT_RIGHT_STORY.length - 1 ? (
                <>
                  Next <ChevronRight className="w-4 h-4" />
                </>
              ) : (
                '🎉 Unwrap Gifts!'
              )}
            </button>
          </div>
        </div>
      </Modal>

      <PinPromptModal
        isOpen={Boolean(pinModal)}
        title={pinModal?.title || ''}
        description={pinModal?.description || ''}
        confirmLabel={pinModal?.confirmLabel}
        onCancel={() => setPinModal(null)}
        onConfirm={(pin) => {
          const cb = pinModal?.onResolved;
          setPinModal(null);
          cb?.(pin);
        }}
      />
    </div>
  );
};
