import React from 'react';
import {
  Gift,
  Calendar,
  Gamepad2,
  MessageCircleHeart,
  Sparkles,
  ArrowRight,
  Users,
  BookOpen,
  Landmark,
  Trophy,
  Plus,
  Crown,
} from 'lucide-react';
import type { ActiveTab, AppState, Member } from '../types';
import { getBiblicalRank, getNehemiahGate, CHARACTER_BADGES } from '../data/bibleContent';
import { SUB_UNION_LIST } from '../data/unions';
import { Avatar } from './Avatar';
import { UnionBadge } from './UnionBadge';

interface CourtyardHomeProps {
  state: AppState;
  currentMember: Member;
  onNavigate: (tab: ActiveTab, eventId?: string) => void;
  onOpenCreateEvent: () => void;
}

export const CourtyardHome: React.FC<CourtyardHomeProps> = ({
  state,
  currentMember,
  onNavigate,
  onOpenCreateEvent,
}) => {
  const rankInfo = getBiblicalRank(currentMember.talents);
  const featuredExchange =
    state.events.find((e) => e.giftExchange && e.status === 'live') ||
    state.events.find((e) => e.giftExchange);

  const wallPct = Math.min(
    100,
    Math.round((state.church.nehemiahStones / state.church.nehemiahGoal) * 100)
  );
  const gateInfo = getNehemiahGate(state.church.nehemiahStones);

  const isInFeaturedExchange = Boolean(
    featuredExchange?.giftExchange?.participants.some((p) => p.memberId === currentMember.id)
  );

  const topHeroes = [...state.members]
    .sort((a, b) => b.talents - a.talents)
    .slice(0, 4);

  const latestPosts = state.posts.slice(0, 3);

  const puPresident = state.members.find((m) =>
    (m.centralRole || '').toLowerCase().includes('pu president')
  );

  const unionStats = SUB_UNION_LIST.map((u) => {
    const unionMembers = state.members.filter((m) => m.union === u.id);
    const president = unionMembers.find((m) =>
      (m.unionRole || '').toLowerCase().includes('president') &&
      !(m.unionRole || '').toLowerCase().includes('vice')
    );
    const totalTalents = unionMembers.reduce((sum, m) => sum + (m.talents || 0), 0);
    return { meta: u, count: unionMembers.length, president, totalTalents };
  });

  return (
    <div className="space-y-6 animate-pop-in">
      {/* Sunlit Welcome Hero */}
      <section className="sunlit-hero rounded-3xl p-5 sm:p-8 relative overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-center">
          <div className="lg:col-span-7 space-y-3.5 sm:space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/90 border border-[#E7DFD2] text-[11px] sm:text-xs font-semibold text-[#2F5D46] shadow-2xs">
                <Sparkles className="w-3.5 h-3.5 text-[#C98A2B] shrink-0" />
                <span className="truncate">{state.church.tagline || state.church.name}</span>
              </div>
              <UnionBadge union={currentMember.union} size="sm" />
              {currentMember.centralRole && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FDF4E3] border border-[#EED7A8] text-[11px] font-bold text-[#8E5B13]">
                  <Crown className="w-3 h-3" /> {currentMember.centralRole}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-bold text-[#1F2421] leading-tight">
              Grace &amp; peace,{' '}
              <span className="text-[#2F5D46]">
                {currentMember.name.split(' ').slice(0, 2).join(' ')}
              </span>
              .
            </h1>

            <p className="text-sm sm:text-base text-[#565F59] max-w-xl leading-relaxed">
              Welcome to <strong>{state.church.hubTitle}</strong> — the unified campus fellowship hub
              for <strong>{state.church.name}</strong> (GHAMSU, EPSU, ZISAM &amp; Associates).
            </p>

            {/* Daily Manna Verse */}
            <div className="p-4 rounded-2xl bg-white/80 border border-[#EAE0CF] flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FDF4E3] text-[#A66F1C] flex items-center justify-center shrink-0 mt-0.5">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A66F1C]">
                  Daily Manna · {state.church.dailyVerse.reference}
                </div>
                <p className="text-sm text-[#323A35] italic mt-0.5 leading-relaxed">
                  “{state.church.dailyVerse.text}”
                </p>
              </div>
            </div>

            {/* Primary CTAs */}
            <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 sm:gap-3 pt-1">
              {featuredExchange && (
                <button
                  onClick={() => onNavigate('exchange', featuredExchange.id)}
                  className="w-full sm:w-auto px-5 py-3 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                >
                  <Gift className="w-4 h-4 text-[#F8D695] shrink-0" />
                  <span>
                    {featuredExchange.giftExchange?.status === 'drawn'
                      ? 'Open My Secret Scroll'
                      : isInFeaturedExchange
                        ? 'Open Sunday’s Gift Exchange'
                        : 'Join Sunday’s Gift Exchange'}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              )}
              <button
                onClick={onOpenCreateEvent}
                className="w-full sm:w-auto px-4 py-3 rounded-xl bg-white hover:bg-[#F3EDE2] text-[#2F5D46] border border-[#D8CCB8] text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Host Any Church Event
              </button>
            </div>
          </div>

          {/* Right Spotlight: Featured Sunday Gift Exchange Card */}
          <div className="lg:col-span-5">
            {featuredExchange && featuredExchange.giftExchange ? (
              <div className="parchment-scroll rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#C98A2B] text-white whitespace-nowrap shrink-0">
                    ★ Featured Exchange
                  </span>
                  <span className="text-[11px] font-mono-code font-medium text-[#7D5112] whitespace-nowrap">
                    {featuredExchange.date} · {featuredExchange.time}
                  </span>
                </div>

                <div>
                  <h2 className="text-xl font-semibold text-[#1F2421]">
                    {featuredExchange.title}
                  </h2>
                  <p className="text-xs text-[#6B5A3E] mt-1">
                    Theme: <strong>{featuredExchange.giftExchange.theme}</strong>
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-white/80 rounded-xl p-2.5 border border-[#EAD7B3]">
                    <div className="text-lg font-bold text-[#1F2421]">
                      {featuredExchange.giftExchange.stats.totalParticipants}
                    </div>
                    <div className="text-[11px] text-[#7D6A4A]">Joined</div>
                  </div>
                  <div className="bg-white/80 rounded-xl p-2.5 border border-[#EAD7B3]">
                    <div className="text-lg font-bold text-[#2F5D46]">
                      {featuredExchange.giftExchange.status === 'open'
                        ? 'Open'
                        : featuredExchange.giftExchange.status === 'drawn'
                          ? 'Drawn!'
                          : 'Revealed'}
                    </div>
                    <div className="text-[11px] text-[#7D6A4A]">Status</div>
                  </div>
                  <div className="bg-white/80 rounded-xl p-2.5 border border-[#EAD7B3]">
                    <div className="text-lg font-bold text-[#C45D3E]">
                      {featuredExchange.giftExchange.exclusions.length}
                    </div>
                    <div className="text-[11px] text-[#7D6A4A]">Guards</div>
                  </div>
                </div>

                <button
                  onClick={() => onNavigate('exchange', featuredExchange.id)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#C98A2B] hover:bg-[#A66F1C] text-white text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
                >
                  Enter The Magi’s Draw
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="bethany-card p-6 text-center space-y-3">
                <Gift className="w-10 h-10 text-[#C98A2B] mx-auto" />
                <h3 className="text-lg font-semibold">No Gift Exchange Active Yet</h3>
                <p className="text-xs text-[#6B746E]">
                  Create any church gathering with The Magi’s Draw module enabled!
                </p>
                <button
                  onClick={onOpenCreateEvent}
                  className="px-4 py-2 rounded-xl bg-[#2F5D46] text-white text-xs font-semibold cursor-pointer"
                >
                  Create Event
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* The 4 Campus Sub-Unions Strip */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#1F2421]">
              {state.church.name} — Four Sub-Unions, One Family
            </h2>
            <p className="text-xs text-[#6B746E]">
              {puPresident ? (
                <>
                  Central Oversight: <strong className="text-[#2F5D46]">{puPresident.name}</strong>{' '}
                  ({puPresident.centralRole}) ·{' '}
                </>
              ) : null}
              Tap any sub-union to view leadership &amp; members
            </p>
          </div>
          <button
            onClick={() => onNavigate('community')}
            className="text-xs font-semibold text-[#2F5D46] hover:underline cursor-pointer"
          >
            View Full Union Structure →
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {unionStats.map(({ meta, count, president, totalTalents }) => (
            <button
              key={meta.id}
              onClick={() => onNavigate('community')}
              className="rounded-2xl p-4 text-left border transition hover:shadow-md cursor-pointer flex flex-col justify-between gap-2.5"
              style={{
                backgroundColor: meta.softBg,
                borderColor: meta.border,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <UnionBadge union={meta.id} size="sm" showSwatches />
                <span className="text-[11px] font-mono-code font-bold text-[#47504A]">
                  {totalTalents} pts
                </span>
              </div>
              <div>
                <div className="text-[11px] font-medium text-[#59615C] line-clamp-1">
                  {meta.fullName}
                </div>
                <div className="text-xs font-semibold text-[#1F2421] mt-1 truncate">
                  Pres: {president ? president.name : 'TBD'}
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#59615C] pt-1.5 border-t border-black/6">
                <span>{count} member{count === 1 ? '' : 's'}</span>
                <span className="font-semibold" style={{ color: meta.textOnLight }}>
                  {meta.colorSummary.split(' · ')[0]}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Cooperative Church Goal ("Nehemiah's Wall") + Member Rank */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Nehemiah's Wall */}
        <div className="lg:col-span-7 bethany-card p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#FCEEE9] text-[#C45D3E] flex items-center justify-center shrink-0">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C45D3E]">
                  Cooperative Church Monument · Nehemiah 4
                </div>
                <h3 className="text-lg font-semibold text-[#1F2421]">
                  Rebuilding Nehemiah’s Wall Together
                </h3>
                <p className="text-xs text-[#6B746E] mt-0.5">
                  Every prayer clicked, gift prepared, post shared, and Bible game played adds stones!
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-2xl font-bold font-serif-display text-[#1F2421]">
                {state.church.nehemiahStones}
              </div>
              <div className="text-[11px] text-[#848C87]">
                of {state.church.nehemiahGoal} stones
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="h-3.5 rounded-full bg-[#F3EDE2] overflow-hidden p-0.5 border border-[#E7DFD2]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#C45D3E] via-[#C98A2B] to-[#2F5D46] transition-all duration-700"
                style={{ width: `${Math.max(6, wallPct)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-[#59615C]">
              <span>
                Current Landmark: <strong className="text-[#2F5D46]">{gateInfo.current.name}</strong>
              </span>
              <span>
                Next Gate: <strong>{gateInfo.next.name}</strong> ({wallPct}%)
              </span>
            </div>
          </div>
        </div>

        {/* Active Member Biblical Place Rank */}
        <div className="lg:col-span-5 bethany-card p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar name={currentMember.name} color={currentMember.avatarColor} size="md" />
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#848C87]">
                  Your Biblical Place Rank
                </div>
                <div className="text-lg font-bold font-serif-display" style={{ color: rankInfo.current.color }}>
                  {rankInfo.current.name}{' '}
                  <span className="text-xs font-sans font-normal text-[#6B746E]">
                    · {rankInfo.current.subtitle}
                  </span>
                </div>
              </div>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-[#FDF4E3] text-[#9B6514] text-sm font-bold">
              {currentMember.talents} Talents
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="h-2.5 rounded-full bg-[#F3EDE2] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(8, rankInfo.progressPct)}%`,
                  backgroundColor: rankInfo.current.color,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#6B746E]">
              <span>
                {currentMember.badges.length} Character Badge{currentMember.badges.length === 1 ? '' : 's'}
              </span>
              <span>
                {rankInfo.next
                  ? `${rankInfo.next.minTalents - currentMember.talents} Talents to ${rankInfo.next.name}`
                  : 'Highest Peak Reached!'}
              </span>
            </div>
          </div>

          {currentMember.badges.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {currentMember.badges.slice(0, 4).map((bId) => {
                const badge = CHARACTER_BADGES[bId];
                if (!badge) return null;
                return (
                  <span
                    key={bId}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold"
                    style={{ backgroundColor: badge.bg, color: badge.text }}
                    title={badge.description}
                  >
                    {badge.emoji} {badge.title}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Three Feature Columns: Events, Upper Room Buzz, Courts of Galilee */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Upcoming Gatherings */}
        <div className="bethany-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#2F5D46]" />
              <h3 className="text-base font-semibold">Church Gatherings</h3>
            </div>
            <button
              onClick={() => onNavigate('gatherings')}
              className="text-xs font-semibold text-[#2F5D46] hover:underline cursor-pointer"
            >
              View all ({state.events.length})
            </button>
          </div>

          <div className="space-y-2.5">
            {state.events.slice(0, 3).map((evt) => (
              <button
                key={evt.id}
                onClick={() =>
                  onNavigate(evt.giftExchange ? 'exchange' : 'gatherings', evt.id)
                }
                className="w-full text-left p-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#EFE8DC] transition cursor-pointer"
              >
                <div className="flex items-center justify-between text-[11px] text-[#6B746E] mb-1">
                  <span className="font-mono-code">{evt.date} · {evt.time}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#2F5D46]">
                    <Users className="w-3 h-3" /> {evt.rsvps.length}
                  </span>
                </div>
                <div className="font-semibold text-sm text-[#1F2421] line-clamp-1">
                  {evt.title}
                </div>
                <div className="flex flex-wrap gap-1 mt-2">
                  {evt.modules.giftExchange && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FDF4E3] text-[#9B6514]">
                      🎁 Magi’s Draw
                    </span>
                  )}
                  {evt.modules.potluck && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E8F1EC] text-[#2F5D46]">
                      🍞 Loaves &amp; Fishes
                    </span>
                  )}
                  {evt.modules.games && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EAF3F7] text-[#2E6F8E]">
                      🎮 Games
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Upper Room Latest */}
        <div className="bethany-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageCircleHeart className="w-5 h-5 text-[#C45D3E]" />
              <h3 className="text-base font-semibold">Upper Room Buzz</h3>
            </div>
            <button
              onClick={() => onNavigate('community')}
              className="text-xs font-semibold text-[#2F5D46] hover:underline cursor-pointer"
            >
              Open Feed
            </button>
          </div>

          <div className="space-y-2.5">
            {latestPosts.map((post) => (
              <button
                key={post.id}
                onClick={() => onNavigate('community')}
                className="w-full text-left p-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#EFE8DC] transition cursor-pointer"
              >
                <div className="flex items-center gap-2 mb-1">
                  <Avatar name={post.authorName} color={post.authorColor} size="xs" />
                  <span className="text-xs font-semibold text-[#1F2421] truncate">
                    {post.authorName}
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-white text-[#6B746E] ml-auto">
                    {post.type}
                  </span>
                </div>
                {post.title && (
                  <div className="text-xs font-semibold text-[#2F5D46] line-clamp-1">
                    {post.title}
                  </div>
                )}
                <p className="text-xs text-[#59615C] line-clamp-2 mt-0.5">{post.content}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Courts of Galilee + Mini Leaderboard */}
        <div className="bethany-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-[#2E6F8E]" />
              <h3 className="text-base font-semibold">Courts of Galilee</h3>
            </div>
            <button
              onClick={() => onNavigate('games')}
              className="text-xs font-semibold text-[#2F5D46] hover:underline cursor-pointer"
            >
              Play Games
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              { name: 'Scrolls of Solomon', sub: 'Bible Trivia', emoji: '📜', bg: '#FDF4E3' },
              { name: 'Walls of Jericho', sub: '7-March Word', emoji: '🎺', bg: '#FCEEE9' },
              { name: 'Who Am I?', sub: '5-Clue Mystery', emoji: '🔍', bg: '#EAF3F7' },
              { name: 'Road to Emmaus', sub: 'Icebreakers', emoji: '🧭', bg: '#E8F1EC' },
            ].map((g) => (
              <button
                key={g.name}
                onClick={() => onNavigate('games')}
                className="p-3 rounded-2xl text-left border border-[#EFE8DC] hover:border-[#D4C4AB] transition cursor-pointer"
                style={{ backgroundColor: g.bg }}
              >
                <div className="text-lg">{g.emoji}</div>
                <div className="text-xs font-bold text-[#1F2421] mt-1">{g.name}</div>
                <div className="text-[11px] text-[#59615C]">{g.sub}</div>
              </button>
            ))}
          </div>

          <div className="pt-2 border-t border-[#EFE8DC]">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#6B746E] mb-2">
              <Trophy className="w-3.5 h-3.5 text-[#C98A2B]" />
              Hall of Heroes (Top Talents)
            </div>
            <div className="space-y-1.5">
              {topHeroes.map((hero, idx) => (
                <div key={hero.id} className="flex items-center gap-2 text-xs">
                  <span className="w-4 font-bold text-[#A66F1C]">#{idx + 1}</span>
                  <Avatar name={hero.name} color={hero.avatarColor} size="xs" />
                  <span className="font-medium text-[#1F2421] truncate flex-1">{hero.name}</span>
                  <span className="font-mono-code font-semibold text-[#2F5D46]">
                    {hero.talents}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
