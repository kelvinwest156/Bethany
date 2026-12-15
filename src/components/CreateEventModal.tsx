import React, { useState } from 'react';
import { X, CalendarPlus, Gift, Users, UtensilsCrossed, MessageSquare, Gamepad2 } from 'lucide-react';
import type { AppState, EventCategory, HostScope } from '../types';
import { api } from '../api';
import { SUB_UNION_LIST } from '../data/unions';

interface CreateEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentMemberId: string;
  onCreated: (state: AppState, newEventId: string) => void;
  onToast: (msg: string) => void;
}

const CATEGORIES: { id: EventCategory; label: string; emoji: string; color: string }[] = [
  { id: 'gift_exchange', label: 'Gift Exchange', emoji: '🎁', color: '#C98A2B' },
  { id: 'fellowship', label: 'Fellowship & Feast', emoji: '🍞', color: '#2F5D46' },
  { id: 'game_night', label: 'Bible Game Night', emoji: '🎮', color: '#2E6F8E' },
  { id: 'prayer', label: 'Prayer & Worship', emoji: '🕊️', color: '#6E5A9E' },
  { id: 'outreach', label: 'Outreach & Charity', emoji: '💛', color: '#C45D3E' },
  { id: 'retreat', label: 'Youth / Retreat', emoji: '⛰️', color: '#3D7A68' },
];

