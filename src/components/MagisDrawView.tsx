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
} from 'lucide-react';
import type { AppState, Member, MyScrollResponse } from '../types';
import { api } from '../api';
import { BETHLEHEM_LEFT_RIGHT_STORY } from '../data/bibleContent';
import { SUB_UNION_LIST } from '../data/unions';
import { Avatar } from './Avatar';
import { PinPromptModal } from './PinPromptModal';
import { UnionBadge } from './UnionBadge';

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

  const [subTab, setSubTab] = useState<'scroll' | 'draw' | 'story'>('scroll');

  // Wishlist state
  const myParticipant = gx?.participants.find((p) => p.memberId === currentMember.id) || null;
  const [gold, setGold] = useState('');
  const [frankincense, setFrankincense] = useState('');
  const [myrrh, setMyrrh] = useState('');
  const [avoid, setAvoid] = useState('');
  const [editingWishlist, setEditingWishlist] = useState(false);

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
  const [excReason, setExcReason] = useState('Married couple / Household');

  // Organizer Audit (emergency view)
  const [auditPairs, setAuditPairs] = useState<
    { giverId: string; giverName: string; receiverId: string; receiverName: string; opened: boolean; giftReady: boolean }[] | null
  >(null);

  // Live Left-Right Sunday Story Teleprompter
  const [storyStep, setStoryStep] = useState(0);

  // Mobile-safe Steward PIN modal (replaces native window.prompt)
  const [pinModal, setPinModal] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onResolved: (pin: string) => void;
  } | null>(null);

  const [busy, setBusy] = useState(false);

  // Sync wishlist form when active member or event changes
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
      setEditingWishlist(false);
    } else {
      setGold('');
      setFrankincense('');
      setMyrrh('');
      setAvoid('');
      setEditingWishlist(true);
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
      setEditingWishlist(false);
      if (res.splicedLatecomer) {
        onToast(res.note || 'Joined via 11th Hour Worker!');
      } else if (res.updated) {
        onToast('Updated your Gold, Frankincense & Myrrh wishlist!');
      } else {
        onToast('You’re in! Earned the Magi’s Generosity badge (+15 Talents).');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not join gift exchange.');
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
        particleCount: 85,
        spread: 72,
        origin: { y: 0.62 },
        colors: ['#2F5D46', '#C98A2B', '#C45D3E', '#F8D695'],
      });
      if (res.firstOpen) {
        onToast('The seal is broken! Keep your recipient secret until Reveal Day.');
      }
    } catch (err: unknown) {
      const e = err as Error & { requiresPin?: boolean };
      if (e.requiresPin) {
        setPinPromptVisible(true);
        if (submittedPin !== undefined) {
          setPinError(e.message);
        }
      } else {
        onToast(e.message || 'Could not open your scroll.');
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
        prev
          ? { ...prev, assignment: { ...prev.assignment, giftReady: res.giftReady } }
          : prev
      );
      onStateUpdate(res.state);
      if (res.giftReady) {
        onToast('Awesome! Marked your gift wrapped & ready (+20 Talents!).');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update gift status.');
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
      onToast('Nicodemus Whisper delivered anonymously!');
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
      confetti({
        particleCount: 110,
        spread: 85,
        origin: { y: 0.5 },
        colors: ['#2F5D46', '#C98A2B', '#C45D3E', '#F8D695'],
      });
      onToast(
        res.crossUnionCount
          ? `The Star of Bethlehem aligned! ${res.matchedCount} matched (${res.crossUnionCount}/${res.matchedCount} Cross-Union pairings!).`
          : `The Star of Bethlehem has aligned! ${res.matchedCount} church members secretly matched.`
      );
      setSubTab('scroll');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not run draw.');
    } finally {
      setBusy(false);
    }
  }

  function handleRunDraw() {
    withOrganizerPin(
      'Align the Star of Bethlehem',
      'Enter your Steward PIN to randomly match all registered church members.',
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
      onToast('Draw reset — registration and Household Guards are open again.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not reset draw.');
    } finally {
      setBusy(false);
    }
  }

  function handleResetDraw() {
    withOrganizerPin(
      'Reset Gift Exchange Draw',
      'Enter your Steward PIN to clear current pairings and re-open registration.',
      'Reset Draw',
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
        confetti({ particleCount: 130, spread: 95, origin: { y: 0.55 } });
        onToast('Alabaster Box Reveal Day is LIVE! Everyone can now see who blessed them!');
      } else {
        onToast('Returned exchange to Secret Mode.');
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
      'Enter your Steward PIN to toggle public reveal of all gift pairings.',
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
      onToast(
        !gx.crossUnionMode
          ? 'Antioch Bridge ON — draw will pair students across different sub-unions!'
          : 'Antioch Bridge OFF — draw can pair anyone freely across the church.'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update matching mode.');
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
      onToast('Household Guard rule added!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add Household Guard.');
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
      onToast(err instanceof Error ? err.message : 'Could not remove rule.');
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
      'Emergency Steward Audit',
      'Warning: this reveals all secret matches to help a member who forgot theirs.',
      'View Matches',
      executeEmergencyAudit
    );
  }

  // Helper to highlight LEFT and RIGHT in the live Sunday MC story
  function renderHighlightedStory(text: string) {
    const tokens = text.split(/(\bLEFT\b|\bRIGHT\b)/g);
    return tokens.map((tok, i) => {
      if (tok === 'LEFT') {
        return (
          <span
            key={i}
            className="inline-flex items-center gap-1 mx-1 px-2.5 py-0.5 rounded-lg bg-[#C45D3E] text-white font-bold tracking-wide text-base align-baseline shadow-2xs"
          >
            <ArrowLeft className="w-4 h-4" /> LEFT
          </span>
        );
      }
      if (tok === 'RIGHT') {
        return (
          <span
            key={i}
            className="inline-flex items-center gap-1 mx-1 px-2.5 py-0.5 rounded-lg bg-[#2F5D46] text-white font-bold tracking-wide text-base align-baseline shadow-2xs"
          >
            RIGHT <ArrowRight className="w-4 h-4" />
          </span>
        );
      }
      return <React.Fragment key={i}>{tok}</React.Fragment>;
    });
  }

  if (!activeEvent || !gx) {
    return (
      <div className="bethany-card p-10 text-center space-y-4">
        <Gift className="w-12 h-12 text-[#C98A2B] mx-auto" />
        <h2 className="text-2xl font-semibold">No Gift Exchange Event Yet</h2>
        <p className="text-sm text-[#59615C] max-w-md mx-auto">
          Create any church gathering and switch on “The Magi’s Draw” module to run a random gift
          exchange!
        </p>
        <button
          onClick={onOpenCreateEvent}
          className="px-5 py-2.5 rounded-xl bg-[#2F5D46] text-white text-sm font-semibold cursor-pointer"
        >
          + Create Gift Exchange Event
        </button>
      </div>
    );
  }

  const stageIdx = gx.status === 'open' ? 1 : gx.status === 'drawn' ? 3 : 4;

  return (
    <div className="space-y-6 animate-pop-in">
      {/* Top Banner */}
      <div className="sunlit-hero rounded-3xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#A66F1C]">
              <Sparkles className="w-4 h-4" />
              The Magi’s Draw · Matthew 2:11
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#1F2421]">
              {activeEvent.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#59615C]">
              Theme: <strong>{gx.theme}</strong> · Budget: <strong>{gx.budget}</strong> ·{' '}
              {activeEvent.date} at {activeEvent.time}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {exchangeEvents.length > 1 && (
              <select
                value={activeEvent.id}
                onChange={(e) => onSelectEvent(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-[#D8CCB8] text-xs font-semibold text-[#1F2421]"
              >
                {exchangeEvents.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                  </option>
                ))}
              </select>
            )}
            {gx.status === 'open' && (
              <button
                onClick={handleRunDraw}
                disabled={busy || gx.stats.totalParticipants < 2}
                className="px-4 py-2.5 rounded-xl bg-[#C98A2B] hover:bg-[#A66F1C] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50"
              >
                <Shuffle className="w-4 h-4" />
                Align the Star of Bethlehem (Run Draw)
              </button>
            )}
          </div>
        </div>

        {/* 4-Step Biblical Progress Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
          {[
            { num: 1, title: '1. Gather & Wishlists', sub: `${gx.stats.totalParticipants} joined` },
            {
              num: 2,
              title: '2. Star of Bethlehem',
              sub: gx.status === 'open' ? 'Awaiting draw' : 'Matched fairly!',
            },
            {
              num: 3,
              title: '3. Scroll of Lots',
              sub:
                gx.status === 'open'
                  ? 'Sealed'
                  : `${gx.stats.openedCount}/${gx.stats.totalAssigned} opened`,
            },
            {
              num: 4,
              title: '4. Alabaster Box',
              sub: gx.status === 'revealed' ? 'Revealed!' : `${gx.stats.readyCount} gifts ready`,
            },
          ].map((step) => {
            const done = stageIdx >= step.num;
            return (
              <div
                key={step.num}
                className={`p-3 rounded-2xl border text-xs transition ${
                  done
                    ? 'bg-white border-[#C98A2B]/50 shadow-2xs'
                    : 'bg-white/50 border-[#EAE0CF] text-[#848C87]'
                }`}
              >
                <div className={`font-bold ${done ? 'text-[#2F5D46]' : 'text-[#848C87]'}`}>
                  {step.title}
                </div>
                <div className="text-[11px] text-[#6B746E] mt-0.5">{step.sub}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sub-Navigation Pills */}
      <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1 -mx-1 px-1">
        <button
          onClick={() => setSubTab('scroll')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 shrink-0 cursor-pointer ${
            subTab === 'scroll'
              ? 'bg-[#2F5D46] text-white shadow-xs'
              : 'bg-white border border-[#E7DFD2] text-[#59615C] hover:border-[#C8B9A0]'
          }`}
        >
          <Gift className="w-4 h-4 shrink-0" />
          My Scroll &amp; Wishlist
        </button>
        <button
          onClick={() => setSubTab('draw')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 shrink-0 cursor-pointer ${
            subTab === 'draw'
              ? 'bg-[#2F5D46] text-white shadow-xs'
              : 'bg-white border border-[#E7DFD2] text-[#59615C] hover:border-[#C8B9A0]'
          }`}
        >
          <Shield className="w-4 h-4 shrink-0" />
          Roster &amp; Draw ({gx.stats.totalParticipants})
        </button>
        <button
          onClick={() => setSubTab('story')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 shrink-0 cursor-pointer ${
            subTab === 'story'
              ? 'bg-[#2F5D46] text-white shadow-xs'
              : 'bg-white border border-[#E7DFD2] text-[#59615C] hover:border-[#C8B9A0]'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          Live “Left–Right” Story
        </button>
      </div>

      {/* TAB 1: MY SECRET SCROLL & WISHLIST */}
      {subTab === 'scroll' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: The Scroll of Lots */}
          <div className="lg:col-span-7 space-y-5">
            {gx.status === 'open' ? (
              <div className="parchment-scroll rounded-3xl p-7 text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-[#FDF4E3] border-2 border-[#E2BA6F] flex items-center justify-center mx-auto animate-float-gentle">
                  <Sparkles className="w-8 h-8 text-[#C98A2B]" />
                </div>
                <h2 className="text-2xl font-semibold text-[#1F2421]">
                  Waiting for the Star of Bethlehem
                </h2>
                <p className="text-sm text-[#5E523D] max-w-md mx-auto leading-relaxed">
                  <strong>{gx.stats.totalParticipants}</strong> church members are currently
                  registered. Make sure your <strong>Gold, Frankincense &amp; Myrrh</strong> wishlist
                  is saved on the right — then click below when everyone is ready to cast lots!
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button
                    onClick={handleRunDraw}
                    disabled={busy || gx.stats.totalParticipants < 2}
                    className="px-6 py-3 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-sm font-semibold flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50"
                  >
                    <Shuffle className="w-4 h-4" />
                    Align the Star &amp; Draw Names Now
                  </button>
                  <button
                    onClick={() => setSubTab('draw')}
                    className="px-4 py-3 rounded-xl bg-white/85 hover:bg-white border border-[#DEC9A2] text-[#5E523D] text-sm font-semibold cursor-pointer"
                  >
                    Review Roster &amp; Guards
                  </button>
                </div>
              </div>
            ) : !myParticipant ? (
              <div className="parchment-scroll rounded-3xl p-7 text-center space-y-4">
                <h2 className="text-2xl font-semibold text-[#1F2421]">
                  Arrived After the Draw? Welcome!
                </h2>
                <p className="text-sm text-[#5E523D] max-w-md mx-auto leading-relaxed">
                  Our <strong>11th Hour Worker (Matthew 20)</strong> feature lets latecomers join
                  smoothly without spoiling everyone else’s draw! Fill out your Gold, Frankincense &amp;
                  Myrrh wishlist on the right to jump straight in.
                </p>
              </div>
            ) : !scrollVisible ? (
              /* SEALED SCROLL STATE */
              <div className="parchment-scroll rounded-3xl p-8 text-center space-y-5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 border border-[#E5CFA3] text-xs font-semibold text-[#8E5B13]">
                  📜 The Scroll of Lots · For {currentMember.name}’s Eyes Only
                </div>

                <h2 className="text-2xl sm:text-3xl font-semibold text-[#1F2421]">
                  Your Secret Match Is Sealed!
                </h2>
                <p className="text-sm text-[#5E523D] max-w-md mx-auto">
                  Make sure nobody is peeking over your shoulder, then tap the wax seal below to
                  discover which brother or sister you are blessing this Sunday!
                </p>

                {pinPromptVisible ? (
                  <div className="max-w-xs mx-auto bg-white/90 p-4 rounded-2xl border border-[#E5CFA3] space-y-3">
                    <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#2F5D46]">
                      <Lock className="w-3.5 h-3.5" />
                      Enter Your Personal Scroll PIN
                    </div>
                    {pinError && <p className="text-xs text-[#A8472B] font-medium">{pinError}</p>}
                    <input
                      type="password"
                      inputMode="numeric"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="Your PIN"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#D8CCB8] text-center font-mono-code tracking-widest bg-white"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleBreakSeal(pinInput);
                      }}
                    />
                    <p className="text-[11px] text-[#848C87]">
                      Demo PIN hints: Bro. Kwame <code>1111</code>, Sis. Abena <code>2222</code>,
                      Bro. Kofi <code>3333</code>
                    </p>
                    <button
                      onClick={() => handleBreakSeal(pinInput)}
                      disabled={busy}
                      className="w-full py-2.5 rounded-xl bg-[#C45D3E] hover:bg-[#A8472B] text-white text-sm font-semibold cursor-pointer"
                    >
                      Unlock &amp; Break Seal
                    </button>
                  </div>
                ) : (
                  <div className="pt-2">
                    <button
                      onClick={() => handleBreakSeal()}
                      disabled={busy}
                      className="wax-seal w-32 h-32 rounded-full text-white flex flex-col items-center justify-center mx-auto cursor-pointer select-none"
                    >
                      <Gift className="w-8 h-8 mb-1" />
                      <span className="text-xs font-bold uppercase tracking-wider">Break Seal</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* OPENED SCROLL STATE */
              scrollData && (
                <div className="space-y-5 animate-pop-in">
                  <div className="parchment-scroll rounded-3xl p-6 sm:p-7 space-y-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2F5D46] text-white text-xs font-semibold">
                        ✨ You Are Secretly Blessing
                      </span>
                      <button
                        onClick={() => setScrollVisible(false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/85 hover:bg-white border border-[#DEC9A2] text-xs font-semibold text-[#5E523D] cursor-pointer"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        Hide Scroll
                      </button>
                    </div>

                    {scrollData.assignment.recipient && (
                      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 bg-white/85 p-5 rounded-2xl border border-[#EAD7B3]">
                        <Avatar
                          name={scrollData.assignment.recipient.name}
                          color={scrollData.assignment.recipient.avatarColor}
                          size="xl"
                        />
                        <div className="text-center sm:text-left flex-1">
                          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                            <h2 className="text-2xl sm:text-3xl font-bold text-[#1F2421]">
                              {scrollData.assignment.recipient.name}
                            </h2>
                            <UnionBadge union={scrollData.assignment.recipient.union} size="sm" showSwatches />
                          </div>
                          <div className="text-xs font-semibold text-[#2F5D46] mt-1">
                            {scrollData.assignment.recipient.unionRole !== 'Member'
                              ? `${scrollData.assignment.recipient.unionRole} · `
                              : ''}
                            {scrollData.assignment.recipient.group}
                          </div>
                          <p className="text-xs text-[#6B746E] italic mt-2">
                            “{scrollData.assignment.recipient.favoriteVerse}”
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Recipient's Gold, Frankincense & Myrrh Wishlist */}
                    {scrollData.assignment.wishlist && (
                      <div className="space-y-2.5">
                        <div className="text-xs font-bold uppercase tracking-wider text-[#8E5B13]">
                          Their Magi Wishlist Hints
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div className="p-3.5 rounded-2xl bg-white/90 border border-[#EAD7B3]">
                            <div className="text-xs font-bold text-[#A66F1C] mb-1">
                              🥇 Gold (Practical)
                            </div>
                            <p className="text-xs text-[#3E4641] leading-relaxed">
                              {scrollData.assignment.wishlist.gold || 'Open to any practical surprise!'}
                            </p>
                          </div>
                          <div className="p-3.5 rounded-2xl bg-white/90 border border-[#EAD7B3]">
                            <div className="text-xs font-bold text-[#2F5D46] mb-1">
                              🕯️ Frankincense (Thoughtful)
                            </div>
                            <p className="text-xs text-[#3E4641] leading-relaxed">
                              {scrollData.assignment.wishlist.frankincense ||
                                'Something spiritual or uplifting'}
                            </p>
                          </div>
                          <div className="p-3.5 rounded-2xl bg-white/90 border border-[#EAD7B3]">
                            <div className="text-xs font-bold text-[#C45D3E] mb-1">
                              🌿 Myrrh (Treats &amp; Joy)
                            </div>
                            <p className="text-xs text-[#3E4641] leading-relaxed">
                              {scrollData.assignment.wishlist.myrrh || 'Sweet treats or cozy items'}
                            </p>
                          </div>
                        </div>

                        {scrollData.assignment.wishlist.avoid && (
                          <div className="p-3 rounded-xl bg-[#FCEEE9] border border-[#EFCBC0] text-xs text-[#A8472B]">
                            <strong>Please Avoid / Allergies:</strong>{' '}
                            {scrollData.assignment.wishlist.avoid}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Gift Ready Button */}
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6D1A8]">
                      <span className="text-xs text-[#5E523D]">
                        Wrapped your gift for Sunday? Mark it ready (keeps your match secret!).
                      </span>
                      <button
                        onClick={handleToggleGiftReady}
                        disabled={busy}
                        className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                          scrollData.assignment.giftReady
                            ? 'bg-[#2F5D46] text-white'
                            : 'bg-white border border-[#2F5D46] text-[#2F5D46] hover:bg-[#E8F1EC]'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {scrollData.assignment.giftReady
                          ? 'Gift Wrapped & Ready! ✓'
                          : 'Mark Gift Ready'}
                      </button>
                    </div>
                  </div>

                  {/* Nicodemus Whisper (Anonymous 2-Way Messages) */}
                  <div className="bethany-card p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <MessageCircle className="w-5 h-5 text-[#2E6F8E]" />
                        <div>
                          <h3 className="text-base font-semibold">
                            Nicodemus Whisper (John 3 — Anonymous Chat)
                          </h3>
                          <p className="text-xs text-[#6B746E]">
                            Send secret hints or ask gift questions without revealing your identity!
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 bg-[#F3EDE2] p-1 rounded-xl">
                      <button
                        onClick={() => setWhisperTab('to_recipient')}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer transition ${
                          whisperTab === 'to_recipient'
                            ? 'bg-white text-[#2F5D46] shadow-xs'
                            : 'text-[#59615C]'
                        }`}
                      >
                        To {scrollData.assignment.recipient?.name.split(' ')[0]} (
                        {scrollData.assignment.whispersToRecipient.length})
                      </button>
                      <button
                        onClick={() => setWhisperTab('to_secret_giver')}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer transition ${
                          whisperTab === 'to_secret_giver'
                            ? 'bg-white text-[#2F5D46] shadow-xs'
                            : 'text-[#59615C]'
                        }`}
                      >
                        From My Secret Giver ({scrollData.incomingWhispers.length})
                      </button>
                    </div>

                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {(whisperTab === 'to_recipient'
                        ? scrollData.assignment.whispersToRecipient
                        : scrollData.incomingWhispers
                      ).map((w) => {
                        const isMine =
                          (whisperTab === 'to_recipient' && w.senderRole === 'secret_giver') ||
                          (whisperTab === 'to_secret_giver' && w.senderRole === 'recipient');
                        return (
                          <div
                            key={w.id}
                            className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                                isMine
                                  ? 'bg-[#2F5D46] text-white rounded-br-sm'
                                  : 'bg-[#FAF7F2] border border-[#E7DFD2] text-[#1F2421] rounded-bl-sm'
                              }`}
                            >
                              <div className="text-[10px] opacity-75 font-semibold mb-0.5">
                                {isMine
                                  ? 'You'
                                  : w.senderRole === 'secret_giver'
                                    ? 'Your Secret Wise Man ✨'
                                    : scrollData.assignment.recipient?.name}
                              </div>
                              {w.text}
                            </div>
                          </div>
                        );
                      })}
                      {(whisperTab === 'to_recipient'
                        ? scrollData.assignment.whispersToRecipient
                        : scrollData.incomingWhispers
                      ).length === 0 && (
                        <p className="text-xs text-center text-[#848C87] py-4">
                          {whisperTab === 'to_recipient'
                            ? 'No whispers yet! Ask a sneaky gift question like “Coffee or tea?”'
                            : 'No whispers from your Secret Giver yet — you can still drop them a friendly note!'}
                        </p>
                      )}
                    </div>

                    <form onSubmit={handleSendWhisper} className="flex gap-2">
                      <input
                        type="text"
                        value={whisperText}
                        onChange={(e) => setWhisperText(e.target.value)}
                        placeholder={
                          whisperTab === 'to_recipient'
                            ? 'Send an anonymous clue or question to your recipient...'
                            : 'Reply anonymously to whoever drew your name...'
                        }
                        className="flex-1 px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-xs focus:outline-none focus:border-[#2F5D46]"
                      />
                      <button
                        type="submit"
                        disabled={busy || !whisperText.trim()}
                        className="px-4 py-2.5 rounded-xl bg-[#2E6F8E] hover:bg-[#245873] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Whisper
                      </button>
                    </form>
                  </div>
                </div>
              )
            )}

            {/* Alabaster Box Reveal Day Celebration Card */}
            {gx.status === 'revealed' && (
              <div className="bethany-card p-6 border-[#C98A2B] bg-[#FFFDF8] space-y-4">
                <div className="flex items-center gap-2.5">
                  <PartyPopper className="w-6 h-6 text-[#C98A2B]" />
                  <div>
                    <h3 className="text-lg font-semibold text-[#1F2421]">
                      Alabaster Box Reveal Day — Full Church Pairings!
                    </h3>
                    <p className="text-xs text-[#6B746E]">
                      Celebrate the generosity of every brother and sister!
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {gx.revealedPairs.map((pair) => {
                    const g = memberMap.get(pair.giverId);
                    const r = memberMap.get(pair.receiverId);
                    if (!g || !r) return null;
                    return (
                      <div
                        key={pair.giverId}
                        className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E7DFD2] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar name={g.name} color={g.avatarColor} size="xs" />
                          <span className="font-semibold truncate">{g.name}</span>
                        </div>
                        <span className="text-[#C98A2B] font-bold shrink-0">🎁 →</span>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-semibold truncate">{r.name}</span>
                          <Avatar name={r.name} color={r.avatarColor} size="xs" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: My Gold, Frankincense & Myrrh Wishlist Card */}
          <div className="lg:col-span-5 bethany-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#A66F1C]">
                  Your Magi Wishlist Profile
                </div>
                <h3 className="text-lg font-semibold text-[#1F2421]">
                  Gold, Frankincense &amp; Myrrh
                </h3>
              </div>
              {myParticipant && !editingWishlist && (
                <button
                  onClick={() => setEditingWishlist(true)}
                  className="text-xs font-semibold text-[#2F5D46] hover:underline cursor-pointer"
                >
                  Edit Hints
                </button>
              )}
            </div>

            <p className="text-xs text-[#6B746E] leading-relaxed">
              Give your Secret Giver fun, helpful ideas inspired by the Wise Men’s gifts so they can
              pick something you’ll genuinely smile at!
            </p>

            {myParticipant && !editingWishlist ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-[#FDF4E3]/70 border border-[#EED7A8]">
                  <div className="text-xs font-bold text-[#9B6514]">🥇 Gold (Practical / Useful)</div>
                  <p className="text-xs text-[#3E4641] mt-1">{myParticipant.gold || 'Not specified'}</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#E8F1EC]/70 border border-[#C8DED1]">
                  <div className="text-xs font-bold text-[#234735]">
                    🕯️ Frankincense (Spiritual / Thoughtful)
                  </div>
                  <p className="text-xs text-[#3E4641] mt-1">
                    {myParticipant.frankincense || 'Not specified'}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#FCEEE9]/70 border border-[#EFCBC0]">
                  <div className="text-xs font-bold text-[#A8472B]">🌿 Myrrh (Treats / Cozy Fun)</div>
                  <p className="text-xs text-[#3E4641] mt-1">{myParticipant.myrrh || 'Not specified'}</p>
                </div>
                {myParticipant.avoid && (
                  <div className="text-xs text-[#6B746E] px-1">
                    <strong>Avoid / Allergies:</strong> {myParticipant.avoid}
                  </div>
                )}
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F5D46] pt-1">
                  <CheckCircle2 className="w-4 h-4" /> You are registered in this exchange!
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveWishlist} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#9B6514] mb-1">
                    🥇 Gold — Something Useful or Practical
                  </label>
                  <input
                    type="text"
                    value={gold}
                    onChange={(e) => setGold(e.target.value)}
                    placeholder="e.g., Insulated mug, journal, tote bag, desk lamp"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-xs focus:outline-none focus:border-[#C98A2B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2F5D46] mb-1">
                    🕯️ Frankincense — Spiritual, Aromatic or Thoughtful
                  </label>
                  <input
                    type="text"
                    value={frankincense}
                    onChange={(e) => setFrankincense(e.target.value)}
                    placeholder="e.g., Scented candle, devotional, study highlighters"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-xs focus:outline-none focus:border-[#2F5D46]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#C45D3E] mb-1">
                    🌿 Myrrh — Sweet Treats, Tea or Fun Surprises
                  </label>
                  <input
                    type="text"
                    value={myrrh}
                    onChange={(e) => setMyrrh(e.target.value)}
                    placeholder="e.g., Dark chocolate, herbal tea, warm socks, coffee"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-xs focus:outline-none focus:border-[#C45D3E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#59615C] mb-1">
                    Allergies or Things to Avoid (Optional)
                  </label>
                  <input
                    type="text"
                    value={avoid}
                    onChange={(e) => setAvoid(e.target.value)}
                    placeholder="e.g., No nuts, no strong floral scents"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-xs"
                  />
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 py-2.5 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-xs font-semibold transition cursor-pointer shadow-xs"
                  >
                    {myParticipant
                      ? 'Save Wishlist Hints'
                      : gx.status === 'drawn'
                        ? 'Join via 11th Hour Worker'
                        : 'Join This Gift Exchange'}
                  </button>
                  {myParticipant && (
                    <button
                      type="button"
                      onClick={() => setEditingWishlist(false)}
                      className="px-3.5 py-2.5 rounded-xl border border-[#D8CCB8] text-xs font-semibold text-[#59615C] cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ROSTER, HOUSEHOLD GUARDS & ORGANIZER DRAW CONTROLS */}
      {subTab === 'draw' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Registered Participants & Readiness */}
          <div className="lg:col-span-7 bethany-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#2F5D46]" />
                <h3 className="text-lg font-semibold">
                  Exchange Roster ({gx.participants.length} Members)
                </h3>
              </div>
              {gx.status !== 'open' && (
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#E8F1EC] text-[#2F5D46]">
                  {gx.stats.readyCount}/{gx.stats.totalAssigned} Gifts Ready
                </span>
              )}
            </div>

            {/* Sub-Union Turnout Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SUB_UNION_LIST.map((u) => {
                const count = gx.participants.filter(
                  (p) => memberMap.get(p.memberId)?.union === u.id
                ).length;
                return (
                  <div
                    key={u.id}
                    className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
                    style={{ backgroundColor: u.softBg, borderColor: u.border }}
                  >
                    <UnionBadge union={u.id} size="xs" />
                    <span className="text-xs font-mono-code font-bold text-[#1F2421]">{count}</span>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2.5">
              {gx.participants.map((p) => {
                const m = memberMap.get(p.memberId);
                if (!m) return null;
                const prog = gx.progressByGiver[p.memberId];
                return (
                  <div
                    key={p.memberId}
                    className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#EFE8DC] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={m.name} color={m.avatarColor} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-[#1F2421] truncate">
                            {m.name}
                          </span>
                          <UnionBadge union={m.union} size="xs" />
                          {m.id === currentMember.id && (
                            <span className="text-[10px] font-bold uppercase text-[#2F5D46]">
                              (You)
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#6B746E] truncate">
                          {m.centralRole || (m.unionRole !== 'Member' ? m.unionRole : m.group)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {gx.status === 'open' ? (
                        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white border border-[#E7DFD2] text-[#59615C]">
                          Wishlist Saved ✓
                        </span>
                      ) : (
                        <>
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                              prog?.opened
                                ? 'bg-[#FDF4E3] text-[#9B6514]'
                                : 'bg-white border border-[#E7DFD2] text-[#848C87]'
                            }`}
                          >
                            {prog?.opened ? 'Scroll Opened' : 'Sealed'}
                          </span>
                          {prog?.giftReady && (
                            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#E8F1EC] text-[#234735]">
                              Gift Ready ✓
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Cross-Union Bridge, Household Guards & Organizer Controls */}
          <div className="lg:col-span-5 space-y-5">
            {/* Antioch Bridge — Cross-Union Mixing Card */}
            <div className="bethany-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#2F5D46]">
                    Antioch Bridge · Acts 11:26
                  </div>
                  <h3 className="text-base font-semibold text-[#1F2421]">
                    Cross-Union Gift Mixing
                  </h3>
                  <p className="text-xs text-[#6B746E] mt-0.5 leading-relaxed">
                    Match GHAMSU, EPSU, ZISAM &amp; Associates members across <strong>different</strong>{' '}
                    sub-unions so everyone makes new campus friends!
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy || gx.status !== 'open'}
                  onClick={handleToggleCrossUnion}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 cursor-pointer transition disabled:opacity-50 ${
                    gx.crossUnionMode
                      ? 'bg-[#2F5D46] text-white'
                      : 'bg-[#F3EDE2] text-[#59615C]'
                  }`}
                >
                  {gx.crossUnionMode ? 'ON ✓' : 'OFF'}
                </button>
              </div>
            </div>

            {/* Household Guard Card */}
            <div className="bethany-card p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#C45D3E]" />
                <div>
                  <h3 className="text-base font-semibold">Household Guard (Exclusions)</h3>
                  <p className="text-xs text-[#6B746E]">
                    Prevent spouses, siblings, or housemates from drawing each other!
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {gx.exclusions.map((ex) => {
                  const ma = memberMap.get(ex.a);
                  const mb = memberMap.get(ex.b);
                  return (
                    <div
                      key={ex.id}
                      className="p-3 rounded-xl bg-[#FCEEE9]/70 border border-[#EFCBC0] flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[#1F2421]">
                          {ma?.name || ex.a} ↔ {mb?.name || ex.b}
                        </div>
                        <div className="text-[11px] text-[#A8472B]">{ex.reason}</div>
                      </div>
                      {gx.status === 'open' && (
                        <button
                          onClick={() => handleRemoveExclusion(ex.id)}
                          className="p-1.5 rounded-lg hover:bg-white text-[#A8472B] cursor-pointer"
                          title="Remove rule"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
                {gx.exclusions.length === 0 && (
                  <p className="text-xs text-[#848C87]">No Household Guard exclusions set yet.</p>
                )}
              </div>

              {gx.status === 'open' && (
                <form onSubmit={handleAddExclusion} className="space-y-2.5 pt-2 border-t border-[#EFE8DC]">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={excA}
                      onChange={(e) => setExcA(e.target.value)}
                      className="px-2.5 py-2 bg-white border border-[#E7DFD2] rounded-xl text-xs"
                    >
                      <option value="">Member 1...</option>
                      {gx.participants.map((p) => {
                        const m = memberMap.get(p.memberId);
                        return (
                          <option key={p.memberId} value={p.memberId}>
                            {m?.name}
                          </option>
                        );
                      })}
                    </select>
                    <select
                      value={excB}
                      onChange={(e) => setExcB(e.target.value)}
                      className="px-2.5 py-2 bg-white border border-[#E7DFD2] rounded-xl text-xs"
                    >
                      <option value="">Member 2...</option>
                      {gx.participants.map((p) => {
                        const m = memberMap.get(p.memberId);
                        return (
                          <option key={p.memberId} value={p.memberId}>
                            {m?.name}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={excReason}
                      onChange={(e) => setExcReason(e.target.value)}
                      placeholder="Reason (e.g., Married couple)"
                      className="flex-1 px-3 py-2 bg-white border border-[#E7DFD2] rounded-xl text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy || !excA || !excB || excA === excB}
                      className="px-3.5 py-2 rounded-xl bg-[#C45D3E] hover:bg-[#A8472B] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Organizer Controls Card */}
            <div className="bethany-card p-5 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2F5D46]">
                Steward / Organizer Controls (Demo PIN: 7777)
              </div>

              {gx.status === 'open' ? (
                <button
                  onClick={handleRunDraw}
                  disabled={busy || gx.participants.length < 2}
                  className="w-full py-3 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition shadow-sm disabled:opacity-50"
                >
                  <Shuffle className="w-4 h-4" />
                  Align the Star of Bethlehem (Run Draw)
                </button>
              ) : (
                <div className="space-y-2.5">
                  <button
                    onClick={handleToggleRevealDay}
                    disabled={busy}
                    className="w-full py-2.5 rounded-xl bg-[#C98A2B] hover:bg-[#A66F1C] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <PartyPopper className="w-4 h-4" />
                    {gx.status === 'revealed'
                      ? 'Hide Public Reveal (Back to Secret Mode)'
                      : 'Trigger Alabaster Box Reveal Day!'}
                  </button>

                  <button
                    onClick={handleResetDraw}
                    disabled={busy}
                    className="w-full py-2.5 rounded-xl bg-white hover:bg-[#FCEEE9] border border-[#E7DFD2] text-[#A8472B] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Draw &amp; Re-Open Registration
                  </button>

                  <div className="pt-2 border-t border-[#EFE8DC]">
                    {!auditPairs ? (
                      <button
                        onClick={handleEmergencyAudit}
                        disabled={busy}
                        className="w-full py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EDE2] text-[#59615C] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Emergency Steward Audit (Spoils All Matches!)
                      </button>
                    ) : (
                      <div className="p-3 rounded-xl bg-[#FCEEE9] border border-[#EFCBC0] space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold text-[#A8472B]">
                          <span className="flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" /> Steward Match Sheet
                          </span>
                          <button
                            onClick={() => setAuditPairs(null)}
                            className="underline cursor-pointer"
                          >
                            Hide
                          </button>
                        </div>
                        <div className="space-y-1 max-h-48 overflow-y-auto text-[11px] text-[#3E4641]">
                          {auditPairs.map((pair) => (
                            <div key={pair.giverId} className="flex justify-between gap-2">
                              <span>{pair.giverName}</span>
                              <span>→</span>
                              <span className="font-semibold">{pair.receiverName}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LIVE SUNDAY "LEFT-RIGHT" STORY TELEPROMPTER */}
      {subTab === 'story' && (
        <div className="parchment-scroll rounded-3xl p-6 sm:p-10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5CFA3] pb-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#A66F1C]">
                Bonus Live Sunday Circle Game · MC Teleprompter
              </span>
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#1F2421] mt-1">
                Journey to Bethlehem — Left &amp; Right Pass
              </h2>
              <p className="text-xs text-[#5E523D] mt-1">
                Have everyone sit in a circle holding a wrapped gift. Read aloud! Every time you say{' '}
                <strong>LEFT</strong> or <strong>RIGHT</strong>, everyone passes their gift in that
                direction!
              </p>
            </div>
            <div className="text-xs font-mono-code font-bold px-3 py-1.5 rounded-full bg-white/85 border border-[#E5CFA3] text-[#7D5112] self-start">
              Part {storyStep + 1} of {BETHLEHEM_LEFT_RIGHT_STORY.length}
            </div>
          </div>

          <div className="bg-white/90 rounded-2xl p-6 sm:p-8 border border-[#E8D4AE] space-y-4 shadow-xs">
            <h3 className="text-lg font-bold text-[#2F5D46]">
              {BETHLEHEM_LEFT_RIGHT_STORY[storyStep].title}
            </h3>
            <p className="text-lg sm:text-xl leading-loose text-[#1F2421] font-medium">
              {renderHighlightedStory(BETHLEHEM_LEFT_RIGHT_STORY[storyStep].text)}
            </p>
          </div>

          <div className="flex items-center justify-between">
            <button
              onClick={() => setStoryStep((s) => Math.max(0, s - 1))}
              disabled={storyStep === 0}
              className="px-4 py-2.5 rounded-xl bg-white border border-[#DEC9A2] text-sm font-semibold text-[#5E523D] flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" /> Previous Part
            </button>

            <div className="flex gap-1.5">
              {BETHLEHEM_LEFT_RIGHT_STORY.map((p, idx) => (
                <button
                  key={p.id}
                  onClick={() => setStoryStep(idx)}
                  className={`w-2.5 h-2.5 rounded-full transition cursor-pointer ${
                    idx === storyStep ? 'bg-[#2F5D46] w-6' : 'bg-[#D8C29B]'
                  }`}
                />
              ))}
            </div>

            <button
              onClick={() => {
                if (storyStep < BETHLEHEM_LEFT_RIGHT_STORY.length - 1) {
                  setStoryStep((s) => s + 1);
                } else {
                  confetti({ particleCount: 95, spread: 80, origin: { y: 0.6 } });
                  onToast('Unwrap your gifts with joy! Merry fellowship!');
                }
              }}
              className="px-5 py-2.5 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              {storyStep < BETHLEHEM_LEFT_RIGHT_STORY.length - 1 ? (
                <>
                  Next Part <ChevronRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  🎉 Unwrap Gifts!
                </>
              )}
            </button>
          </div>
        </div>
      )}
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
