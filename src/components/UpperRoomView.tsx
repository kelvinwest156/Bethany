import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  MessageCircleHeart,
  Users,
  Send,
  Sparkles,
  BookOpen,
  Search,
  BarChart3,
  HeartHandshake,
  Plus,
  X,
  Crown,
  Building2,
  Edit3,
} from 'lucide-react';
import type { AppState, CommunityChannel, Member, PostType, SubUnionId } from '../types';
import { api } from '../api';
import { CHARACTER_BADGES, FELLOWSHIP_GROUPS, getBiblicalRank } from '../data/bibleContent';
import {
  CENTRAL_EXEC_ROLES,
  SUB_UNION_LIST,
  SUB_UNION_ROLES,
} from '../data/unions';
import { Avatar } from './Avatar';
import { UnionBadge } from './UnionBadge';
import { PinPromptModal } from './PinPromptModal';

interface UpperRoomViewProps {
  state: AppState;
  currentMember: Member;
  organizerPin: string;
  onUnlockOrganizer: (pin: string) => void;
  onStateUpdate: (state: AppState) => void;
  onToast: (msg: string) => void;
}

const CHANNELS: {
  id: 'all' | CommunityChannel;
  name: string;
  emoji: string;
  desc: string;
}[] = [
  { id: 'all', name: 'All Rooms', emoji: '✨', desc: 'Everything happening across Bethany' },
  { id: 'upper-room', name: 'The Upper Room', emoji: '🏡', desc: 'General vibes, recaps & polls' },
  { id: 'mount-olive', name: 'Mount Olive Prayer', emoji: '🫒', desc: 'Prayer requests & standing in faith' },
  { id: 'joppa-market', name: 'Joppa Market', emoji: '🎁', desc: 'Gift exchange buzz & event tips' },
  { id: 'galilee-lounge', name: 'Galilee Lounge', emoji: '🎮', desc: 'Games, banter & Emmaus stories' },
];

