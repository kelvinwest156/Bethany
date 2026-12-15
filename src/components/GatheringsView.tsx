import React, { useState, useRef } from 'react';
import {
  Calendar,
  MapPin,
  Clock,
  Users,
  Plus,
  Gift,
  UtensilsCrossed,
  MessageSquare,
  Gamepad2,
  CheckCircle2,
  Send,
  Trash2,
} from 'lucide-react';
import type { ActiveTab, AppState, EventCategory, HostScope, Member } from '../types';
import { api } from '../api';
import { SUB_UNION_LIST } from '../data/unions';
import { Avatar } from './Avatar';
import { PinPromptModal } from './PinPromptModal';
import { UnionBadge } from './UnionBadge';

interface GatheringsViewProps {
  state: AppState;
  currentMember: Member;
  selectedEventId: string | null;
  organizerPin: string;
  onSelectEvent: (id: string) => void;
  onOpenCreateEvent: () => void;
  onNavigate: (tab: ActiveTab, eventId?: string) => void;
  onStateUpdate: (state: AppState) => void;
  onToast: (msg: string) => void;
}

const CATEGORY_LABELS: Record<EventCategory, { label: string; emoji: string }> = {
  gift_exchange: { label: 'Gift Exchange', emoji: '🎁' },
  fellowship: { label: 'Fellowship', emoji: '🍞' },
  game_night: { label: 'Game Night', emoji: '🎮' },
  prayer: { label: 'Prayer & Worship', emoji: '🕊️' },
  outreach: { label: 'Outreach', emoji: '💛' },
  retreat: { label: 'Retreat', emoji: '⛰️' },
};

