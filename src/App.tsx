import React, { useState, useEffect, useCallback } from 'react';
import {
  Home,
  Gift,
  Calendar,
  MessageCircleHeart,
  Gamepad2,
  ShieldCheck,
  ChevronDown,
  Sparkles,
  RefreshCw,
  Share2,
} from 'lucide-react';
import type { ActiveTab, AppState } from './types';
import { api } from './api';
import { Avatar } from './components/Avatar';
import { CourtyardHome } from './components/CourtyardHome';
import { MagisDrawView } from './components/MagisDrawView';
import { GatheringsView } from './components/GatheringsView';
import { UpperRoomView } from './components/UpperRoomView';
import { CourtsOfGalileeView } from './components/CourtsOfGalileeView';
import { MemberSwitcherModal } from './components/MemberSwitcherModal';
import { OrganizerModal } from './components/OrganizerModal';
import { CreateEventModal } from './components/CreateEventModal';

const STORAGE_MEMBER_KEY = 'bethany_current_member_id';

const NAV_ITEMS: { id: ActiveTab; label: string; shortLabel: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'courtyard', label: 'Courtyard', shortLabel: 'Home', icon: Home },
  { id: 'exchange', label: 'Magi’s Draw', shortLabel: 'Gifts', icon: Gift },
  { id: 'gatherings', label: 'Gatherings', shortLabel: 'Events', icon: Calendar },
  { id: 'community', label: 'Upper Room', shortLabel: 'Church', icon: MessageCircleHeart },
  { id: 'games', label: 'Galilee Games', shortLabel: 'Games', icon: Gamepad2 },
];

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState<ActiveTab>('courtyard');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const [currentMemberId, setCurrentMemberId] = useState<string>(() => {
    return window.localStorage.getItem(STORAGE_MEMBER_KEY) || '';
  });

  const [organizerPin, setOrganizerPin] = useState('');
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [organizerOpen, setOrganizerOpen] = useState(false);
  const [createEventOpen, setCreateEventOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const fetchBootstrap = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.bootstrap();
      setState(data);
      setLoadError('');
      setCurrentMemberId((prev) => {
        if (prev && data.members.some((m) => m.id === prev)) return prev;
        // Default to Sister Grace or first member so demo feels immediate
        const preferred =
          data.members.find((m) => m.id === 'mem-abena') ||
          data.members.find((m) => m.id === 'mem-kwame') ||
          data.members[0];
        const chosen = preferred?.id || '';
        if (chosen) window.localStorage.setItem(STORAGE_MEMBER_KEY, chosen);
        return chosen;
      });
    } catch (err) {
      if (!silent) {
        setLoadError(
          err instanceof Error ? err.message : 'Unable to reach Bethany Church Hub server.'
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap(false);
    // Gentle background sync every 25s so church members see live updates
    const interval = window.setInterval(() => fetchBootstrap(true), 25000);
    return () => window.clearInterval(interval);
  }, [fetchBootstrap]);

  function handleSelectMember(id: string) {
    setCurrentMemberId(id);
    window.localStorage.setItem(STORAGE_MEMBER_KEY, id);
  }

  function handleStateUpdate(nextState: AppState, newMemberId?: string) {
    setState(nextState);
    if (newMemberId) {
      handleSelectMember(newMemberId);
    }
  }

  function handleNavigate(tab: ActiveTab, eventId?: string) {
    setActiveTab(tab);
    if (eventId) setSelectedEventId(eventId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleShareApp() {
    const shareUrl = window.location.href;
    const shareTitle = `${state?.church.name || 'Our Church'} — Bethany Fellowship & Gift Exchange`;
    const shareText = `Join our church hub on Bethany for Sunday's Gift Exchange, events, prayer wall & Bible games!`;
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      showToast('Invite link copied! Paste it in your church WhatsApp group.');
    } catch {
      // User dismissed share sheet
    }
  }

  if (loading && !state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2] p-6">
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#2F5D46] text-[#F8D695] flex items-center justify-center mx-auto shadow-md animate-pulse">
            <Sparkles className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-semibold text-[#1F2421]">Opening Bethany...</h1>
          <p className="text-xs text-[#6B746E]">Preparing the courtyard, scrolls &amp; games</p>
        </div>
      </div>
    );
  }

  if (loadError || !state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2] p-6">
        <div className="bethany-card p-8 max-w-md text-center space-y-4">
          <h1 className="text-2xl font-semibold text-[#1F2421]">Could Not Connect</h1>
          <p className="text-sm text-[#59615C]">{loadError}</p>
          <button
            onClick={() => fetchBootstrap(false)}
            className="px-5 py-2.5 rounded-xl bg-[#2F5D46] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const currentMember =
    state.members.find((m) => m.id === currentMemberId) || state.members[0];

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F2421] flex flex-col pb-mobile-nav md:pb-8 overflow-x-hidden">
      {/* Top Sunlit Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#FFFDF9]/95 backdrop-blur-md border-b border-[#EAE2D6]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-15 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand Emblem */}
          <button
            onClick={() => handleNavigate('courtyard')}
            className="flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer group shrink-0 min-w-0"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#2F5D46] group-hover:bg-[#234735] text-[#F8D695] flex items-center justify-center shadow-xs transition shrink-0">
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="leading-tight min-w-0">
              <div className="font-serif-display text-base sm:text-lg font-extrabold text-[#1F2421] tracking-tight">
                {state.church.hubTitle}
              </div>
              <div className="text-[10px] sm:text-[11px] font-medium text-[#565F59] max-w-[138px] sm:max-w-[210px] truncate">
                {state.church.tagline || state.church.name}
              </div>
            </div>
          </button>

          {/* Desktop Center Nav */}
          <nav className="hidden md:flex items-center gap-0.5 lg:gap-1 bg-[#F3EDE2]/75 p-1 rounded-2xl border border-[#EAE0CF]">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id)}
                  className={`px-2.5 lg:px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-[#2F5D46] shadow-2xs'
                      : 'text-[#59615C] hover:text-[#1F2421]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#C98A2B]' : ''}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Share + Steward Console + Member Switcher */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={handleShareApp}
              title="Share invite link with church members"
              className="p-2 sm:px-2.5 sm:py-2 rounded-xl border border-[#E7DFD2] bg-white hover:border-[#C8B9A0] text-[#59615C] hover:text-[#2F5D46] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              aria-label="Share church link"
            >
              <Share2 className="w-4 h-4" />
              <span className="hidden xl:inline">Share</span>
            </button>

            <button
              onClick={() => setOrganizerOpen(true)}
              title="Church Steward / Organizer Console"
              className={`p-2 sm:px-3 sm:py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                organizerPin
                  ? 'bg-[#FDF4E3] border-[#E2BA6F] text-[#8E5B13]'
                  : 'bg-white border-[#E7DFD2] text-[#59615C] hover:border-[#C8B9A0]'
              }`}
              aria-label="Steward Console"
            >
              <ShieldCheck className="w-4 h-4" />
              <span className="hidden lg:inline">Steward</span>
            </button>

            {currentMember && (
              <button
                onClick={() => setSwitcherOpen(true)}
                className="flex items-center gap-1.5 sm:gap-2 pl-1 pr-2 sm:pl-1.5 sm:pr-2.5 py-1 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#E7DFD2] transition cursor-pointer shadow-2xs"
                title="Switch member or join as someone new"
              >
                <Avatar name={currentMember.name} color={currentMember.avatarColor} size="xs" />
                <span className="text-xs font-semibold text-[#1F2421] max-w-[78px] sm:max-w-[120px] truncate">
                  {currentMember.name.replace(/^(Bro\.|Sis\.|Pastor|Sister|Brother|Elder)\s+/i, '').split(' ')[0]}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#848C87] shrink-0" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-8">
        {activeTab === 'courtyard' && currentMember && (
          <CourtyardHome
            state={state}
            currentMember={currentMember}
            onNavigate={handleNavigate}
            onOpenCreateEvent={() => setCreateEventOpen(true)}
          />
        )}

        {activeTab === 'exchange' && currentMember && (
          <MagisDrawView
            state={state}
            currentMember={currentMember}
            selectedEventId={selectedEventId}
            organizerPin={organizerPin}
            onUnlockOrganizer={setOrganizerPin}
            onSelectEvent={setSelectedEventId}
            onOpenCreateEvent={() => setCreateEventOpen(true)}
            onStateUpdate={handleStateUpdate}
            onToast={showToast}
          />
        )}

        {activeTab === 'gatherings' && currentMember && (
          <GatheringsView
            state={state}
            currentMember={currentMember}
            selectedEventId={selectedEventId}
            organizerPin={organizerPin}
            onSelectEvent={setSelectedEventId}
            onOpenCreateEvent={() => setCreateEventOpen(true)}
            onNavigate={handleNavigate}
            onStateUpdate={handleStateUpdate}
            onToast={showToast}
          />
        )}

        {activeTab === 'community' && currentMember && (
          <UpperRoomView
            state={state}
            currentMember={currentMember}
            organizerPin={organizerPin}
            onUnlockOrganizer={setOrganizerPin}
            onStateUpdate={handleStateUpdate}
            onToast={showToast}
          />
        )}

        {activeTab === 'games' && currentMember && (
          <CourtsOfGalileeView
            state={state}
            currentMember={currentMember}
            onStateUpdate={handleStateUpdate}
            onToast={showToast}
          />
        )}
      </main>

      {/* Subtle Warm Footer */}
      <footer className="hidden md:block max-w-6xl w-full mx-auto px-6 pt-4 pb-6 border-t border-[#EAE2D6] text-xs text-[#848C87]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Bethany</strong> · Built for {state.church.name} — Gift Exchanges, Church
            Gatherings, Fellowship &amp; Scripture Games.
          </span>
          <span>“How good and pleasant it is when God’s people live together in unity!” — Psalm 133:1</span>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FFFDF9]/96 backdrop-blur-md border-t border-[#E7DFD2] px-2 pt-1.5 pb-safe shadow-[0_-4px_16px_rgba(31,36,33,0.06)]">
        <div className="grid grid-cols-5 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className={`flex flex-col items-center justify-center py-2 min-h-[52px] rounded-xl cursor-pointer ${
                  active ? 'text-[#2F5D46] bg-[#E8F1EC]/85 font-bold' : 'text-[#6B746E]'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'text-[#2F5D46]' : ''}`} />
                <span className="text-[10px] font-semibold mt-0.5 leading-none">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <MemberSwitcherModal
        isOpen={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
        members={state.members}
        currentMemberId={currentMemberId}
        onSelectMember={handleSelectMember}
        onStateUpdate={handleStateUpdate}
        onToast={showToast}
      />

      <OrganizerModal
        isOpen={organizerOpen}
        onClose={() => setOrganizerOpen(false)}
        state={state}
        organizerPin={organizerPin}
        onUnlockOrganizer={setOrganizerPin}
        onStateUpdate={handleStateUpdate}
        onToast={showToast}
      />

      {currentMember && (
        <CreateEventModal
          isOpen={createEventOpen}
          onClose={() => setCreateEventOpen(false)}
          currentMemberId={currentMember.id}
          onCreated={(nextState, newId) => {
            handleStateUpdate(nextState);
            setSelectedEventId(newId);
            const created = nextState.events.find((e) => e.id === newId);
            setActiveTab(created?.giftExchange ? 'exchange' : 'gatherings');
          }}
          onToast={showToast}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-24 md:bottom-6 right-3 left-3 sm:left-auto sm:right-6 sm:max-w-md z-50 animate-pop-in pointer-events-none">
          <div className="px-4 py-3 rounded-2xl bg-[#1F2421] text-[#FFFDF9] text-xs sm:text-sm font-medium shadow-xl border border-[#2F5D46] flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[#F8D695] shrink-0" />
            <span>{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}