const POST_TYPES: { id: PostType; label: string; emoji: string; defaultChannel: CommunityChannel }[] = [
  { id: 'update', label: 'Fellowship Update', emoji: '💬', defaultChannel: 'upper-room' },
  { id: 'prayer', label: 'Prayer Request', emoji: '🙏', defaultChannel: 'mount-olive' },
  { id: 'testimony', label: 'Testimony / Praise', emoji: '🙌', defaultChannel: 'upper-room' },
  { id: 'shoutout', label: 'Appreciation', emoji: '💛', defaultChannel: 'upper-room' },
  { id: 'poll', label: 'Church Poll', emoji: '📊', defaultChannel: 'upper-room' },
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

  // Composer state
  const [postType, setPostType] = useState<PostType>('update');
  const [postChannel, setPostChannel] = useState<CommunityChannel>('upper-room');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [verse, setVerse] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [busy, setBusy] = useState(false);

  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // Directory filters & Barnabas Boost modal
  const [dirSearch, setDirSearch] = useState('');
  const [dirUnion, setDirUnion] = useState<'ALL' | SubUnionId>('ALL');
  const [dirGroup, setDirGroup] = useState('All Groups');
  const [boostTarget, setBoostTarget] = useState<Member | null>(null);
  const [boostMsg, setBoostMsg] = useState('');

  // Leadership Role Editor modal (Steward)
  const [editLeaderMember, setEditLeaderMember] = useState<Member | null>(null);
  const [editUnion, setEditUnion] = useState<SubUnionId>('GHAMSU');
  const [editUnionRole, setEditUnionRole] = useState('Member');
  const [editCentralRole, setEditCentralRole] = useState('');
  const [pendingRoleSavePin, setPendingRoleSavePin] = useState(false);

  const filteredPosts =
    activeChannel === 'all'
      ? state.posts
      : state.posts.filter((p) => p.channel === activeChannel);

  const filteredMembers = state.members.filter((m) => {
    const matchUnion = dirUnion === 'ALL' || m.union === dirUnion;
    const matchSearch =
      m.name.toLowerCase().includes(dirSearch.toLowerCase()) ||
      m.bio.toLowerCase().includes(dirSearch.toLowerCase()) ||
      m.favoriteVerse.toLowerCase().includes(dirSearch.toLowerCase()) ||
      (m.centralRole || '').toLowerCase().includes(dirSearch.toLowerCase()) ||
      (m.unionRole || '').toLowerCase().includes(dirSearch.toLowerCase());
    const matchGroup = dirGroup === 'All Groups' || m.group === dirGroup;
    return matchUnion && matchSearch && matchGroup;
  });

  // Central PU Executive Council members
  const centralCouncil = state.members
    .filter((m) => Boolean(m.centralRole && m.centralRole.trim()))
    .sort((a, b) => {
      const rank = (role: string) => {
        const r = role.toLowerCase();
        if (r === 'pu president') return 0;
        if (r.includes('vice')) return 1;
        if (r.includes('general secretary')) return 2;
        if (r.includes('organizing')) return 3;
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
      onToast(`Updated leadership & union structure for ${editLeaderMember.name}!`);
      setEditLeaderMember(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update role.');
    } finally {
      setBusy(false);
    }
  }

  function handleLeaderFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (organizerPin) {
      saveLeaderRole(organizerPin);
    } else {
      setPendingRoleSavePin(true);
    }
  }

  function handlePickPostType(t: PostType) {
    setPostType(t);
    const meta = POST_TYPES.find((x) => x.id === t);
    if (meta && t === 'prayer') {
      setPostChannel('mount-olive');
    } else if (activeChannel !== 'all') {
      setPostChannel(activeChannel);
    } else if (meta) {
      setPostChannel(meta.defaultChannel);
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
      onToast('Shared in Bethany Community! (+15 Talents & +5 Stones for Nehemiah’s Wall)');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not publish post.');
    } finally {
      setBusy(false);
    }
  }

  async function handleReact(postId: string, reaction: string) {
    try {
      const res = await api.reactPost(postId, currentMember.id, reaction);
      onStateUpdate(res.state);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Reaction failed.');
    }
  }

  async function handleVote(postId: string, optionId: string) {
    try {
      const res = await api.votePoll(postId, currentMember.id, optionId);
      onStateUpdate(res.state);
      onToast('Vote counted!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not vote.');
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
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not post comment.');
    }
  }

  async function handleSendBoost(e: React.FormEvent) {
    e.preventDefault();
    if (!boostTarget || !boostMsg.trim()) return;
    setBusy(true);
    try {
      const res = await api.sendBoost(boostTarget.id, currentMember.id, boostMsg.trim());
      onStateUpdate(res.state);
      onToast(`Sent a Barnabas Boost to ${boostTarget.name}! (+10 Talents & Barnabas’s Heart badge)`);
      setBoostTarget(null);
      setBoostMsg('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not send boost.');
    } finally {
      setBusy(false);
    }
  }

  const memberMap = new Map(state.members.map((m) => [m.id, m]));

  return (
    <div className="space-y-6 animate-pop-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1F2421]">
            The Upper Room — {state.church.name}
          </h1>
          <p className="text-sm text-[#59615C] mt-0.5">
            Fellowship feed, campus union structure (GHAMSU, EPSU, ZISAM &amp; Associates), and directory.
          </p>
        </div>

        <div className="inline-flex bg-[#F3EDE2] p-1 rounded-xl self-start overflow-x-auto max-w-full">
          <button
            onClick={() => setSection('feed')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 ${
              section === 'feed' ? 'bg-white text-[#2F5D46] shadow-xs' : 'text-[#59615C]'
            }`}
          >
            <MessageCircleHeart className="w-4 h-4" />
            Feed
          </button>
          <button
            onClick={() => setSection('unions')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 ${
              section === 'unions' ? 'bg-white text-[#2F5D46] shadow-xs' : 'text-[#59615C]'
            }`}
          >
            <Building2 className="w-4 h-4" />
            Unions &amp; Leaders
          </button>
          <button
            onClick={() => setSection('directory')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 ${
              section === 'directory' ? 'bg-white text-[#2F5D46] shadow-xs' : 'text-[#59615C]'
            }`}
          >
            <Users className="w-4 h-4" />
            Directory ({state.members.length})
          </button>
        </div>
      </div>

      {/* SECTION 1: FELLOWSHIP FEED */}
      {section === 'feed' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* Mobile Horizontal Biblical Rooms Strip */}
          <div className="lg:hidden flex overflow-x-auto no-scrollbar gap-2 pb-1 -mx-1 px-1">
            {CHANNELS.map((ch) => {
              const active = activeChannel === ch.id;
              const count =
                ch.id === 'all'
                  ? state.posts.length
                  : state.posts.filter((p) => p.channel === ch.id).length;
              return (
                <button
                  key={ch.id}
                  onClick={() => {
                    setActiveChannel(ch.id);
                    if (ch.id !== 'all') setPostChannel(ch.id);
                  }}
                  className={`px-3.5 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#2F5D46] text-white border-[#2F5D46]'
                      : 'bg-white border-[#E7DFD2] text-[#1F2421]'
                  }`}
                >
                  <span>{ch.emoji}</span>
                  <span>{ch.name}</span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                      active ? 'bg-white/20 text-white' : 'bg-[#F3EDE2] text-[#59615C]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Desktop Left Channels Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#848C87] px-2 mb-1">
              Biblical Fellowship Rooms
            </div>
            {CHANNELS.map((ch) => {
              const active = activeChannel === ch.id;
              const count =
                ch.id === 'all'
                  ? state.posts.length
                  : state.posts.filter((p) => p.channel === ch.id).length;
              return (
                <button
                  key={ch.id}
                  onClick={() => {
                    setActiveChannel(ch.id);
                    if (ch.id !== 'all') setPostChannel(ch.id);
                  }}
                  className={`w-full text-left p-3 rounded-2xl border cursor-pointer ${
                    active
                      ? 'bg-[#2F5D46] text-white border-[#2F5D46] shadow-xs'
                      : 'bg-white border-[#E7DFD2] text-[#1F2421] hover:border-[#D4C4AB]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold flex items-center gap-1.5">
                      <span>{ch.emoji}</span>
                      {ch.name}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        active ? 'bg-white/20 text-white' : 'bg-[#F3EDE2] text-[#59615C]'
                      }`}
                    >
                      {count}
                    </span>
                  </div>
                  <p className={`text-[11px] mt-1 ${active ? 'text-white/80' : 'text-[#6B746E]'}`}>
                    {ch.desc}
                  </p>
                </button>
              );
            })}
          </aside>

          {/* Main Composer & Posts Stream */}
          <div className="lg:col-span-9 space-y-5">
            {/* Composer Card */}
            <form onSubmit={handlePublishPost} className="bethany-card p-5 space-y-3.5">
              <div className="flex flex-wrap gap-1.5">
                {POST_TYPES.map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() => handlePickPostType(t.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                      postType === t.id
                        ? 'bg-[#E8F1EC] text-[#2F5D46] border border-[#2F5D46]/30'
                        : 'bg-[#FAF7F2] text-[#59615C] hover:bg-[#F3EDE2]'
                    }`}
                  >
                    {t.emoji} {t.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    postType === 'prayer'
                      ? 'Prayer title (e.g., Praying for exam peace!)'
                      : postType === 'poll'
                        ? 'Poll question (e.g., Next joint fellowship theme?)'
                        : 'Optional headline...'
                  }
                  className="sm:col-span-2 px-3.5 py-2 bg-[#FAF7F2] border border-[#E7DFD2] rounded-xl text-xs focus:bg-white focus:outline-none focus:border-[#2F5D46]"
                />
                <select
                  value={postChannel}
                  onChange={(e) => setPostChannel(e.target.value as CommunityChannel)}
                  className="px-3 py-2 bg-[#FAF7F2] border border-[#E7DFD2] rounded-xl text-xs"
                >
                  {CHANNELS.filter((c) => c.id !== 'all').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.emoji} {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <textarea
                rows={2}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={`Share an update, encouragement, or prayer as ${currentMember.name} (${currentMember.union})...`}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#E7DFD2] rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#2F5D46]"
              />

              {/* Dynamic Poll Options */}
              {postType === 'poll' && (
                <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7DFD2] space-y-2">
                  <div className="text-xs font-semibold text-[#2F5D46] flex items-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5" /> Poll Choices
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
                        className="flex-1 px-3 py-1.5 bg-white border border-[#E7DFD2] rounded-lg text-xs"
                      />
                      {pollOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-[#848C87] hover:text-[#A8472B] cursor-pointer"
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
                      className="text-xs font-semibold text-[#2F5D46] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Option
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <BookOpen className="w-4 h-4 text-[#C98A2B] shrink-0" />
                  <input
                    type="text"
                    value={verse}
                    onChange={(e) => setVerse(e.target.value)}
                    placeholder="Optional Scripture tag (e.g., Psalm 133:1)"
                    className="flex-1 px-3 py-1.5 bg-white border border-[#E7DFD2] rounded-xl text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy || !content.trim()}
                  className="px-5 py-2.5 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  Share to Room
                </button>
              </div>
            </form>

            {/* Posts List */}
            <div className="space-y-4">
              {filteredPosts.map((post) => {
                const isPrayer = post.type === 'prayer' || post.channel === 'mount-olive';
                const iAmPraying = post.prayingIds.includes(currentMember.id);
                const totalVotes = post.pollOptions
                  ? post.pollOptions.reduce((sum, o) => sum + o.votes.length, 0)
                  : 0;
                const channelMeta = CHANNELS.find((c) => c.id === post.channel);
                const authorUnion = post.authorUnion || memberMap.get(post.authorId)?.union;

                return (
                  <article key={post.id} className="bethany-card p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={post.authorName} color={post.authorColor} size="sm" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-[#1F2421] truncate">
                              {post.authorName}
                            </span>
                            {authorUnion && <UnionBadge union={authorUnion} size="xs" />}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-[#848C87] mt-0.5">
                            <span>
                              {channelMeta?.emoji} {channelMeta?.name}
                            </span>
                            <span>·</span>
                            <span>{new Date(post.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>

                      {post.verse && (
                        <span className="px-2.5 py-1 rounded-full bg-[#FDF4E3] text-[#9B6514] text-[11px] font-semibold font-mono-code shrink-0">
                          📖 {post.verse}
                        </span>
                      )}
                    </div>

                    {post.title && (
                      <h3 className="text-base sm:text-lg font-bold text-[#1F2421] leading-snug">
                        {post.title}
                      </h3>
                    )}

                    <p className="text-sm text-[#323A35] leading-relaxed whitespace-pre-line">
                      {post.content}
                    </p>

                    {/* Live Poll */}
                    {post.pollOptions && post.pollOptions.length > 0 && (
                      <div className="space-y-2 pt-1">
                        {post.pollOptions.map((opt) => {
                          const voted = opt.votes.includes(currentMember.id);
                          const pct = totalVotes
                            ? Math.round((opt.votes.length / totalVotes) * 100)
                            : 0;
                          return (
                            <button
                              key={opt.id}
                              onClick={() => handleVote(post.id, opt.id)}
                              className={`w-full text-left p-3 rounded-xl border relative overflow-hidden transition cursor-pointer ${
                                voted
                                  ? 'border-[#2F5D46] bg-[#E8F1EC]/40'
                                  : 'border-[#E7DFD2] bg-[#FAF7F2] hover:border-[#C8B9A0]'
                              }`}
                            >
                              <div
                                className="absolute inset-y-0 left-0 bg-[#2F5D46]/12 transition-all duration-500"
                                style={{ width: `${pct}%` }}
                              />
                              <div className="relative flex items-center justify-between text-xs font-semibold">
                                <span className="text-[#1F2421]">
                                  {voted && '✓ '}
                                  {opt.text}
                                </span>
                                <span className="text-[#59615C] font-mono-code">
                                  {opt.votes.length} ({pct}%)
                                </span>
                              </div>
                            </button>
                          );
                        })}
                        <div className="text-[11px] text-[#848C87]">
                          {totalVotes} total vote{totalVotes === 1 ? '' : 's'} · Tap any option to
                          vote or switch
                        </div>
                      </div>
                    )}

                    {/* Prayer Counter + Reactions Bar */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F3EDE2]">
                      {isPrayer && (
                        <button
                          onClick={() => handleReact(post.id, 'pray')}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                            iAmPraying
                              ? 'bg-[#2F5D46] text-white shadow-xs'
                              : 'bg-[#E8F1EC] text-[#234735] hover:bg-[#D7E7DE]'
                          }`}
                        >
                          🙏 {iAmPraying ? 'Praying!' : 'I’m Praying'} ({post.prayingIds.length})
                        </button>
                      )}

                      {(
                        [
                          { key: 'amen', emoji: '🙏', label: 'Amen' },
                          { key: 'love', emoji: '❤️', label: 'Love' },
                          { key: 'joy', emoji: '😂', label: 'Joy' },
                          { key: 'fire', emoji: '🔥', label: 'Fire' },
                        ] as const
                      ).map((r) => {
                        const list = post.reactions[r.key] || [];
                        const active = list.includes(currentMember.id);
                        return (
                          <button
                            key={r.key}
                            onClick={() => handleReact(post.id, r.key)}
                            className={`px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1 transition cursor-pointer ${
                              active
                                ? 'bg-[#FDF4E3] border border-[#E2BA6F] text-[#8E5B13]'
                                : 'bg-[#FAF7F2] border border-[#EFE8DC] text-[#59615C] hover:bg-[#F3EDE2]'
                            }`}
                          >
                            <span>{r.emoji}</span>
                            <span>{r.label}</span>
                            {list.length > 0 && (
                              <span className="font-mono-code font-bold">{list.length}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Comments */}
                    <div className="space-y-2 pt-1">
                      {post.comments.map((c) => (
                        <div
                          key={c.id}
                          className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] text-xs text-[#323A35]"
                        >
                          <span className="font-semibold text-[#1F2421] mr-1.5">
                            {c.authorName}:
                          </span>
                          {c.text}
                        </div>
                      ))}

                      <form
                        onSubmit={(e) => handleComment(e, post.id)}
                        className="flex gap-2 pt-1"
                      >
                        <input
                          type="text"
                          value={commentDrafts[post.id] || ''}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder="Add an encouraging reply..."
                          className="flex-1 px-3 py-2 bg-[#FAF7F2] focus:bg-white border border-[#EFE8DC] focus:border-[#2F5D46] rounded-xl text-xs focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={!(commentDrafts[post.id] || '').trim()}
                          className="px-3 py-2 rounded-xl bg-[#F3EDE2] hover:bg-[#E7DFD2] text-[#2F5D46] text-xs font-semibold cursor-pointer disabled:opacity-40"
                        >
                          Reply
                        </button>
                      </form>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: PROTESTANT UNION COMMUNITY LEADERSHIP & 4 SUB-UNIONS STRUCTURE */}
      {section === 'unions' && (
        <div className="space-y-6 animate-pop-in">
          {/* Top Oversight Card: Central Protestant Union Executive Council */}
          <div className="sunlit-hero rounded-3xl p-5 sm:p-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#9B6514]">
                  <Crown className="w-4 h-4" /> Central Campus Oversight Structure
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#1F2421] mt-1">
                  {state.church.name} — Central Executive Council
                </h2>
                <p className="text-xs sm:text-sm text-[#59615C] mt-0.5">
                  The central Protestant Union leadership headed by the PU President oversees and unites
                  GHAMSU, EPSU, ZISAM &amp; Associates across campus.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {centralCouncil.map((leader) => {
                const isOverallPresident = leader.centralRole.toLowerCase() === 'pu president';
                return (
                  <div
                    key={leader.id}
                    className={`p-4 rounded-2xl border flex items-start gap-3 ${
                      isOverallPresident
                        ? 'bg-white border-[#C98A2B] ring-2 ring-[#C98A2B]/20 shadow-sm'
                        : 'bg-white/90 border-[#E7DFD2]'
                    }`}
                  >
                    <Avatar name={leader.name} color={leader.avatarColor} size="md" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wide ${
                            isOverallPresident ? 'text-[#9B6514]' : 'text-[#2F5D46]'
                          }`}
                        >
                          {isOverallPresident ? '👑 ' : ''}
                          {leader.centralRole}
                        </span>
                        <button
                          onClick={() => openRoleEditor(leader)}
                          className="p-1 rounded-lg text-[#848C87] hover:text-[#2F5D46] hover:bg-[#F3EDE2] cursor-pointer"
                          title="Edit leadership role (Steward)"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="font-bold text-sm text-[#1F2421] truncate mt-0.5">
                        {leader.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <UnionBadge union={leader.union} size="xs" />
                        {leader.unionRole && leader.unionRole !== 'Member' && (
                          <span className="text-[11px] text-[#6B746E] truncate">
                            {leader.unionRole}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              {centralCouncil.length === 0 && (
                <p className="text-xs text-[#6B746E]">
                  No Central Executive officers assigned yet. Edit any member in the Directory to assign
                  the PU President and central executives.
                </p>
              )}
            </div>
          </div>

          {/* 4 Sub-Unions Structure Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {SUB_UNION_LIST.map((u) => {
              const members = state.members.filter((m) => m.union === u.id);
              const president = members.find(
                (m) =>
                  (m.unionRole || '').toLowerCase().includes('president') &&
                  !(m.unionRole || '').toLowerCase().includes('vice')
              );
              const execs = members.filter(
                (m) =>
                  m.id !== president?.id &&
                  m.unionRole &&
                  m.unionRole !== 'Member'
              );
              const totalTalents = members.reduce((sum, m) => sum + (m.talents || 0), 0);

              return (
                <div
                  key={u.id}
                  className="rounded-3xl border overflow-hidden shadow-xs flex flex-col justify-between bg-white"
                  style={{ borderColor: u.border }}
                >
                  {/* Official Sub-Union Brand Header Bar */}
                  <div
                    className="p-5 border-b space-y-2"
                    style={{ backgroundColor: u.softBg, borderColor: u.border }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <UnionBadge union={u.id} size="md" showSwatches />
                      <span className="text-xs font-mono-code font-bold text-[#47504A] bg-white/85 px-2.5 py-1 rounded-full border border-black/8">
                        {members.length} Members · {totalTalents} Talents
                      </span>
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-[#1F2421]">{u.fullName}</h3>
                      <p className="text-xs text-[#59615C] mt-0.5">{u.motto}</p>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-medium text-[#59615C]">
                      <span>Official Colors:</span>
                      <span className="font-semibold text-[#1F2421]">{u.colorSummary}</span>
                    </div>
                  </div>

                  {/* Leadership Roster */}
                  <div className="p-5 space-y-4 flex-1">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#848C87] mb-2">
                        {u.name} President
                      </div>
                      {president ? (
                        <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#EFE8DC] flex items-center gap-3">
                          <Avatar name={president.name} color={president.avatarColor} size="sm" />
                          <div className="flex-1 min-w-0">
                            <div className="font-bold text-sm text-[#1F2421] truncate">
                              {president.name}
                            </div>
                            <div className="text-xs text-[#59615C] truncate">
                              {president.unionRole}
                              {president.centralRole ? ` · ${president.centralRole}` : ''}
                            </div>
                          </div>
                          <button
                            onClick={() => openRoleEditor(president)}
                            className="p-1.5 rounded-lg text-[#848C87] hover:bg-white hover:text-[#2F5D46] cursor-pointer"
                            title="Edit role"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="text-xs text-[#848C87] italic">No President assigned yet.</div>
                      )}
                    </div>

                    {execs.length > 0 && (
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#848C87] mb-2">
                          {u.name} Executives &amp; Leaders
                        </div>
                        <div className="space-y-2">
                          {execs.map((ex) => (
                            <div
                              key={ex.id}
                              className="flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-[#FAF7F2]"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Avatar name={ex.name} color={ex.avatarColor} size="xs" />
                                <span className="font-semibold text-[#1F2421] truncate">
                                  {ex.name}
                                </span>
                              </div>
                              <span className="text-[#59615C] font-medium shrink-0">
                                {ex.unionRole}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="px-5 pb-5">
                    <button
                      onClick={() => {
                        setDirUnion(u.id);
                        setSection('directory');
                      }}
                      className="w-full py-2.5 rounded-xl border text-xs font-bold transition cursor-pointer"
                      style={{
                        backgroundColor: u.softBg,
                        borderColor: u.border,
                        color: u.textOnLight,
                      }}
                    >
                      View All {u.name} Members ({members.length}) →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: FELLOWSHIP DIRECTORY */}
      {section === 'directory' && (
        <div className="space-y-5">
          {/* Sub-Union Quick Filter Pills */}
          <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1 -mx-1 px-1">
            <button
              onClick={() => setDirUnion('ALL')}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${
                dirUnion === 'ALL'
                  ? 'bg-[#2F5D46] text-white'
                  : 'bg-white border border-[#E7DFD2] text-[#59615C]'
              }`}
            >
              All 4 Unions ({state.members.length})
            </button>
            {SUB_UNION_LIST.map((u) => {
              const count = state.members.filter((m) => m.union === u.id).length;
              return (
                <button
                  key={u.id}
                  onClick={() => setDirUnion(u.id)}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold shrink-0 cursor-pointer border ${
                    dirUnion === u.id ? 'ring-2 ring-offset-1' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: u.badgeBg,
                    color: u.badgeText,
                    borderColor: u.badgeRing,
                  }}
                >
                  {u.name} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#848C87] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={dirSearch}
                onChange={(e) => setDirSearch(e.target.value)}
                placeholder="Search students, roles, verses, or bio..."
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm focus:outline-none focus:border-[#2F5D46]"
              />
            </div>
            <select
              value={dirGroup}
              onChange={(e) => setDirGroup(e.target.value)}
              className="px-4 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm"
            >
              <option value="All Groups">All Ministry Wings</option>
              {FELLOWSHIP_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMembers.map((m) => {
              const rank = getBiblicalRank(m.talents);
              return (
                <div
                  key={m.id}
                  className="bethany-card bethany-card-hover p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <Avatar name={m.name} color={m.avatarColor} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-1">
                          <div className="font-bold text-base text-[#1F2421] truncate">
                            {m.name}
                          </div>
                          <button
                            onClick={() => openRoleEditor(m)}
                            className="p-1 rounded-lg text-[#848C87] hover:text-[#2F5D46] hover:bg-[#F3EDE2] cursor-pointer shrink-0"
                            title="Assign Sub-Union or Executive Role"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <UnionBadge union={m.union} size="xs" />
                          {m.centralRole && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FDF4E3] text-[#9B6514]">
                              👑 {m.centralRole}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#59615C] mt-1">
                          {m.unionRole !== 'Member' ? `${m.unionRole} · ` : ''}
                          {m.group}
                        </div>
                        <div className="flex items-center gap-2 mt-1.5">
                          <span
                            className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full text-white"
                            style={{ backgroundColor: rank.current.color }}
                          >
                            {rank.current.name}
                          </span>
                          <span className="text-[11px] font-mono-code font-semibold text-[#8E5B13]">
                            {m.talents} Talents
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-[#59615C] leading-relaxed">{m.bio}</p>

                    <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EFE8DC] text-[11px] text-[#47504A] italic">
                      📖 {m.favoriteVerse}
                    </div>

                    {m.badges.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {m.badges.map((bId) => {
                          const badge = CHARACTER_BADGES[bId];
                          if (!badge) return null;
                          return (
                            <span
                              key={bId}
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: badge.bg, color: badge.text }}
                              title={badge.description}
                            >
                              {badge.emoji} {badge.title}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {m.boostsReceived && m.boostsReceived.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-[#E8F1EC]/60 border border-[#C8DED1] text-[11px] text-[#234735]">
                        <strong>Latest Barnabas Boost</strong> from {m.boostsReceived[0].fromName}: “
                        {m.boostsReceived[0].message}”
                      </div>
                    )}
                  </div>

                  {m.id !== currentMember.id && (
                    <button
                      onClick={() => {
                        setBoostTarget(m);
                        setBoostMsg('');
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-[#FAF7F2] hover:bg-[#E8F1EC] border border-[#E7DFD2] hover:border-[#2F5D46]/40 text-xs font-semibold text-[#2F5D46] flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <HeartHandshake className="w-3.5 h-3.5" />
                      Send Barnabas Boost 🕊️
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Barnabas Boost Encouragement Modal (Portaled to document.body) */}
      {boostTarget &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1F2421]/45 backdrop-blur-xs sm:p-4">
            <form
              onSubmit={handleSendBoost}
              className="bg-[#FFFDF9] border border-[#E7DFD2] rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-md p-6 pb-safe space-y-4 animate-sheet-in"
            >
              <div className="w-10 h-1 rounded-full bg-[#D8CCB8] mx-auto sm:hidden -mt-1" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Avatar name={boostTarget.name} color={boostTarget.avatarColor} size="sm" />
                  <div>
                    <h3 className="text-base font-bold text-[#1F2421]">
                      Send a Barnabas Boost 🕊️
                    </h3>
                    <p className="text-xs text-[#6B746E]">
                      Encourage {boostTarget.name} ({boostTarget.union})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBoostTarget(null)}
                  className="p-1.5 rounded-full hover:bg-[#F3EDE2] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <textarea
                rows={3}
                required
                value={boostMsg}
                onChange={(e) => setBoostMsg(e.target.value)}
                placeholder={`Write a warm thank-you, prayer, or compliment for ${boostTarget.name}...`}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm focus:outline-none focus:border-[#2F5D46]"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBoostTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#D8CCB8] text-xs font-semibold text-[#59615C] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || !boostMsg.trim()}
                  className="px-5 py-2 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Send Encouragement
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Steward Leadership Role Editor Modal */}
      {editLeaderMember &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1F2421]/45 backdrop-blur-xs sm:p-4">
            <form
              onSubmit={handleLeaderFormSubmit}
              className="bg-[#FFFDF9] border border-[#E7DFD2] rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-md p-6 pb-safe space-y-4 animate-sheet-in"
            >
              <div className="w-10 h-1 rounded-full bg-[#D8CCB8] mx-auto sm:hidden -mt-1" />
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#1F2421]">
                    Edit Union &amp; Leadership Role
                  </h3>
                  <p className="text-xs text-[#6B746E]">{editLeaderMember.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditLeaderMember(null)}
                  className="p-1.5 rounded-full hover:bg-[#F3EDE2] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                  Sub-Union
                </label>
                <select
                  value={editUnion}
                  onChange={(e) => setEditUnion(e.target.value as SubUnionId)}
                  className="w-full px-3 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm"
                >
                  {SUB_UNION_LIST.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} — {u.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                  Role inside {editUnion}
                </label>
                <select
                  value={editUnionRole}
                  onChange={(e) => setEditUnionRole(e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm"
                >
                  {SUB_UNION_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                  Central Protestant Union Role (Oversight)
                </label>
                <select
                  value={editCentralRole}
                  onChange={(e) => setEditCentralRole(e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm"
                >
                  {CENTRAL_EXEC_ROLES.map((r) => (
                    <option key={r || 'none'} value={r}>
                      {r || 'None (Not on Central Exec)'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditLeaderMember(null)}
                  className="px-4 py-2.5 rounded-xl border border-[#D8CCB8] text-xs font-semibold text-[#59615C] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Leadership Role
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      <PinPromptModal
        isOpen={pendingRoleSavePin}
        title="Confirm Leadership Update"
        description="Enter your Steward PIN to update Protestant Union leadership roles."
        confirmLabel="Save Role"
        onCancel={() => setPendingRoleSavePin(false)}
        onConfirm={(pin) => {
          setPendingRoleSavePin(false);
          saveLeaderRole(pin);
        }}
      />
    </div>
  );
};
