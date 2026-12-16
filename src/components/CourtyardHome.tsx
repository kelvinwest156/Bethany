import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Crown,
  Gift,
  MapPin,
  Plus,
  Sparkles,
  Trophy,
  Tv,
} from 'lucide-react';
import type { ActiveTab, AppState, Member, SubUnionId } from '../types';
import { getBiblicalRank, getNehemiahGate } from '../data/bibleContent';
import { SUB_UNIONS, SUB_UNION_LIST } from '../data/unions';
import { Avatar } from './Avatar';
import { AvatarStack } from './AvatarStack';
import { UnionBadge } from './UnionBadge';
import { Modal } from './Modal';

interface CourtyardHomeProps {
  state: AppState;
  currentMember: Member;
  onNavigate: (tab: ActiveTab, eventId?: string) => void;
  onOpenCreateEvent: () => void;
  onWatchLiveRoom?: (pin: string) => void;
}

export const CourtyardHome: React.FC<CourtyardHomeProps> = ({
  state,
  currentMember,
  onNavigate,
  onOpenCreateEvent,
  onWatchLiveRoom,
}) => {
  const [verseOpen, setVerseOpen] = useState(false);
  const [selectedUnionModal, setSelectedUnionModal] = useState<SubUnionId | null>(null);

  const firstName = currentMember.name
    .replace(/^(Bro\.|Sis\.|Pastor|Sister|Brother|Elder)\s+/i, '')
    .split(' ')[0];

  const rankInfo = getBiblicalRank(currentMember.talents);
  const featuredExchange =
    state.events.find((e) => e.giftExchange && e.status === 'live') ||
    state.events.find((e) => e.giftExchange);

  const memberMap = new Map(state.members.map((m) => [m.id, m]));
  const exchangeMembers = (featuredExchange?.giftExchange?.participants || [])
    .map((p) => memberMap.get(p.memberId))
    .filter((m): m is Member => Boolean(m));

  const wallPct = Math.min(
    100,
    Math.round((state.church.nehemiahStones / state.church.nehemiahGoal) * 100)
  );
  const gateInfo = getNehemiahGate(state.church.nehemiahStones);

  const puPresident = state.members.find((m) =>
    (m.centralRole || '').toLowerCase().includes('pu president')
  );

  const unionStats = SUB_UNION_LIST.map((u) => {
    const members = state.members.filter((m) => m.union === u.id);
    const president = members.find(
      (m) =>
        (m.unionRole || '').toLowerCase().includes('president') &&
        !(m.unionRole || '').toLowerCase().includes('vice')
    );
    const execs = members.filter(
      (m) => m.id !== president?.id && m.unionRole && m.unionRole !== 'Member'
    );
    const totalTalents = members.reduce((sum, m) => sum + (m.talents || 0), 0);
    return { meta: u, members, president, execs, totalTalents };
  });

  const modalUnionData = selectedUnionModal
    ? unionStats.find((u) => u.meta.id === selectedUnionModal) || null
    : null;

  const ongoingLiveRoom =
    (state.liveRooms || []).find((r) => r.status === 'question' || r.status === 'reveal') ||
    (state.liveRooms || [])[0] ||
    null;

  return (
    <div className="space-y-8 sm:space-y-10 animate-enter">
      {/* Minimal Open Header — Zero Box Clutter */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="micro-label">{state.church.name}</span>
            <UnionBadge union={currentMember.union} size="xs" />
            {currentMember.centralRole && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10px] font-semibold">
                <Crown className="w-2.5 h-2.5" /> {currentMember.centralRole}
              </span>
            )}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#111315] tracking-tight">
            Peace, {firstName}.
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setVerseOpen(true)}
            className="px-3.5 py-2 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.06] text-xs font-medium text-[#52525B] inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#C68728]" />
            {state.church.dailyVerse.reference}
          </button>
          <button
            onClick={onOpenCreateEvent}
            className="px-4 py-2 rounded-full bg-[#111315] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Event
          </button>
        </div>
      </section>

      {/* Minimal Live Game Spectator Strip (All Sub-Unions Can Watch) */}
      {ongoingLiveRoom && onWatchLiveRoom && (
        <button
          type="button"
          onClick={() => onWatchLiveRoom(ongoingLiveRoom.code)}
          className="w-full min-card min-card-interactive px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#FEF2F2] text-[#B9382C] flex items-center justify-center shrink-0">
              <Tv className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#B9382C]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#B9382C] animate-pulse" />
                  {ongoingLiveRoom.status === 'lobby' ? 'Live Lobby' : 'Ongoing Game'}
                </span>
                {ongoingLiveRoom.restrictedUnion && (
                  <span className="text-[10px] font-semibold text-[#92400E] bg-[#FEF3C7] px-2 py-0.5 rounded-full">
                    {ongoingLiveRoom.restrictedUnion} Only · Watchable
                  </span>
                )}
              </div>
              <div className="text-xs sm:text-sm font-bold text-[#111315] truncate mt-0.5">
                {ongoingLiveRoom.title}
              </div>
            </div>
          </div>
          <span className="px-3.5 py-1.5 rounded-full bg-[#111315] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0">
            Watch Live <ArrowRight className="w-3 h-3" />
          </span>
        </button>
      )}

      {/* Luma / Apple-Invites Featured Exchange Card */}
      {featuredExchange && featuredExchange.giftExchange && (
        <section className="invite-canvas rounded-[28px] p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3.5 max-w-xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#111315] text-white text-[10px] font-semibold uppercase tracking-wider">
                  <Sparkles className="w-3 h-3 text-[#F8D695]" />
                  {featuredExchange.giftExchange.status === 'open'
                    ? 'Open Now'
                    : featuredExchange.giftExchange.status === 'drawn'
                      ? 'Scrolls Sealed'
                      : 'Revealed'}
                </span>
                <span className="font-mono-code text-xs text-[#6E7178]">
                  {featuredExchange.date} · {featuredExchange.time}
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-bold text-[#111315] leading-snug">
                {featuredExchange.title}
              </h2>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#6E7178]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#1F4B38]" />
                  {featuredExchange.location}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Gift className="w-3.5 h-3.5 text-[#C68728]" />
                  Gold · Frankincense · Myrrh
                </span>
              </div>
            </div>

            <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-4 pt-3 md:pt-0 border-t md:border-t-0 border-black/[0.06]">
              <div className="flex items-center gap-2.5">
                <AvatarStack members={exchangeMembers} max={5} size="sm" />
              </div>

              <button
                onClick={() => onNavigate('exchange', featuredExchange.id)}
                className="px-5 py-3 rounded-full bg-[#1F4B38] hover:bg-[#173A2B] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer shadow-sm shrink-0"
              >
                {featuredExchange.giftExchange.status === 'drawn'
                  ? 'Open My Scroll'
                  : 'Magi’s Draw'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 4 Sub-Unions Minimal Visual Dock (Tap any tile for modal) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="micro-label">The Four Sub-Unions</span>
            {puPresident && (
              <span className="hidden sm:inline text-xs text-[#6E7178]">
                · Pres. {puPresident.name}
              </span>
            )}
          </div>
          <button
            onClick={() => onNavigate('community')}
            className="text-xs font-medium text-[#6E7178] hover:text-[#111315] transition cursor-pointer"
          >
            Leadership →
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {unionStats.map(({ meta, members, totalTalents }) => (
            <button
              key={meta.id}
              onClick={() => setSelectedUnionModal(meta.id)}
              className="min-card min-card-interactive p-4 text-left flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <UnionBadge union={meta.id} size="sm" showSwatches />
                <span className="font-mono-code text-[11px] font-semibold text-[#6E7178]">
                  {totalTalents}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <AvatarStack members={members} max={3} size="xs" />
                <span className="text-[11px] text-[#8A8E96]">{members.length}</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Clean Minimal Bento Glance: Nehemiah's Wall + Quick Games */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Nehemiah's Wall & Rank */}
        <div className="md:col-span-5 min-card p-5 flex flex-col justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="micro-label">Nehemiah’s Wall</span>
              <span className="font-mono-code text-xs font-semibold text-[#111315]">
                {state.church.nehemiahStones}/{state.church.nehemiahGoal}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#EFECE6] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1F4B38] transition-all duration-700"
                style={{ width: `${Math.max(6, wallPct)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#6E7178]">
              <span>{gateInfo.current.name}</span>
              <span>{wallPct}%</span>
            </div>
          </div>

          <div className="pt-4 border-t border-black/[0.05] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Avatar name={currentMember.name} color={currentMember.avatarColor} size="sm" />
              <div>
                <div className="text-xs font-bold text-[#111315]">{rankInfo.current.name}</div>
                <div className="text-[11px] text-[#6E7178]">{currentMember.talents} Talents</div>
              </div>
            </div>
            <button
              onClick={() => onNavigate('games')}
              className="px-3 py-1.5 rounded-full bg-[#F7F6F2] hover:bg-[#EFECE6] text-xs font-semibold text-[#111315] inline-flex items-center gap-1 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-[#C68728]" /> Cup
            </button>
          </div>
        </div>

        {/* Courts of Galilee 4-Icon Quick Launch */}
        <div className="md:col-span-7 min-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="micro-label">Courts of Galilee</span>
            <button
              onClick={() => onNavigate('games')}
              className="text-xs font-medium text-[#6E7178] hover:text-[#111315] cursor-pointer"
            >
              Play all →
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { name: 'Mount Carmel', tag: 'Live Room', emoji: '⚡' },
              { name: '1v1 Duels', tag: 'David vs G.', emoji: '⚔️' },
              { name: 'Party Taboo', tag: 'Heads-Up', emoji: '🙌' },
              { name: 'Paul’s Map', tag: 'Bible Atlas', emoji: '🗺️' },
            ].map((g) => (
              <button
                key={g.name}
                onClick={() => onNavigate('games')}
                className="p-3.5 rounded-2xl bg-[#F7F6F2] hover:bg-[#EFECE6] text-left transition cursor-pointer"
              >
                <div className="text-xl">{g.emoji}</div>
                <div className="text-xs font-bold text-[#111315] mt-2">{g.name}</div>
                <div className="text-[11px] text-[#6E7178]">{g.tag}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Editorial Upcoming Events Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="micro-label">Upcoming</span>
          <button
            onClick={() => onNavigate('gatherings')}
            className="text-xs font-medium text-[#6E7178] hover:text-[#111315] cursor-pointer"
          >
            All ({state.events.length}) →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {state.events.slice(0, 3).map((evt) => {
            const going = evt.rsvps
              .map((r) => memberMap.get(r.memberId))
              .filter((m): m is Member => Boolean(m));
            return (
              <button
                key={evt.id}
                onClick={() => onNavigate(evt.giftExchange ? 'exchange' : 'gatherings', evt.id)}
                className="min-card min-card-interactive p-5 text-left flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-code text-[11px] text-[#6E7178] inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {evt.date}
                    </span>
                    {evt.hostUnion && evt.hostUnion !== 'ALL' ? (
                      <UnionBadge union={evt.hostUnion} size="xs" />
                    ) : (
                      <span className="text-[10px] font-semibold text-[#1F4B38]">Joint PU</span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-[#111315] line-clamp-2 leading-snug">
                    {evt.title}
                  </h3>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-black/[0.04]">
                  <AvatarStack members={going} max={4} size="xs" />
                  <ArrowRight className="w-3.5 h-3.5 text-[#8A8E96]" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Daily Manna Modal (keeps home ultra-clean) */}
      <Modal
        isOpen={verseOpen}
        onClose={() => setVerseOpen(false)}
        title="Daily Manna"
        subtitle={state.church.dailyVerse.reference}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-base text-[#111315] leading-relaxed font-medium">
            “{state.church.dailyVerse.text}”
          </p>
          <div className="text-xs font-mono-code text-[#C68728] font-semibold">
            — {state.church.dailyVerse.reference}
          </div>
        </div>
      </Modal>

      {/* Sub-Union Quick Inspector Modal */}
      <Modal
        isOpen={Boolean(modalUnionData)}
        onClose={() => setSelectedUnionModal(null)}
        title={modalUnionData ? `${modalUnionData.meta.name} — ${modalUnionData.meta.fullName}` : ''}
        subtitle={modalUnionData?.meta.colorSummary}
        size="md"
      >
        {modalUnionData && (
          <div className="space-y-5">
            <div
              className="p-4 rounded-2xl border flex items-center justify-between"
              style={{
                backgroundColor: SUB_UNIONS[modalUnionData.meta.id].softBg,
                borderColor: SUB_UNIONS[modalUnionData.meta.id].border,
              }}
            >
              <UnionBadge union={modalUnionData.meta.id} size="md" showSwatches />
              <div className="text-right">
                <div className="text-lg font-bold font-mono-code text-[#111315]">
                  {modalUnionData.totalTalents}
                </div>
                <div className="text-[11px] text-[#6E7178]">Total Talents</div>
              </div>
            </div>

            {modalUnionData.president && (
              <div className="space-y-2">
                <div className="micro-label">Sub-Union President</div>
                <div className="p-3.5 rounded-2xl bg-[#F7F6F2] flex items-center gap-3">
                  <Avatar
                    name={modalUnionData.president.name}
                    color={modalUnionData.president.avatarColor}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#111315] truncate">
                      {modalUnionData.president.name}
                    </div>
                    <div className="text-xs text-[#6E7178] truncate">
                      {modalUnionData.president.centralRole || modalUnionData.president.unionRole}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="micro-label">Members ({modalUnionData.members.length})</div>
              <div className="space-y-1.5">
                {modalUnionData.members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F7F6F2]/70 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar name={m.name} color={m.avatarColor} size="xs" />
                      <span className="font-semibold text-[#111315] truncate">{m.name}</span>
                    </div>
                    <span className="text-[#6E7178] shrink-0">
                      {m.unionRole !== 'Member' ? m.unionRole : m.group}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                setSelectedUnionModal(null);
                onNavigate('community');
              }}
              className="w-full py-2.5 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer"
            >
              Open Full Council &amp; Directory
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
};
