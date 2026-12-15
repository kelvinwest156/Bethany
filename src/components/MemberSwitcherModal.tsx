import React, { useState } from 'react';
import { X, UserPlus, Search, Lock, Sparkles, Check, Crown } from 'lucide-react';
import type { Member, AppState, SubUnionId } from '../types';
import { api } from '../api';
import { FELLOWSHIP_GROUPS } from '../data/bibleContent';
import { CENTRAL_EXEC_ROLES, SUB_UNION_LIST, SUB_UNION_ROLES } from '../data/unions';
import { Avatar } from './Avatar';
import { UnionBadge } from './UnionBadge';

interface MemberSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
  members: Member[];
  currentMemberId: string;
  onSelectMember: (id: string) => void;
  onStateUpdate: (state: AppState, newMemberId?: string) => void;
  onToast: (msg: string) => void;
}

export const MemberSwitcherModal: React.FC<MemberSwitcherModalProps> = ({
  isOpen,
  onClose,
  members,
  currentMemberId,
  onSelectMember,
  onStateUpdate,
  onToast,
}) => {
  const [mode, setMode] = useState<'pick' | 'join'>('pick');
  const [search, setSearch] = useState('');
  const [unionFilter, setUnionFilter] = useState<'ALL' | SubUnionId>('ALL');

  const [name, setName] = useState('');
  const [union, setUnion] = useState<SubUnionId>('GHAMSU');
  const [unionRole, setUnionRole] = useState('Member');
  const [centralRole, setCentralRole] = useState('');
  const [group, setGroup] = useState(FELLOWSHIP_GROUPS[2]);
  const [pin, setPin] = useState('');
  const [favoriteVerse, setFavoriteVerse] = useState('');
  const [bio, setBio] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const filtered = members.filter((m) => {
    const matchUnion = unionFilter === 'ALL' || m.union === unionFilter;
    const matchText =
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.union.toLowerCase().includes(search.toLowerCase()) ||
      m.group.toLowerCase().includes(search.toLowerCase()) ||
      (m.centralRole || '').toLowerCase().includes(search.toLowerCase()) ||
      (m.unionRole || '').toLowerCase().includes(search.toLowerCase());
    return matchUnion && matchText;
  });

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.createMember({
        name: name.trim(),
        union,
        unionRole,
        centralRole,
        group,
        pin: pin.trim(),
        favoriteVerse: favoriteVerse.trim(),
        bio: bio.trim(),
      });
      onStateUpdate(res.state, res.member.id);
      onToast(`Welcome to Bethany (${union}), ${res.member.name}! Earned 25 starter Talents.`);
      setName('');
      setPin('');
      setFavoriteVerse('');
      setBio('');
      setUnionRole('Member');
      setCentralRole('');
      setMode('pick');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create profile.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1F2421]/45 backdrop-blur-xs sm:p-4">
      <div className="bg-[#FFFDF9] border border-[#E7DFD2] rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-lg max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden animate-sheet-in pb-safe">
        <div className="w-10 h-1 rounded-full bg-[#D8CCB8] mx-auto mt-2.5 sm:hidden shrink-0" />
        {/* Header */}
        <div className="px-5 sm:px-6 pt-4 sm:pt-5 pb-4 border-b border-[#EFE8DC] flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#1F2421]">Who’s Signing In?</h2>
            <p className="text-xs text-[#6B746E] mt-0.5">
              Select your name or join under your Protestant Union sub-union.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-[#6B746E] hover:bg-[#F3EDE2] hover:text-[#1F2421] transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toggle */}
        <div className="px-5 sm:px-6 pt-4">
          <div className="grid grid-cols-2 gap-1.5 bg-[#F3EDE2] p-1 rounded-xl">
            <button
              onClick={() => {
                setMode('pick');
                setError('');
              }}
              className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                mode === 'pick'
                  ? 'bg-white text-[#2F5D46] shadow-xs'
                  : 'text-[#59615C] hover:text-[#1F2421]'
              }`}
            >
              Members ({members.length})
            </button>
            <button
              onClick={() => {
                setMode('join');
                setError('');
              }}
              className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                mode === 'join'
                  ? 'bg-white text-[#2F5D46] shadow-xs'
                  : 'text-[#59615C] hover:text-[#1F2421]'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              I’m New — Join Hub
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          {mode === 'pick' ? (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#848C87] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, sub-union, or role..."
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm focus:outline-none focus:border-[#2F5D46]"
                />
              </div>

              {/* Quick Sub-Union Filter */}
              <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-0.5">
                <button
                  onClick={() => setUnionFilter('ALL')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer ${
                    unionFilter === 'ALL'
                      ? 'bg-[#2F5D46] text-white'
                      : 'bg-[#F3EDE2] text-[#59615C]'
                  }`}
                >
                  All Unions
                </button>
                {SUB_UNION_LIST.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => setUnionFilter(u.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 cursor-pointer border ${
                      unionFilter === u.id ? 'ring-2 ring-offset-1' : 'opacity-80 hover:opacity-100'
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

              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {filtered.map((m) => {
                  const active = m.id === currentMemberId;
                  return (
                    <button
                      key={m.id}
                      onClick={() => {
                        onSelectMember(m.id);
                        onToast(`Signed in as ${m.name} (${m.union})`);
                        onClose();
                      }}
                      className={`w-full flex items-center gap-3 p-3 rounded-2xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-[#E8F1EC]/70 border-[#2F5D46]'
                          : 'bg-white border-[#EFE8DC] hover:border-[#D4C4AB] hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <Avatar name={m.name} color={m.avatarColor} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-sm text-[#1F2421] truncate">
                            {m.name}
                          </span>
                          <UnionBadge union={m.union} size="xs" />
                          {m.hasPin && (
                            <span title="Protected with personal Scroll PIN">
                              <Lock className="w-3 h-3 text-[#848C87]" />
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[#6B746E]">
                          {m.centralRole && (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-[#9B6514]">
                              <Crown className="w-3 h-3" /> {m.centralRole}
                            </span>
                          )}
                          {m.centralRole && <span>·</span>}
                          <span className="truncate">
                            {m.unionRole !== 'Member' ? m.unionRole : m.group}
                          </span>
                        </div>
                      </div>
                      {active && (
                        <span className="w-6 h-6 rounded-full bg-[#2F5D46] text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
                {filtered.length === 0 && (
                  <div className="text-center py-8 text-sm text-[#6B746E]">
                    No member found matching “{search}”.{' '}
                    <button
                      onClick={() => {
                        setName(search);
                        setMode('join');
                      }}
                      className="text-[#2F5D46] font-semibold underline cursor-pointer"
                    >
                      Add yourself now!
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleJoin} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-[#FCEEE9] border border-[#EFCBC0] text-[#A8472B] text-xs font-medium">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                  Your Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Sis. Abigail Mensah"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm focus:outline-none focus:border-[#2F5D46]"
                />
              </div>

              {/* Required Sub-Union Selector with Official Brand Colors */}
              <div>
                <label className="block text-xs font-semibold text-[#47504A] mb-2">
                  Choose Your Sub-Union * <span className="font-normal text-[#6B746E]">(Everyone belongs to one)</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {SUB_UNION_LIST.map((u) => {
                    const selected = union === u.id;
                    return (
                      <button
                        type="button"
                        key={u.id}
                        onClick={() => setUnion(u.id)}
                        className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                          selected ? 'ring-2 ring-offset-1 shadow-xs' : 'bg-white border-[#E7DFD2]'
                        }`}
                        style={{
                          backgroundColor: selected ? u.softBg : '#FFFFFF',
                          borderColor: selected ? u.badgeRing : '#E7DFD2',
                        }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <UnionBadge union={u.id} size="sm" showSwatches />
                          {selected && <Check className="w-4 h-4 text-[#2F5D46]" />}
                        </div>
                        <div className="text-[11px] text-[#59615C] mt-1.5 line-clamp-1">
                          {u.colorSummary}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                    Role in {union}
                  </label>
                  <select
                    value={unionRole}
                    onChange={(e) => setUnionRole(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm focus:outline-none focus:border-[#2F5D46]"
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
                    PU Central Exec Role (If any)
                  </label>
                  <select
                    value={centralRole}
                    onChange={(e) => setCentralRole(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm focus:outline-none focus:border-[#2F5D46]"
                  >
                    {CENTRAL_EXEC_ROLES.map((r) => (
                      <option key={r || 'none'} value={r}>
                        {r || 'None (General Member)'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                    Ministry Wing / Committee
                  </label>
                  <select
                    value={group}
                    onChange={(e) => setGroup(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm focus:outline-none focus:border-[#2F5D46]"
                  >
                    {FELLOWSHIP_GROUPS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                    Secret Scroll PIN (Optional)
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="4 digits, e.g. 1234"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm font-mono-code focus:outline-none focus:border-[#2F5D46]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                  Favorite Bible Verse (Optional)
                </label>
                <input
                  type="text"
                  value={favoriteVerse}
                  onChange={(e) => setFavoriteVerse(e.target.value)}
                  placeholder="e.g., Philippians 4:13 or Psalm 133:1"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm focus:outline-none focus:border-[#2F5D46]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                  Short Campus Bio (Optional)
                </label>
                <input
                  type="text"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Level 300 Computer Science, choir alto, excited for Sunday!"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm focus:outline-none focus:border-[#2F5D46]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white font-semibold text-sm flex items-center justify-center gap-2 transition shadow-sm cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                {submitting ? 'Creating Your Profile...' : `Join Protestant Union (${union})`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