export const CreateEventModal: React.FC<CreateEventModalProps> = ({
  isOpen,
  onClose,
  currentMemberId,
  onCreated,
  onToast,
}) => {
  const defaultDate = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [hostUnion, setHostUnion] = useState<HostScope>('ALL');
  const [category, setCategory] = useState<EventCategory>('fellowship');
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState('11:30 AM');
  const [location, setLocation] = useState('Campus Sanctuary / Main Hall');
  const [description, setDescription] = useState('');
  const [modules, setModules] = useState({
    giftExchange: false,
    rsvp: true,
    potluck: true,
    eventWall: true,
    games: true,
  });
  const [giftTheme, setGiftTheme] = useState('Wise Men Gifts — Gold, Frankincense & Myrrh');
  const [giftBudget, setGiftBudget] = useState('GHS 50 – 100 / $10 – $20 (or heartfelt handmade)');
  const [crossUnionMode, setCrossUnionMode] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  function handleSelectCategory(cat: EventCategory) {
    setCategory(cat);
    if (cat === 'gift_exchange') {
      setModules((prev) => ({ ...prev, giftExchange: true }));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!title.trim() || !date) {
      setError('Please enter an event name and date.');
      return;
    }
    setBusy(true);
    try {
      const catMeta = CATEGORIES.find((c) => c.id === category);
      const res = await api.createEvent({
        title: title.trim(),
        subtitle: subtitle.trim(),
        hostUnion,
        category,
        date,
        time: time.trim(),
        location: location.trim(),
        description: description.trim(),
        accentColor: catMeta?.color || '#2F5D46',
        createdBy: currentMemberId,
        modules,
        giftTheme,
        giftBudget,
        crossUnionMode,
      });
      onCreated(res.state, res.event.id);
      onToast(`Created "${res.event.title}"! (+10 Stones added to Nehemiah’s Wall)`);
      setTitle('');
      setSubtitle('');
      setDescription('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create event.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1F2421]/45 backdrop-blur-xs sm:p-4">
      <div className="bg-[#FFFDF9] border border-[#E7DFD2] rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-2xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden animate-sheet-in pb-safe">
        <div className="w-10 h-1 rounded-full bg-[#D8CCB8] mx-auto mt-2.5 sm:hidden shrink-0" />
        <div className="px-5 sm:px-6 pt-4 sm:pt-5 pb-4 border-b border-[#EFE8DC] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#E8F1EC] text-[#2F5D46] flex items-center justify-center">
              <CalendarPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-[#1F2421]">Create a New Church Gathering</h2>
              <p className="text-xs text-[#6B746E]">
                Mix &amp; match Bethany features for any Sunday program, hangout, outreach, or exchange.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-[#6B746E] hover:bg-[#F3EDE2] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-[#FCEEE9] text-[#A8472B] text-xs font-medium">
              {error}
            </div>
          )}

          {/* Host Union Scope */}
          <div>
            <label className="block text-xs font-semibold text-[#47504A] mb-2">
              Hosted By (Joint Campus Church or Specific Sub-Union)
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setHostUnion('ALL')}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                  hostUnion === 'ALL'
                    ? 'bg-[#2F5D46] text-white border-[#2F5D46]'
                    : 'bg-white border-[#E7DFD2] text-[#59615C]'
                }`}
              >
                All Protestant Union (Joint)
              </button>
              {SUB_UNION_LIST.map((u) => (
                <button
                  type="button"
                  key={u.id}
                  onClick={() => setHostUnion(u.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                    hostUnion === u.id ? 'ring-2 ring-offset-1' : 'opacity-75 hover:opacity-100'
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

          {/* Category Picker */}
          <div>
            <label className="block text-xs font-semibold text-[#47504A] mb-2">
              Gathering Type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CATEGORIES.map((c) => {
                const active = category === c.id;
                return (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() => handleSelectCategory(c.id)}
                    className={`p-2.5 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                      active
                        ? 'bg-[#E8F1EC] border-[#2F5D46] text-[#1F2421]'
                        : 'bg-white border-[#E7DFD2] text-[#59615C] hover:border-[#D4C4AB]'
                    }`}
                  >
                    <span className="text-base">{c.emoji}</span>
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#47504A] mb-1">
                Event Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Easter Agape Picnic, Youth Trivia Night, or Secret Blessing Exchange"
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm focus:outline-none focus:border-[#2F5D46]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#47504A] mb-1">
                Short Subtitle / Theme
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g., Food, fellowship, and joyful Bible games in the courtyard"
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm focus:outline-none focus:border-[#2F5D46]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#47504A] mb-1">Date *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#47504A] mb-1">Time</label>
              <input
                type="text"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                placeholder="e.g., 11:30 AM"
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#47504A] mb-1">Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Main Sanctuary, Fellowship Hall, or Youth Lawn"
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#47504A] mb-1">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Share what members should expect or bring..."
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm focus:outline-none focus:border-[#2F5D46]"
              />
            </div>
          </div>

          {/* Modular Feature Toggles */}
          <div>
            <label className="block text-xs font-semibold text-[#47504A] mb-2">
              Enable Event Modules (Choose what this event needs!)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                {
                  key: 'giftExchange' as const,
                  title: 'The Magi’s Draw (Gift Exchange)',
                  desc: 'Random matching, wishlists, exclusions & secret scroll reveal',
                  icon: Gift,
                  color: '#C98A2B',
                },
                {
                  key: 'rsvp' as const,
                  title: 'The Census (RSVPs & Attendance)',
                  desc: 'Let church members tap Going and leave quick notes',
                  icon: Users,
                  color: '#2F5D46',
                },
                {
                  key: 'potluck' as const,
                  title: 'Loaves & Fishes (Sign-up List)',
                  desc: 'Potluck dishes, drinks, or volunteer slots members can claim',
                  icon: UtensilsCrossed,
                  color: '#C45D3E',
                },
                {
                  key: 'eventWall' as const,
                  title: 'Event Courtyard (Live Chat Wall)',
                  desc: 'Dedicated announcements, ride shares & event chatter',
                  icon: MessageSquare,
                  color: '#2E6F8E',
                },
                {
                  key: 'games' as const,
                  title: 'Courts of Galilee (Event Games)',
                  desc: 'Link Bible trivia, Jericho word puzzles & Emmaus icebreakers',
                  icon: Gamepad2,
                  color: '#6E5A9E',
                },
              ].map((mod) => {
                const Icon = mod.icon;
                const enabled = modules[mod.key];
                return (
                  <label
                    key={mod.key}
                    className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition ${
                      enabled
                        ? 'bg-[#FAF7F2] border-[#2F5D46]'
                        : 'bg-white border-[#EFE8DC] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) =>
                        setModules((prev) => ({ ...prev, [mod.key]: e.target.checked }))
                      }
                      className="mt-1 accent-[#2F5D46] w-4 h-4 rounded"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1F2421]">
                        <Icon className="w-3.5 h-3.5" style={{ color: mod.color }} />
                        {mod.title}
                      </div>
                      <p className="text-[11px] text-[#6B746E] mt-0.5">{mod.desc}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {modules.giftExchange && (
            <div className="p-4 rounded-2xl bg-[#FDF4E3] border border-[#EED7A8] space-y-3">
              <div className="text-xs font-bold text-[#8E5B13]">
                🎁 Magi’s Draw Gift Exchange Settings
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#7D5112] mb-1">
                    Gift Theme
                  </label>
                  <input
                    type="text"
                    value={giftTheme}
                    onChange={(e) => setGiftTheme(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#E8CFA0] rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#7D5112] mb-1">
                    Suggested Budget
                  </label>
                  <input
                    type="text"
                    value={giftBudget}
                    onChange={(e) => setGiftBudget(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#E8CFA0] rounded-xl text-xs"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-[#7D5112] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={crossUnionMode}
                  onChange={(e) => setCrossUnionMode(e.target.checked)}
                  className="accent-[#2F5D46] w-4 h-4"
                />
                <span>
                  <strong>Cross-Union Mixing (Antioch Bridge):</strong> Pair GHAMSU, EPSU, ZISAM &amp;
                  Associates students across different sub-unions!
                </span>
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#D8CCB8] bg-white text-sm font-semibold text-[#59615C] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-6 py-2.5 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-sm font-semibold cursor-pointer transition shadow-sm"
            >
              {busy ? 'Creating Gathering...' : 'Launch Gathering'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
