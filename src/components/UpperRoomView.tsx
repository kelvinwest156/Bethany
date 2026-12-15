import React, { useState } from 'react';
import {
  Send,
  Sparkles,
  BookOpen,
  Search,
  BarChart3,
  HeartHandshake,
  Plus,
  X,
  Crown,
  Edit3,
  MessageSquare,
} from 'lucide-react';
import type { AppState, CommunityChannel, Member, PostType, SubUnionId } from '../types';
import { api } from '../api';
import { CHARACTER_BADGES, getBiblicalRank } from '../data/bibleContent';
import {
  CENTRAL_EXEC_ROLES,
  SUB_UNION_LIST,
  SUB_UNION_ROLES,
} from '../data/unions';
import { Avatar } from './Avatar';
import { UnionBadge } from './UnionBadge';
import { PinPromptModal } from './PinPromptModal';
import { Modal } from './Modal';

interface UpperRoomViewProps {
  state: AppState;
  currentMember: Member;
  organizerPin: string;
  onUnlockOrganizer: (pin: string) => void;
  onStateUpdate: (state: AppState) => void;
  onToast: (msg: string) => void;
}

const CHANNELS: { id: 'all' | CommunityChannel; name: string; emoji: string }[] = [
  { id: 'all', name: 'All', emoji: '✨' },
  { id: 'upper-room', name: 'Upper Room', emoji: '🏡' },
  { id: 'mount-olive', name: 'Prayer Wall', emoji: '🫒' },
  { id: 'joppa-market', name: 'Market', emoji: '🎁' },
  { id: 'galilee-lounge', name: 'Lounge', emoji: '🎮' },
];

const POST_TYPES: { id: PostType; label: string; emoji: string; defaultChannel: CommunityChannel }[] = [
  { id: 'update', label: 'Update', emoji: '💬', defaultChannel: 'upper-room' },
  { id: 'prayer', label: 'Prayer', emoji: '🙏', defaultChannel: 'mount-olive' },
  { id: 'testimony', label: 'Praise', emoji: '🙌', defaultChannel: 'upper-room' },
  { id: 'poll', label: 'Poll', emoji: '📊', defaultChannel: 'upper-room' },
];

