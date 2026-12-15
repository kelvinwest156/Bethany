import React, { useState } from 'react';
import {
  Calendar,
  MapPin,
  Clock,
  Plus,
  Gift,
  UtensilsCrossed,
  MessageSquare,
  Gamepad2,
  Check,
  Send,
  Trash2,
} from 'lucide-react';
import type { ActiveTab, AppState, ChurchEvent, HostScope, Member } from '../types';
import { api } from '../api';
import { SUB_UNION_LIST } from '../data/unions';
import { Avatar } from './Avatar';
import { AvatarStack } from './AvatarStack';
import { PinPromptModal } from './PinPromptModal';
import { UnionBadge } from './UnionBadge';
import { Modal } from './Modal';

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
  const [filterUnion, setFilterUnion] = useState<'ANY' | HostScope>('ANY');
  const [openEventId, setOpenEventId] = useState<string | null>(selectedEventId);
  const [modalTab, setModalTab] = useState<'overview' | 'potluck' | 'wall'>('overview');

  const [potluckName, setPotluckName] = useState('');
  const [potluckCat, setPotluckCat] = useState('Food');
  const [wallText, setWallText] = useState('');
  const [busy, setBusy] = useState(false);
  const [deletePinOpen, setDeletePinOpen] = useState(false);

  const memberMap = new Map(state.members.map((m) => [m.id, m]));

  const filteredEvents = state.events.filter((e) => {
    const host = e.hostUnion || 'ALL';
    return filterUnion === 'ANY' || host === filterUnion;
  });

  const activeEvent: ChurchEvent | null =
    state.events.find((e) => e.id === openEventId) || null;
  const myRsvp = activeEvent?.rsvps.find((r) => r.memberId === currentMember.id);

  async function handleQuickRsvp(eventId: string, currentlyGoing: boolean) {
    setBusy(true);
    try {
      const res = await api.rsvpEvent(
        eventId,
        currentMember.id,
        currentlyGoing ? 'remove' : 'going',
        ''
      );
      onStateUpdate(res.state);
      onToast(currentlyGoing ? 'RSVP removed.' : 'You’re going!');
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
      onToast('Item added!');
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
      onToast(err instanceof Error ? err.message : 'Could not post.');
    } finally {
      setBusy(false);
    }
  }

  async function executeDeleteEvent(pin: string) {
    if (!activeEvent) return;
    try {
      const res = await api.deleteEvent(activeEvent.id, pin);
      onStateUpdate(res.state);
      setOpenEventId(null);
      onToast('Event deleted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete.');
    }
  }

  return (
    <div className="space-y-7 animate-enter">
      {/* Minimal Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <span className="micro-label">{state.church.name}</span>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111315] mt-0.5">Events</h1>
        </div>
        <button
          onClick={onOpenCreateEvent}
          className="px-4 py-2.5 rounded-full bg-[#111315] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> New Event
        </button>
      </div>

      {/* Single Clean Filter Row */}
      <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-1">
        <button
          onClick={() => setFilterUnion('ANY')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer transition ${
            filterUnion === 'ANY'
              ? 'bg-[#111315] text-white'
              : 'bg-white border border-black/[0.06] text-[#6E7178]'
          }`}
        >
          All ({state.events.length})
        </button>
        <button
          onClick={() => setFilterUnion('ALL')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer transition ${
            filterUnion === 'ALL'
              ? 'bg-[#1F4B38] text-white'
              : 'bg-white border border-black/[0.06] text-[#6E7178]'
          }`}
        >
          Joint PU
        </button>
        {SUB_UNION_LIST.map((u) => (
          <button
            key={u.id}
            onClick={() => setFilterUnion(u.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer border transition ${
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

      {/* Luma-Style Clean 2-Column Visual Event Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredEvents.map((evt) => {
          const goingMembers = evt.rsvps
            .map((r) => memberMap.get(r.memberId))
            .filter((m): m is Member => Boolean(m));
          const isGoing = evt.rsvps.some((r) => r.memberId === currentMember.id);

          return (
            <div
              key={evt.id}
              onClick={() => {
                onSelectEvent(evt.id);
                setOpenEventId(evt.id);
                setModalTab('overview');
              }}
              className="min-card min-card-interactive p-6 flex flex-col justify-between gap-5 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-code text-[11px] font-medium text-[#6E7178]">
                    {evt.date} · {evt.time}
                  </span>
                  {evt.hostUnion && evt.hostUnion !== 'ALL' ? (
                    <UnionBadge union={evt.hostUnion} size="xs" />
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-[#E8F1EC] text-[#1F4B38] text-[10px] font-semibold">
                      Joint PU
                    </span>
                  )}
                </div>

                <h3 className="text-lg font-bold text-[#111315] leading-snug">{evt.title}</h3>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#6E7178]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {evt.location}
                  </span>
                  {evt.modules.giftExchange && <span>🎁</span>}
                  {evt.modules.potluck && <span>🍞</span>}
                  {evt.modules.games && <span>🎮</span>}
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-black/[0.05]">
                <AvatarStack members={goingMembers} max={4} size="xs" />

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleQuickRsvp(evt.id, isGoing);
                  }}
                  disabled={busy}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                    isGoing
                      ? 'bg-[#E8F1EC] text-[#1F4B38]'
                      : 'bg-[#111315] text-white hover:bg-[#27272A]'
                  }`}
                >
                  {isGoing ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Going
                    </>
                  ) : (
                    'RSVP'
                  )}
                </button>
              </div>
            </div>
          );
        })}

        {filteredEvents.length === 0 && (
          <div className="md:col-span-2 min-card p-12 text-center space-y-3">
            <Calendar className="w-8 h-8 text-[#8A8E96] mx-auto" />
            <p className="text-sm text-[#6E7178]">No events in this filter yet.</p>
            <button
              onClick={onOpenCreateEvent}
              className="px-4 py-2 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer"
            >
              + Create Event
            </button>
          </div>
        )}
      </div>

      {/* EVENT DETAIL MODAL (Apple Invites Sheet) */}
      <Modal
        isOpen={Boolean(activeEvent)}
        onClose={() => setOpenEventId(null)}
        title={activeEvent?.title}
        subtitle={
          activeEvent ? `${activeEvent.date} · ${activeEvent.time} · ${activeEvent.location}` : ''
        }
        size="lg"
      >
        {activeEvent && (
          <div className="space-y-5">
            {/* Clean Modal Tabs */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex bg-[#F7F6F2] p-1 rounded-full">
                <button
                  onClick={() => setModalTab('overview')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    modalTab === 'overview' ? 'bg-white text-[#111315] shadow-2xs' : 'text-[#6E7178]'
                  }`}
                >
                  Overview
                </button>
                {activeEvent.modules.potluck && (
                  <button
                    onClick={() => setModalTab('potluck')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      modalTab === 'potluck'
                        ? 'bg-white text-[#111315] shadow-2xs'
                        : 'text-[#6E7178]'
                    }`}
                  >
                    Loaves ({activeEvent.potluckItems.length})
                  </button>
                )}
                {activeEvent.modules.eventWall && (
                  <button
                    onClick={() => setModalTab('wall')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      modalTab === 'wall' ? 'bg-white text-[#111315] shadow-2xs' : 'text-[#6E7178]'
                    }`}
                  >
                    Wall ({activeEvent.wallMessages.length})
                  </button>
                )}
              </div>

              <button
                onClick={() => {
                  if (organizerPin) executeDeleteEvent(organizerPin);
                  else setDeletePinOpen(true);
                }}
                className="p-2 rounded-full text-[#8A8E96] hover:text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                title="Delete event"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {modalTab === 'overview' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  {activeEvent.hostUnion && activeEvent.hostUnion !== 'ALL' ? (
                    <UnionBadge union={activeEvent.hostUnion} size="sm" showSwatches />
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-[#E8F1EC] text-[#1F4B38] text-xs font-semibold">
                      Joint Protestant Union
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-xs text-[#6E7178]">
                    <Clock className="w-3.5 h-3.5" /> {activeEvent.time}
                  </span>
                </div>

                <p className="text-sm text-[#3F3F46] leading-relaxed">{activeEvent.description}</p>

                {/* Primary Actions */}
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleQuickRsvp(activeEvent.id, Boolean(myRsvp))}
                    disabled={busy}
                    className={`px-5 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      myRsvp
                        ? 'bg-[#E8F1EC] text-[#1F4B38]'
                        : 'bg-[#111315] text-white'
                    }`}
                  >
                    {myRsvp ? '✓ Going (Tap to cancel)' : 'Count Me In'}
                  </button>

                  {activeEvent.modules.giftExchange && activeEvent.giftExchange && (
                    <button
                      onClick={() => {
                        setOpenEventId(null);
                        onNavigate('exchange', activeEvent.id);
                      }}
                      className="px-4 py-2.5 rounded-full bg-[#C68728] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Gift className="w-3.5 h-3.5" /> Magi’s Draw
                    </button>
                  )}

                  {activeEvent.modules.games && (
                    <button
                      onClick={() => {
                        setOpenEventId(null);
                        onNavigate('games');
                      }}
                      className="px-4 py-2.5 rounded-full bg-[#F7F6F2] text-[#111315] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Gamepad2 className="w-3.5 h-3.5" /> Play Games
                    </button>
                  )}
                </div>

                {/* Attendees */}
                <div className="space-y-2 pt-3 border-t border-black/[0.05]">
                  <div className="micro-label">Going ({activeEvent.rsvps.length})</div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeEvent.rsvps.map((r) => {
                      const m = memberMap.get(r.memberId);
                      if (!m) return null;
                      return (
                        <span
                          key={r.memberId}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F7F6F2] text-xs font-medium"
                        >
                          <Avatar name={m.name} color={m.avatarColor} size="xs" />
                          {m.name}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {modalTab === 'potluck' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  {activeEvent.potluckItems.map((item) => {
                    const mine = item.claimedBy === currentMember.id;
                    const claimed = Boolean(item.claimedBy);
                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-2xl bg-[#F7F6F2] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#111315] truncate">
                            {item.item}
                          </div>
                          <div className="text-[11px] text-[#6E7178]">
                            {claimed ? item.claimedByName : 'Open'}
                          </div>
                        </div>
                        <button
                          onClick={() => handleToggleClaim(item.id)}
                          disabled={busy || (claimed && !mine)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${
                            mine
                              ? 'bg-[#FEF2F2] text-[#991B1B]'
                              : claimed
                                ? 'bg-[#E8F1EC] text-[#1F4B38]'
                                : 'bg-[#111315] text-white'
                          }`}
                        >
                          {mine ? 'Unclaim' : claimed ? 'Claimed' : 'Claim'}
                        </button>
                      </div>
                    );
                  })}
                  {activeEvent.potluckItems.length === 0 && (
                    <p className="text-xs text-[#8A8E96] text-center py-4">
                      No items listed yet. Add something below!
                    </p>
                  )}
                </div>

                <form onSubmit={handleAddPotluck} className="flex gap-2">
                  <input
                    type="text"
                    value={potluckName}
                    onChange={(e) => setPotluckName(e.target.value)}
                    placeholder="Add dish, drink, or supply…"
                    className="flex-1 px-3.5 py-2 bg-[#F7F6F2] rounded-full text-xs focus:outline-none"
                  />
                  <select
                    value={potluckCat}
                    onChange={(e) => setPotluckCat(e.target.value)}
                    className="px-3 py-2 bg-[#F7F6F2] rounded-full text-xs"
                  >
                    <option value="Food">Food</option>
                    <option value="Drinks">Drinks</option>
                    <option value="Supplies">Supplies</option>
                  </select>
                  <button
                    type="submit"
                    disabled={busy || !potluckName.trim()}
                    className="px-4 py-2 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
                  >
                    <UtensilsCrossed className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            )}

            {modalTab === 'wall' && (
              <div className="space-y-4">
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {activeEvent.wallMessages.map((msg) => {
                    const author = memberMap.get(msg.authorId);
                    return (
                      <div key={msg.id} className="p-3 rounded-2xl bg-[#F7F6F2] flex items-start gap-2.5">
                        <Avatar
                          name={msg.authorName}
                          color={author?.avatarColor || '#1F4B38'}
                          size="xs"
                        />
                        <div className="text-xs">
                          <span className="font-bold text-[#111315] mr-1.5">{msg.authorName}</span>
                          <span className="text-[#3F3F46]">{msg.text}</span>
                        </div>
                      </div>
                    );
                  })}
                  {activeEvent.wallMessages.length === 0 && (
                    <div className="text-center py-6 text-xs text-[#8A8E96]">
                      <MessageSquare className="w-5 h-5 mx-auto mb-1 opacity-50" />
                      No messages yet.
                    </div>
                  )}
                </div>

                <form onSubmit={handlePostWall} className="flex gap-2">
                  <input
                    type="text"
                    value={wallText}
                    onChange={(e) => setWallText(e.target.value)}
                    placeholder="Say something…"
                    className="flex-1 px-4 py-2.5 bg-[#F7F6F2] rounded-full text-xs focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busy || !wallText.trim()}
                    className="w-10 h-10 rounded-full bg-[#111315] text-white flex items-center justify-center cursor-pointer disabled:opacity-40 shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </Modal>

      <PinPromptModal
        isOpen={deletePinOpen}
        title="Delete Event"
        description="Enter Steward PIN to remove this gathering."
        confirmLabel="Delete"
        onCancel={() => setDeletePinOpen(false)}
        onConfirm={(pin) => {
          setDeletePinOpen(false);
          executeDeleteEvent(pin);
        }}
      />
    </div>
  );
};