export const GatheringsView: React.FC<GatheringsViewProps> = ({
  state,
  currentMember,
  selectedEventId,
  organizerPin,
  onSelectEvent,
  onOpenCreateEvent,
  onNavigate,
  onStateUpdate,
  onToast,
}) => {
  const [filterCat, setFilterCat] = useState<'all' | EventCategory>('all');
  const [filterUnion, setFilterUnion] = useState<'ANY' | HostScope>('ANY');
  const [rsvpNote, setRsvpNote] = useState('');
  const [potluckName, setPotluckName] = useState('');
  const [potluckCat, setPotluckCat] = useState('Food');
  const [wallText, setWallText] = useState('');
  const [busy, setBusy] = useState(false);
  const [deletePinOpen, setDeletePinOpen] = useState(false);
  const detailsRef = useRef<HTMLDivElement | null>(null);

  const filteredEvents = state.events.filter((e) => {
    const matchCat = filterCat === 'all' || e.category === filterCat;
    const host = e.hostUnion || 'ALL';
    const matchUnion = filterUnion === 'ANY' || host === filterUnion;
    return matchCat && matchUnion;
  });

  const activeEvent =
    filteredEvents.find((e) => e.id === selectedEventId) ||
    state.events.find((e) => e.id === selectedEventId) ||
    filteredEvents[0] ||
    state.events[0] ||
    null;

  const memberMap = new Map(state.members.map((m) => [m.id, m]));
  const myRsvp = activeEvent?.rsvps.find((r) => r.memberId === currentMember.id);

  async function handleRsvp(status: 'going' | 'remove') {
    if (!activeEvent) return;
    setBusy(true);
    try {
      const res = await api.rsvpEvent(activeEvent.id, currentMember.id, status, rsvpNote);
      onStateUpdate(res.state);
      setRsvpNote('');
      onToast(status === 'going' ? 'RSVP confirmed — see you there!' : 'RSVP removed.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update RSVP.');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddPotluck(e: React.FormEvent) {
    e.preventDefault();
    if (!activeEvent || !potluckName.trim()) return;
    setBusy(true);
    try {
      const res = await api.addPotluckItem(
        activeEvent.id,
        potluckName.trim(),
        potluckCat,
        currentMember.id
      );
      onStateUpdate(res.state);
      setPotluckName('');
      onToast('Added to Loaves & Fishes! Thank you for serving.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add item.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleClaim(itemId: string) {
    if (!activeEvent) return;
    setBusy(true);
    try {
      const res = await api.claimPotluckItem(activeEvent.id, itemId, currentMember.id);
      onStateUpdate(res.state);
      onToast('Loaves & Fishes list updated!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update item.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePostWall(e: React.FormEvent) {
    e.preventDefault();
    if (!activeEvent || !wallText.trim()) return;
    setBusy(true);
    try {
      const res = await api.postEventWall(activeEvent.id, currentMember.id, wallText.trim());
      onStateUpdate(res.state);
      setWallText('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not post message.');
    } finally {
      setBusy(false);
    }
  }

  async function executeDeleteEvent(pin: string) {
    if (!activeEvent) return;
    try {
      const res = await api.deleteEvent(activeEvent.id, pin);
      onStateUpdate(res.state);
      onToast('Event deleted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete event.');
    }
  }

  function handleDeleteEvent() {
    if (!activeEvent) return;
    if (organizerPin) {
      executeDeleteEvent(organizerPin);
    } else {
      setDeletePinOpen(true);
    }
  }

  function handlePickEvent(id: string) {
    onSelectEvent(id);
    if (window.innerWidth < 1024) {
      window.setTimeout(() => {
        detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }

  return (
    <div className="space-y-6 animate-pop-in">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#1F2421]">
            Church Gatherings &amp; Programs
          </h1>
          <p className="text-sm text-[#59615C] mt-0.5">
            Create reusable church events anytime — gift exchanges, Agape feasts, vigils, or game nights.
          </p>
        </div>
        <button
          onClick={onOpenCreateEvent}
          className="px-5 py-2.5 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-sm font-semibold flex items-center gap-2 shadow-xs transition cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Create New Gathering
        </button>
      </div>

      {/* Category & Union Scope Filters */}
      <div className="space-y-2">
        <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1 -mx-1 px-1">
          <button
            onClick={() => setFilterUnion('ANY')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${
              filterUnion === 'ANY'
                ? 'bg-[#1F2421] text-white'
                : 'bg-white border border-[#E7DFD2] text-[#59615C]'
            }`}
          >
            All Scopes
          </button>
          <button
            onClick={() => setFilterUnion('ALL')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${
              filterUnion === 'ALL'
                ? 'bg-[#2F5D46] text-white'
                : 'bg-white border border-[#E7DFD2] text-[#59615C]'
            }`}
          >
            Joint Protestant Union
          </button>
          {SUB_UNION_LIST.map((u) => (
            <button
              key={u.id}
              onClick={() => setFilterUnion(u.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 cursor-pointer border ${
                filterUnion === u.id ? 'ring-2 ring-offset-1' : 'opacity-80 hover:opacity-100'
              }`}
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

        <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1 -mx-1 px-1">
          <button
            onClick={() => setFilterCat('all')}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${
              filterCat === 'all'
                ? 'bg-[#2F5D46] text-white'
                : 'bg-white border border-[#E7DFD2] text-[#59615C] hover:border-[#C8B9A0]'
            }`}
          >
            All Categories ({state.events.length})
          </button>
          {(Object.keys(CATEGORY_LABELS) as EventCategory[]).map((cat) => {
            const count = state.events.filter((e) => e.category === cat).length;
            if (count === 0) return null;
            return (
              <button
                key={cat}
                onClick={() => setFilterCat(cat)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${
                  filterCat === cat
                    ? 'bg-[#2F5D46] text-white'
                    : 'bg-white border border-[#E7DFD2] text-[#59615C] hover:border-[#C8B9A0]'
                }`}
              >
                {CATEGORY_LABELS[cat].emoji} {CATEGORY_LABELS[cat].label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Master-Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <div className="lg:col-span-4 space-y-3">
          {filteredEvents.map((evt) => {
            const isSelected = activeEvent?.id === evt.id;
            const cat = CATEGORY_LABELS[evt.category] || { label: 'Event', emoji: '✨' };
            return (
              <button
                key={evt.id}
                onClick={() => handlePickEvent(evt.id)}
                className={`w-full text-left p-4 rounded-2xl border transition cursor-pointer ${
                  isSelected
                    ? 'bg-white border-[#2F5D46] ring-2 ring-[#2F5D46]/12 shadow-sm'
                    : 'bg-white/85 border-[#E7DFD2] hover:border-[#CFC0A7]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full text-white"
                      style={{ backgroundColor: evt.accentColor }}
                    >
                      {cat.emoji} {cat.label}
                    </span>
                    {evt.hostUnion && evt.hostUnion !== 'ALL' ? (
                      <UnionBadge union={evt.hostUnion} size="xs" />
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E8F1EC] text-[#2F5D46]">
                        Joint PU
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-mono-code text-[#6B746E]">{evt.date}</span>
                </div>
                <h3 className="font-semibold text-base text-[#1F2421] leading-snug">
                  {evt.title}
                </h3>
                <p className="text-xs text-[#6B746E] mt-1 line-clamp-2">{evt.subtitle}</p>
                <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[#F3EDE2] text-[11px] text-[#59615C]">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[#2F5D46]" /> {evt.rsvps.length} going
                  </span>
                  <div className="flex gap-1">
                    {evt.modules.giftExchange && <span title="Gift Exchange">🎁</span>}
                    {evt.modules.potluck && <span title="Loaves & Fishes">🍞</span>}
                    {evt.modules.games && <span title="Bible Games">🎮</span>}
                  </div>
                </div>
              </button>
            );
          })}

          {filteredEvents.length === 0 && (
            <div className="bethany-card p-6 text-center space-y-2">
              <p className="text-sm text-[#6B746E]">No gatherings in this category yet.</p>
              <button
                onClick={onOpenCreateEvent}
                className="text-xs font-semibold text-[#2F5D46] underline cursor-pointer"
              >
                Create the first one
              </button>
            </div>
          )}
        </div>

        {/* Right Detail Panel */}
        <div ref={detailsRef} className="lg:col-span-8 space-y-5 scroll-mt-20">
          {activeEvent ? (
            <>
              {/* Hero Card */}
              <div className="bethany-card p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span
                        className="text-xs font-semibold px-3 py-1 rounded-full text-white"
                        style={{ backgroundColor: activeEvent.accentColor }}
                      >
                        {CATEGORY_LABELS[activeEvent.category]?.emoji}{' '}
                        {CATEGORY_LABELS[activeEvent.category]?.label}
                      </span>
                      {activeEvent.hostUnion && activeEvent.hostUnion !== 'ALL' ? (
                        <UnionBadge union={activeEvent.hostUnion} size="sm" showSwatches />
                      ) : (
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#E8F1EC] text-[#2F5D46]">
                          Joint Protestant Union (All 4 Sub-Unions)
                        </span>
                      )}
                      {activeEvent.status === 'live' && (
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#FDF4E3] text-[#A66F1C]">
                          ★ Active Spotlight
                        </span>
                      )}
                    </div>
                    <h2 className="text-2xl font-semibold text-[#1F2421]">{activeEvent.title}</h2>
                    <p className="text-sm text-[#59615C] mt-1">{activeEvent.subtitle}</p>
                  </div>
                  <button
                    onClick={handleDeleteEvent}
                    title="Delete event (Organizer)"
                    className="p-2 rounded-xl text-[#848C87] hover:text-[#A8472B] hover:bg-[#FCEEE9] transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-4 text-xs text-[#47504A] bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#EFE8DC]">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Calendar className="w-4 h-4 text-[#2F5D46]" /> {activeEvent.date}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Clock className="w-4 h-4 text-[#C98A2B]" /> {activeEvent.time}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <MapPin className="w-4 h-4 text-[#C45D3E]" /> {activeEvent.location}
                  </span>
                </div>

                <p className="text-sm text-[#3E4641] leading-relaxed">{activeEvent.description}</p>

                {/* Module Quick Action Buttons */}
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {activeEvent.modules.giftExchange && activeEvent.giftExchange && (
                    <button
                      onClick={() => onNavigate('exchange', activeEvent.id)}
                      className="px-4 py-2.5 rounded-xl bg-[#C98A2B] hover:bg-[#A66F1C] text-white text-xs font-semibold flex items-center gap-2 transition cursor-pointer shadow-xs"
                    >
                      <Gift className="w-4 h-4" />
                      Open The Magi’s Draw ({activeEvent.giftExchange.stats.totalParticipants} joined)
                    </button>
                  )}
                  {activeEvent.modules.games && (
                    <button
                      onClick={() => onNavigate('games')}
                      className="px-4 py-2.5 rounded-xl bg-[#EAF3F7] hover:bg-[#DAEBF3] text-[#245873] text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
                    >
                      <Gamepad2 className="w-4 h-4" />
                      Play Courts of Galilee Games
                    </button>
                  )}
                </div>
              </div>

              {/* RSVP Module ("The Census") */}
              {activeEvent.modules.rsvp && (
                <div className="bethany-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Users className="w-5 h-5 text-[#2F5D46]" />
                      <div>
                        <h3 className="text-base font-semibold">
                          The Census — Attendance ({activeEvent.rsvps.length})
                        </h3>
                        <p className="text-xs text-[#6B746E]">
                          Let the church family know you’re coming!
                        </p>
                      </div>
                    </div>

                    {myRsvp ? (
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E8F1EC] text-[#234735] text-xs font-semibold">
                          <CheckCircle2 className="w-4 h-4" /> You’re Going!
                        </span>
                        <button
                          onClick={() => handleRsvp('remove')}
                          disabled={busy}
                          className="text-xs text-[#848C87] hover:text-[#A8472B] underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 flex-1 sm:flex-initial">
                        <input
                          type="text"
                          value={rsvpNote}
                          onChange={(e) => setRsvpNote(e.target.value)}
                          placeholder="Optional note (e.g., bringing cookies!)"
                          className="px-3 py-2 rounded-xl border border-[#E7DFD2] text-xs flex-1 sm:w-52 bg-white"
                        />
                        <button
                          onClick={() => handleRsvp('going')}
                          disabled={busy}
                          className="px-4 py-2 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-xs font-semibold cursor-pointer shrink-0"
                        >
                          Count Me In!
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {activeEvent.rsvps.map((r) => {
                      const m = memberMap.get(r.memberId);
                      if (!m) return null;
                      return (
                        <div
                          key={r.memberId}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-[#EFE8DC] text-xs"
                          title={r.note || m.group}
                        >
                          <Avatar name={m.name} color={m.avatarColor} size="xs" />
                          <span className="font-medium text-[#1F2421]">{m.name}</span>
                          {r.note && (
                            <span className="text-[11px] text-[#6B746E] hidden sm:inline">
                              · {r.note}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Loaves & Fishes (Potluck / Volunteer Signups) */}
              {activeEvent.modules.potluck && (
                <div className="bethany-card p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <UtensilsCrossed className="w-5 h-5 text-[#C45D3E]" />
                    <div>
                      <h3 className="text-base font-semibold">
                        Loaves &amp; Fishes — Food &amp; Serving Sign-Up
                      </h3>
                      <p className="text-xs text-[#6B746E]">
                        Claim an open item to bring or add a dish/volunteer role you’re offering!
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeEvent.potluckItems.map((item) => {
                      const mine = item.claimedBy === currentMember.id;
                      const claimed = Boolean(item.claimedBy);
                      return (
                        <div
                          key={item.id}
                          className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                            claimed
                              ? 'bg-[#FAF7F2] border-[#E7DFD2]'
                              : 'bg-white border-dashed border-[#D4C4AB]'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#848C87]">
                              {item.category}
                            </span>
                            <div className="text-sm font-semibold text-[#1F2421] truncate">
                              {item.item}
                            </div>
                            <div className="text-xs text-[#59615C] mt-0.5">
                              {claimed ? `Brought by ${item.claimedByName}` : 'Open — needs a volunteer!'}
                            </div>
                          </div>

                          <button
                            onClick={() => handleToggleClaim(item.id)}
                            disabled={busy || (claimed && !mine)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition cursor-pointer ${
                              mine
                                ? 'bg-[#FCEEE9] text-[#A8472B] hover:bg-[#F8DFD6]'
                                : claimed
                                  ? 'bg-[#E8F1EC] text-[#2F5D46] cursor-default'
                                  : 'bg-[#2F5D46] hover:bg-[#234735] text-white'
                            }`}
                          >
                            {mine ? 'Unclaim' : claimed ? 'Claimed ✓' : 'I’ll Bring It'}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <form onSubmit={handleAddPotluck} className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={potluckName}
                      onChange={(e) => setPotluckName(e.target.value)}
                      placeholder="Add something you'll bring or a needed item..."
                      className="flex-1 px-3.5 py-2 bg-white border border-[#E7DFD2] rounded-xl text-xs focus:outline-none focus:border-[#2F5D46]"
                    />
                    <select
                      value={potluckCat}
                      onChange={(e) => setPotluckCat(e.target.value)}
                      className="px-3 py-2 bg-white border border-[#E7DFD2] rounded-xl text-xs"
                    >
                      <option value="Food">Food</option>
                      <option value="Drinks">Drinks</option>
                      <option value="Supplies">Supplies</option>
                      <option value="Vibe">Music / Setup</option>
                    </select>
                    <button
                      type="submit"
                      disabled={busy || !potluckName.trim()}
                      className="px-4 py-2 rounded-xl bg-[#C45D3E] hover:bg-[#A8472B] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      + Add Item
                    </button>
                  </form>
                </div>
              )}

              {/* Event Courtyard Chat Wall */}
              {activeEvent.modules.eventWall && (
                <div className="bethany-card p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-[#2E6F8E]" />
                    <h3 className="text-base font-semibold">Event Courtyard Wall</h3>
                  </div>

                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {activeEvent.wallMessages.map((msg) => {
                      const author = memberMap.get(msg.authorId);
                      return (
                        <div
                          key={msg.id}
                          className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#EFE8DC] flex items-start gap-2.5"
                        >
                          <Avatar
                            name={msg.authorName}
                            color={author?.avatarColor || '#2F5D46'}
                            size="xs"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#1F2421]">
                                {msg.authorName}
                              </span>
                              <span className="text-[10px] text-[#848C87]">
                                {new Date(msg.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                            <p className="text-xs text-[#3E4641] mt-0.5 leading-relaxed">
                              {msg.text}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <form onSubmit={handlePostWall} className="flex gap-2">
                    <input
                      type="text"
                      value={wallText}
                      onChange={(e) => setWallText(e.target.value)}
                      placeholder="Drop an announcement, question, or hype note for this gathering..."
                      className="flex-1 px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-xs focus:outline-none focus:border-[#2F5D46]"
                    />
                    <button
                      type="submit"
                      disabled={busy || !wallText.trim()}
                      className="px-4 py-2.5 rounded-xl bg-[#2E6F8E] hover:bg-[#245873] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send
                    </button>
                  </form>
                </div>
              )}
            </>
          ) : (
            <div className="bethany-card p-10 text-center space-y-3">
              <Calendar className="w-10 h-10 text-[#2F5D46] mx-auto" />
              <h3 className="text-lg font-semibold">No Gatherings Created Yet</h3>
              <button
                onClick={onOpenCreateEvent}
                className="px-5 py-2.5 rounded-xl bg-[#2F5D46] text-white text-sm font-semibold cursor-pointer"
              >
                Create Your First Event
              </button>
            </div>
          )}
        </div>
      </div>
      <PinPromptModal
        isOpen={deletePinOpen}
        title="Delete Church Gathering"
        description="Enter your Steward PIN to remove this event."
        confirmLabel="Delete Event"
        onCancel={() => setDeletePinOpen(false)}
        onConfirm={(pin) => {
          setDeletePinOpen(false);
          executeDeleteEvent(pin);
        }}
      />
    </div>
  );
};