export const UpperRoomView: React.FC<UpperRoomViewProps> = ({
  state,
  currentMember,
  organizerPin,
  onUnlockOrganizer,
  onStateUpdate,
  onToast,
}) => {
  const [section, setSection] = useState<'feed' | 'unions' | 'directory'>('feed');
  const [activeChannel, setActiveChannel] = useState<'all' | CommunityChannel>('all');

  // Compose modal
  const [composeOpen, setComposeOpen] = useState(false);
  const [postType, setPostType] = useState<PostType>('update');
  const [postChannel, setPostChannel] = useState<CommunityChannel>('upper-room');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [verse, setVerse] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [busy, setBusy] = useState(false);

  // Expanded comments per post (keeps feed super minimal!)
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // Directory & Modals
  const [dirSearch, setDirSearch] = useState('');
  const [dirUnion, setDirUnion] = useState<'ALL' | SubUnionId>('ALL');
  const [profileModalMember, setProfileModalMember] = useState<Member | null>(null);
  const [boostTarget, setBoostTarget] = useState<Member | null>(null);
  const [boostMsg, setBoostMsg] = useState('');

  // Leadership editor
  const [editLeaderMember, setEditLeaderMember] = useState<Member | null>(null);
  const [editUnion, setEditUnion] = useState<SubUnionId>('GHAMSU');
  const [editUnionRole, setEditUnionRole] = useState('Member');
  const [editCentralRole, setEditCentralRole] = useState('');
  const [pendingRoleSavePin, setPendingRoleSavePin] = useState(false);

  const memberMap = new Map(state.members.map((m) => [m.id, m]));

  const filteredPosts =
    activeChannel === 'all'
      ? state.posts
      : state.posts.filter((p) => p.channel === activeChannel);

  const filteredMembers = state.members.filter((m) => {
    const matchUnion = dirUnion === 'ALL' || m.union === dirUnion;
    const matchSearch =
      m.name.toLowerCase().includes(dirSearch.toLowerCase()) ||
      m.group.toLowerCase().includes(dirSearch.toLowerCase()) ||
      (m.centralRole || '').toLowerCase().includes(dirSearch.toLowerCase()) ||
      (m.unionRole || '').toLowerCase().includes(dirSearch.toLowerCase());
    return matchUnion && matchSearch;
  });

  const centralCouncil = state.members
    .filter((m) => Boolean(m.centralRole && m.centralRole.trim()))
    .sort((a, b) => {
      const rank = (r: string) => {
        const s = r.toLowerCase();
        if (s === 'pu president') return 0;
        if (s.includes('vice')) return 1;
        if (s.includes('general secretary')) return 2;
        if (s.includes('organizing')) return 3;
        return 4;
      };
      return rank(a.centralRole) - rank(b.centralRole);
    });

  function openRoleEditor(m: Member) {
    setEditLeaderMember(m);
    setEditUnion(m.union);
    setEditUnionRole(m.unionRole || 'Member');
    setEditCentralRole(m.centralRole || '');
  }

  async function saveLeaderRole(pin: string) {
    if (!editLeaderMember) return;
    setBusy(true);
    try {
      const res = await api.updateMember(editLeaderMember.id, {
        union: editUnion,
        unionRole: editUnionRole,
        centralRole: editCentralRole,
        organizerPin: pin,
      });
      onUnlockOrganizer(pin);
      onStateUpdate(res.state);
      onToast(`Updated role for ${editLeaderMember.name}.`);
      setEditLeaderMember(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update role.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePublishPost(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setBusy(true);
    try {
      const res = await api.createPost({
        authorId: currentMember.id,
        channel: postChannel,
        type: postType,
        title: title.trim(),
        content: content.trim(),
        verse: verse.trim(),
        pollOptions: postType === 'poll' ? pollOptions.filter((o) => o.trim()) : undefined,
      });
      onStateUpdate(res.state);
      setTitle('');
      setContent('');
      setVerse('');
      setPollOptions(['', '']);
      setComposeOpen(false);
      onToast('Shared! (+15 Talents)');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not publish.');
    } finally {
      setBusy(false);
    }
  }

  async function handleReact(postId: string, reaction: string) {
    try {
      const res = await api.reactPost(postId, currentMember.id, reaction);
      onStateUpdate(res.state);
    } catch {
      // ignore
    }
  }

  async function handleVote(postId: string, optionId: string) {
    try {
      const res = await api.votePoll(postId, currentMember.id, optionId);
      onStateUpdate(res.state);
    } catch {
      // ignore
    }
  }

  async function handleComment(e: React.FormEvent, postId: string) {
    e.preventDefault();
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    try {
      const res = await api.commentPost(postId, currentMember.id, text);
      onStateUpdate(res.state);
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    } catch {
      // ignore
    }
  }

  async function handleSendBoost(e: React.FormEvent) {
    e.preventDefault();
    if (!boostTarget || !boostMsg.trim()) return;
    setBusy(true);
    try {
      const res = await api.sendBoost(boostTarget.id, currentMember.id, boostMsg.trim());
      onStateUpdate(res.state);
      onToast(`Sent Barnabas Boost to ${boostTarget.name}!`);
      setBoostTarget(null);
      setBoostMsg('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not send boost.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-7 animate-enter">
      {/* Clean Header + Minimal Segmented Control */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="micro-label">The Upper Room</span>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111315] mt-0.5">Community</h1>
        </div>

        <div className="inline-flex bg-white border border-black/[0.06] p-1 rounded-full self-start">
          {(
            [
              { id: 'feed', label: 'Feed' },
              { id: 'unions', label: 'Unions' },
              { id: 'directory', label: `Members (${state.members.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSection(tab.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                section === tab.id ? 'bg-[#111315] text-white' : 'text-[#6E7178] hover:text-[#111315]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* SECTION 1: EDITORIAL MINIMAL FEED */}
      {section === 'feed' && (
        <div className="max-w-2xl mx-auto space-y-5">
          {/* Compact 1-Line Compose Trigger (Opens Clean Modal!) */}
          <button
            onClick={() => setComposeOpen(true)}
            className="w-full min-card p-3.5 px-4 flex items-center gap-3 text-left hover:border-black/[0.14] transition cursor-pointer"
          >
            <Avatar name={currentMember.name} color={currentMember.avatarColor} size="sm" />
            <span className="text-sm text-[#8A8E96] flex-1 truncate">
              Share a note, prayer, or poll…
            </span>
            <span className="px-3.5 py-1.5 rounded-full bg-[#111315] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0">
              <Plus className="w-3.5 h-3.5" /> Post
            </span>
          </button>

          {/* Compact Single-Row Room Pills */}
          <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-1">
            {CHANNELS.map((ch) => {
              const active = activeChannel === ch.id;
              return (
                <button
                  key={ch.id}
                  onClick={() => {
                    setActiveChannel(ch.id);
                    if (ch.id !== 'all') setPostChannel(ch.id);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition ${
                    active
                      ? 'bg-[#111315] text-white'
                      : 'bg-white border border-black/[0.06] text-[#6E7178]'
                  }`}
                >
                  <span>{ch.emoji}</span>
                  <span>{ch.name}</span>
                </button>
              );
            })}
          </div>

          {/* Posts */}
          <div className="space-y-4">
            {filteredPosts.map((post) => {
              const isPrayer = post.type === 'prayer' || post.channel === 'mount-olive';
              const iAmPraying = post.prayingIds.includes(currentMember.id);
              const totalVotes = post.pollOptions
                ? post.pollOptions.reduce((sum, o) => sum + o.votes.length, 0)
                : 0;
              const authorUnion = post.authorUnion || memberMap.get(post.authorId)?.union;
              const repliesOpen = Boolean(openComments[post.id]);

              return (
                <article key={post.id} className="min-card p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={post.authorName} color={post.authorColor} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-[#111315] truncate">
                            {post.authorName}
                          </span>
                          {authorUnion && <UnionBadge union={authorUnion} size="xs" />}
                        </div>
                        <div className="text-[11px] text-[#8A8E96]">
                          {new Date(post.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>

                    {post.verse && (
                      <span className="px-2.5 py-1 rounded-full bg-[#F7F6F2] text-[#6E7178] text-[11px] font-mono-code font-medium shrink-0">
                        {post.verse}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    {post.title && (
                      <h3 className="text-base font-bold text-[#111315] leading-snug">
                        {post.title}
                      </h3>
                    )}
                    <p className="text-sm text-[#3F3F46] leading-relaxed whitespace-pre-line">
                      {post.content}
                    </p>
                  </div>

                  {/* Minimal Poll */}
                  {post.pollOptions && post.pollOptions.length > 0 && (
                    <div className="space-y-2">
                      {post.pollOptions.map((opt) => {
                        const voted = opt.votes.includes(currentMember.id);
                        const pct = totalVotes
                          ? Math.round((opt.votes.length / totalVotes) * 100)
                          : 0;
                        return (
                          <button
                            key={opt.id}
                            onClick={() => handleVote(post.id, opt.id)}
                            className={`w-full text-left px-4 py-2.5 rounded-2xl border relative overflow-hidden transition cursor-pointer ${
                              voted ? 'border-[#111315]' : 'border-black/[0.06] bg-[#F7F6F2]'
                            }`}
                          >
                            <div
                              className="absolute inset-y-0 left-0 bg-black/[0.06] transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                            <div className="relative flex items-center justify-between text-xs font-semibold">
                              <span>
                                {voted && '✓ '}
                                {opt.text}
                              </span>
                              <span className="font-mono-code text-[#6E7178]">{pct}%</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Minimal Action Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-black/[0.05]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isPrayer && (
                        <button
                          onClick={() => handleReact(post.id, 'pray')}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                            iAmPraying
                              ? 'bg-[#1F4B38] text-white'
                              : 'bg-[#E8F1EC] text-[#1F4B38]'
                          }`}
                        >
                          🙏 {iAmPraying ? 'Praying' : 'Pray'} · {post.prayingIds.length}
                        </button>
                      )}

                      {(
                        [
                          { key: 'amen', emoji: '🙏' },
                          { key: 'love', emoji: '❤️' },
                          { key: 'joy', emoji: '😂' },
                          { key: 'fire', emoji: '🔥' },
                        ] as const
                      ).map((r) => {
                        const list = post.reactions[r.key] || [];
                        const active = list.includes(currentMember.id);
                        return (
                          <button
                            key={r.key}
                            onClick={() => handleReact(post.id, r.key)}
                            className={`px-2.5 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1 transition cursor-pointer ${
                              active
                                ? 'bg-[#111315] text-white'
                                : 'bg-[#F7F6F2] text-[#52525B] hover:bg-[#EFECE6]'
                            }`}
                          >
                            <span>{r.emoji}</span>
                            {list.length > 0 && (
                              <span className="font-mono-code text-[11px]">{list.length}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      onClick={() =>
                        setOpenComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                      }
                      className="text-xs font-medium text-[#6E7178] hover:text-[#111315] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      {post.comments.length > 0 ? post.comments.length : 'Reply'}
                    </button>
                  </div>

                  {/* Collapsible Comments */}
                  {repliesOpen && (
                    <div className="space-y-2.5 pt-2 animate-enter">
                      {post.comments.map((c) => (
                        <div key={c.id} className="px-3.5 py-2.5 rounded-2xl bg-[#F7F6F2] text-xs">
                          <span className="font-semibold text-[#111315] mr-1.5">
                            {c.authorName}
                          </span>
                          <span className="text-[#3F3F46]">{c.text}</span>
                        </div>
                      ))}

                      <form onSubmit={(e) => handleComment(e, post.id)} className="flex gap-2">
                        <input
                          type="text"
                          value={commentDrafts[post.id] || ''}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder="Write a reply…"
                          className="flex-1 px-4 py-2 bg-[#F7F6F2] rounded-full text-xs focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={!(commentDrafts[post.id] || '').trim()}
                          className="px-3.5 py-2 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer disabled:opacity-35"
                        >
                          Send
                        </button>
                      </form>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 2: CLEAN LEADERSHIP & 4 SUB-UNIONS */}
      {section === 'unions' && (
        <div className="space-y-8 animate-enter">
          {/* Central Executive Council */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#C68728]" />
              <span className="micro-label">{state.church.name} · Central Executive</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {centralCouncil.map((leader) => {
                const isTop = leader.centralRole.toLowerCase() === 'pu president';
                return (
                  <div
                    key={leader.id}
                    className={`min-card p-4 flex items-center gap-3 ${
                      isTop ? 'ring-1 ring-[#C68728]/50' : ''
                    }`}
                  >
                    <Avatar name={leader.name} color={leader.avatarColor} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#92400E] truncate">
                        {leader.centralRole}
                      </div>
                      <div className="text-sm font-bold text-[#111315] truncate">{leader.name}</div>
                      <div className="mt-1">
                        <UnionBadge union={leader.union} size="xs" />
                      </div>
                    </div>
                    <button
                      onClick={() => openRoleEditor(leader)}
                      className="p-2 rounded-full text-[#8A8E96] hover:bg-[#F7F6F2] hover:text-[#111315] cursor-pointer"
                      title="Edit role"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4 Sub-Union Cards */}
          <div className="space-y-3">
            <span className="micro-label">Sub-Union Structures</span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SUB_UNION_LIST.map((u) => {
                const members = state.members.filter((m) => m.union === u.id);
                const president = members.find(
                  (m) =>
                    (m.unionRole || '').toLowerCase().includes('president') &&
                    !(m.unionRole || '').toLowerCase().includes('vice')
                );
                const execs = members.filter(
                  (m) => m.id !== president?.id && m.unionRole && m.unionRole !== 'Member'
                );

                return (
                  <div key={u.id} className="min-card overflow-hidden flex flex-col justify-between">
                    <div
                      className="px-5 py-4 flex items-center justify-between border-b"
                      style={{ backgroundColor: u.softBg, borderColor: u.border }}
                    >
                      <div className="space-y-1">
                        <UnionBadge union={u.id} size="md" showSwatches />
                        <div className="text-xs text-[#52525B] font-medium">{u.fullName}</div>
                      </div>
                      <span className="font-mono-code text-xs font-bold text-[#111315]">
                        {members.length}
                      </span>
                    </div>

                    <div className="p-5 space-y-3 flex-1">
                      {president && (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar
                              name={president.name}
                              color={president.avatarColor}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-[#111315] truncate">
                                {president.name}
                              </div>
                              <div className="text-[11px] text-[#6E7178]">President</div>
                            </div>
                          </div>
                          <button
                            onClick={() => openRoleEditor(president)}
                            className="p-1.5 rounded-full text-[#8A8E96] hover:bg-[#F7F6F2] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {execs.length > 0 && (
                        <div className="space-y-1.5 pt-2 border-t border-black/[0.05]">
                          {execs.map((ex) => (
                            <div
                              key={ex.id}
                              className="flex items-center justify-between text-xs text-[#3F3F46]"
                            >
                              <span className="font-medium truncate">{ex.name}</span>
                              <span className="text-[#8A8E96] shrink-0">{ex.unionRole}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="px-5 pb-4">
                      <button
                        onClick={() => {
                          setDirUnion(u.id);
                          setSection('directory');
                        }}
                        className="w-full py-2 rounded-full bg-[#F7F6F2] hover:bg-[#EFECE6] text-xs font-semibold text-[#111315] cursor-pointer transition"
                      >
                        View {u.name} Members →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: MINIMALIST MEMBER DIRECTORY (Click any card for Profile Modal) */}
      {section === 'directory' && (
        <div className="space-y-5 animate-enter">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8A8E96] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={dirSearch}
                onChange={(e) => setDirSearch(e.target.value)}
                placeholder="Search members…"
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-black/[0.06] rounded-full text-sm focus:outline-none focus:border-[#111315]"
              />
            </div>

            <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-0.5">
              <button
                onClick={() => setDirUnion('ALL')}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${
                  dirUnion === 'ALL'
                    ? 'bg-[#111315] text-white'
                    : 'bg-white border border-black/[0.06] text-[#6E7178]'
                }`}
              >
                All
              </button>
              {SUB_UNION_LIST.map((u) => (
                <button
                  key={u.id}
                  onClick={() => setDirUnion(u.id)}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold shrink-0 cursor-pointer border ${
                    dirUnion === u.id ? 'ring-2 ring-offset-1' : 'opacity-80 hover:opacity-100'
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredMembers.map((m) => {
              const rank = getBiblicalRank(m.talents);
              return (
                <div
                  key={m.id}
                  onClick={() => setProfileModalMember(m)}
                  className="min-card min-card-interactive p-4 flex items-center gap-3.5 cursor-pointer"
                >
                  <Avatar name={m.name} color={m.avatarColor} size="md" />
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-sm text-[#111315] truncate">{m.name}</div>
                    <div className="flex items-center gap-1.5 mt-1">
                      <UnionBadge union={m.union} size="xs" />
                      <span className="text-[11px] text-[#6E7178] truncate">
                        {m.centralRole || (m.unionRole !== 'Member' ? m.unionRole : rank.current.name)}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono-code text-xs font-bold text-[#6E7178] shrink-0">
                    {m.talents}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL: NEW POST COMPOSER */}
      <Modal
        isOpen={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="New Post"
        subtitle={`Posting as ${currentMember.name} (${currentMember.union})`}
        size="md"
      >
        <form onSubmit={handlePublishPost} className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {POST_TYPES.map((t) => (
              <button
                type="button"
                key={t.id}
                onClick={() => {
                  setPostType(t.id);
                  if (t.id === 'prayer') setPostChannel('mount-olive');
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  postType === t.id ? 'bg-[#111315] text-white' : 'bg-[#F7F6F2] text-[#52525B]'
                }`}
              >
                {t.emoji} {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Headline (optional)"
              className="sm:col-span-2 px-3.5 py-2.5 bg-[#F7F6F2] rounded-xl text-sm focus:outline-none"
            />
            <select
              value={postChannel}
              onChange={(e) => setPostChannel(e.target.value as CommunityChannel)}
              className="px-3 py-2.5 bg-[#F7F6F2] rounded-xl text-xs font-medium"
            >
              {CHANNELS.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.name}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={3}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your message…"
            className="w-full px-3.5 py-2.5 bg-[#F7F6F2] rounded-2xl text-sm focus:outline-none"
          />

          {postType === 'poll' && (
            <div className="space-y-2 p-3.5 rounded-2xl bg-[#F7F6F2]">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <BarChart3 className="w-3.5 h-3.5" /> Poll Options
              </div>
              {pollOptions.map((opt, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) =>
                      setPollOptions((prev) =>
                        prev.map((v, i) => (i === idx ? e.target.value : v))
                      )
                    }
                    placeholder={`Option ${idx + 1}`}
                    className="flex-1 px-3 py-2 bg-white rounded-xl text-xs"
                  />
                  {pollOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-[#8A8E96] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {pollOptions.length < 5 && (
                <button
                  type="button"
                  onClick={() => setPollOptions((prev) => [...prev, ''])}
                  className="text-xs font-semibold text-[#1F4B38] cursor-pointer"
                >
                  + Add option
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#C68728] shrink-0" />
            <input
              type="text"
              value={verse}
              onChange={(e) => setVerse(e.target.value)}
              placeholder="Verse tag (optional, e.g. Psalm 133:1)"
              className="flex-1 px-3 py-2 bg-[#F7F6F2] rounded-xl text-xs focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={busy || !content.trim()}
            className="w-full py-3 rounded-full bg-[#111315] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" /> Publish
          </button>
        </form>
      </Modal>

      {/* MODAL: MEMBER PROFILE SHEET */}
      <Modal
        isOpen={Boolean(profileModalMember)}
        onClose={() => setProfileModalMember(null)}
        title={profileModalMember?.name}
        subtitle={
          profileModalMember
            ? `${profileModalMember.union} · ${profileModalMember.group}`
            : ''
        }
        size="sm"
      >
        {profileModalMember && (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <Avatar
                name={profileModalMember.name}
                color={profileModalMember.avatarColor}
                size="lg"
              />
              <div className="space-y-1.5">
                <div className="flex flex-wrap gap-1.5">
                  <UnionBadge union={profileModalMember.union} size="sm" showSwatches />
                  {profileModalMember.centralRole && (
                    <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold">
                      👑 {profileModalMember.centralRole}
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#6E7178]">
                  {getBiblicalRank(profileModalMember.talents).current.name} ·{' '}
                  <strong className="text-[#111315]">{profileModalMember.talents} Talents</strong>
                </div>
              </div>
            </div>

            <p className="text-sm text-[#3F3F46] leading-relaxed">{profileModalMember.bio}</p>

            <div className="p-3.5 rounded-2xl bg-[#F7F6F2] text-xs text-[#52525B] italic">
              “{profileModalMember.favoriteVerse}”
            </div>

            {profileModalMember.badges.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {profileModalMember.badges.map((bId) => {
                  const b = CHARACTER_BADGES[bId];
                  return b ? (
                    <span
                      key={bId}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold"
                      style={{ backgroundColor: b.bg, color: b.text }}
                    >
                      {b.emoji} {b.title}
                    </span>
                  ) : null;
                })}
              </div>
            )}

            {profileModalMember.boostsReceived?.[0] && (
              <div className="p-3 rounded-2xl bg-[#E8F1EC] text-xs text-[#1F4B38]">
                <strong>Barnabas Boost</strong> ({profileModalMember.boostsReceived[0].fromName}): “
                {profileModalMember.boostsReceived[0].message}”
              </div>
            )}

            <div className="flex gap-2 pt-2">
              {profileModalMember.id !== currentMember.id && (
                <button
                  onClick={() => {
                    const target = profileModalMember;
                    setProfileModalMember(null);
                    setBoostTarget(target);
                    setBoostMsg('');
                  }}
                  className="flex-1 py-2.5 rounded-full bg-[#111315] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <HeartHandshake className="w-3.5 h-3.5" /> Barnabas Boost
                </button>
              )}
              <button
                onClick={() => {
                  const target = profileModalMember;
                  setProfileModalMember(null);
                  openRoleEditor(target);
                }}
                className="px-4 py-2.5 rounded-full bg-[#F7F6F2] text-[#111315] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" /> Role
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: BARNABAS BOOST */}
      <Modal
        isOpen={Boolean(boostTarget)}
        onClose={() => setBoostTarget(null)}
        title="Barnabas Boost 🕊️"
        subtitle={boostTarget ? `Encourage ${boostTarget.name}` : ''}
        size="sm"
      >
        <form onSubmit={handleSendBoost} className="space-y-4">
          <textarea
            rows={3}
            required
            value={boostMsg}
            onChange={(e) => setBoostMsg(e.target.value)}
            placeholder="Write a warm note of encouragement…"
            className="w-full px-3.5 py-2.5 bg-[#F7F6F2] rounded-2xl text-sm focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !boostMsg.trim()}
            className="w-full py-3 rounded-full bg-[#111315] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" /> Send Encouragement
          </button>
        </form>
      </Modal>

      {/* MODAL: LEADERSHIP ROLE EDITOR */}
      <Modal
        isOpen={Boolean(editLeaderMember)}
        onClose={() => setEditLeaderMember(null)}
        title="Edit Union & Role"
        subtitle={editLeaderMember?.name}
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (organizerPin) saveLeaderRole(organizerPin);
            else setPendingRoleSavePin(true);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-[#52525B] mb-1.5">Sub-Union</label>
            <select
              value={editUnion}
              onChange={(e) => setEditUnion(e.target.value as SubUnionId)}
              className="w-full px-3.5 py-2.5 bg-[#F7F6F2] rounded-xl text-sm"
            >
              {SUB_UNION_LIST.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#52525B] mb-1.5">
              {editUnion} Role
            </label>
            <select
              value={editUnionRole}
              onChange={(e) => setEditUnionRole(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F7F6F2] rounded-xl text-sm"
            >
              {SUB_UNION_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#52525B] mb-1.5">
              Central PU Oversight Role
            </label>
            <select
              value={editCentralRole}
              onChange={(e) => setEditCentralRole(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F7F6F2] rounded-xl text-sm"
            >
              {CENTRAL_EXEC_ROLES.map((r) => (
                <option key={r || 'none'} value={r}>
                  {r || 'None'}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-full bg-[#111315] text-white text-xs font-semibold cursor-pointer"
          >
            Save Changes
          </button>
        </form>
      </Modal>

      <PinPromptModal
        isOpen={pendingRoleSavePin}
        title="Confirm Leadership Update"
        description="Enter Steward PIN to update roles."
        confirmLabel="Save"
        onCancel={() => setPendingRoleSavePin(false)}
        onConfirm={(pin) => {
          setPendingRoleSavePin(false);
          saveLeaderRole(pin);
        }}
      />
    </div>
  );
};
