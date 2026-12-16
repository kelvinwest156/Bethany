import React, { useState, useEffect, useCallback } from 'react';
import {
  Home,
  Gift,
  Calendar,
  MessageCircle,
  Gamepad2,
  ShieldCheck,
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

const NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'courtyard', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'exchange', label: 'Gifts', shortLabel: 'Gifts', icon: Gift },
  { id: 'gatherings', label: 'Events', shortLabel: 'Events', icon: Calendar },
  { id: 'community', label: 'Community', shortLabel: 'Church', icon: MessageCircle },
  { id: 'games', label: 'Games', shortLabel: 'Games', icon: Gamepad2 },
];

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [pendingJoinPin, setPendingJoinPin] = useState<string | null>(() => {
    const raw = new URLSearchParams(window.location.search).get('joinPin');
    const clean = raw ? raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase() : '';
    return clean || null;
  });
  const [pendingWatchPin, setPendingWatchPin] = useState<string | null>(() => {
    const raw = new URLSearchParams(window.location.search).get('watchPin');
    const clean = raw ? raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase() : '';
    return clean || null;
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.has('joinPin') || params.has('watchPin') ? 'games' : 'courtyard';
  });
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
    const id = window.setTimeout(() => setToast(null), 3800);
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
          err instanceof Error ? err.message : 'Unable to reach Bethany server.'
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('joinPin') || params.has('watchPin')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap(false);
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
    const shareTitle = `Bethany — ${state?.church.name || 'Protestant Union Community'}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      showToast('Link copied — paste in your church group.');
    } catch {
      // Dismissed
    }
  }

  if (loading && !state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2] p-6">
        <div className="text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-[#111315] text-white flex items-center justify-center mx-auto animate-pulse">
            <Sparkles className="w-5 h-5" />
          </div>
          <p className="text-xs font-medium text-[#6E7178]">Opening Bethany…</p>
        </div>
      </div>
    );
  }

  if (loadError || !state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2] p-6">
        <div className="min-card p-8 max-w-sm text-center space-y-4">
          <h1 className="text-lg font-bold">Connection issue</h1>
          <p className="text-xs text-[#6E7178]">{loadError}</p>
          <button
            onClick={() => fetchBootstrap(false)}
            className="px-4 py-2.5 rounded-full bg-[#111315] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      </div>
    );
  }

  const currentMember =
    state.members.find((m) => m.id === currentMemberId) || state.members[0];

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#111315] flex flex-col pb-mobile-dock md:pb-12">
      {/* Translucent Airy Top Bar (Luma / Apple style) */}
      <header className="sticky top-0 z-40 bg-[#F7F6F2]/85 backdrop-blur-xl border-b border-black/[0.05]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <button
            onClick={() => handleNavigate('courtyard')}
            className="flex items-center gap-2.5 text-left cursor-pointer group shrink-0 min-w-0"
          >
            <div className="w-8 h-8 rounded-xl bg-[#111315] group-hover:bg-[#1F4B38] text-white flex items-center justify-center transition shrink-0">
              <Sparkles className="w-4 h-4 text-[#F8D695]" />
            </div>
            <div className="leading-tight min-w-0">
              <div className="font-display text-[15px] font-bold text-[#111315] tracking-tight">
                {state.church.hubTitle}
              </div>
              <div className="text-[10px] sm:text-[11px] text-[#6E7178] max-w-[118px] sm:max-w-[220px] truncate">
                {state.church.tagline || state.church.name}
              </div>
            </div>
          </button>

          {/* Clean Borderless Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id)}
                  className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-[#111315] text-white'
                      : 'text-[#6E7178] hover:text-[#111315] hover:bg-black/[0.04]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Minimal Right Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleShareApp}
              title="Share link"
              aria-label="Share link"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.06] text-[#52525B] flex items-center justify-center transition cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            <button
              onClick={() => setOrganizerOpen(true)}
              title="Steward Console"
              aria-label="Steward Console"
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center transition cursor-pointer ${
                organizerPin
                  ? 'bg-[#FEF3C7] border-[#F59E0B]/40 text-[#92400E]'
                  : 'bg-white border-black/[0.06] text-[#52525B] hover:bg-[#EFECE6]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            {currentMember && (
              <button
                onClick={() => setSwitcherOpen(true)}
                className="flex items-center gap-1.5 sm:gap-2 pl-1 pr-2.5 sm:pr-3 py-1 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.06] transition cursor-pointer"
                title="Switch profile or join"
              >
                <Avatar name={currentMember.name} color={currentMember.avatarColor} size="xs" />
                <span className="text-xs font-semibold text-[#111315] max-w-[64px] sm:max-w-[110px] truncate">
                  {currentMember.name
                    .replace(/^(Bro\.|Sis\.|Pastor|Sister|Brother|Elder)\s+/i, '')
                    .split(' ')[0]}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Spacious Editorial Content Container */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {activeTab === 'courtyard' && currentMember && (
          <CourtyardHome
            state={state}
            currentMember={currentMember}
            onNavigate={handleNavigate}
            onOpenCreateEvent={() => setCreateEventOpen(true)}
            onWatchLiveRoom={(pin) => {
              setPendingWatchPin(pin);
              handleNavigate('games');
            }}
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
            pendingJoinPin={pendingJoinPin}
            onClearJoinPin={() => setPendingJoinPin(null)}
            pendingWatchPin={pendingWatchPin}
            onClearWatchPin={() => setPendingWatchPin(null)}
            onStateUpdate={handleStateUpdate}
            onToast={showToast}
          />
        )}
      </main>

      {/* Floating Glass Capsule Dock (Mobile) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-safe pointer-events-none">
        <nav className="pointer-events-auto mx-auto max-w-md bg-white/92 backdrop-blur-xl border border-black/[0.08] rounded-full p-1.5 shadow-[0_12px_32px_-8px_rgba(17,19,21,0.18)] grid grid-cols-5 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className={`flex flex-col items-center justify-center py-2 rounded-full transition cursor-pointer ${
                  active ? 'bg-[#111315] text-white' : 'text-[#6E7178]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-semibold mt-0.5 leading-none">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Global Modals */}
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

      {/* Minimal Pill Toast */}
      {toast && (
        <div className="fixed bottom-24 md:bottom-6 inset-x-4 sm:left-auto sm:right-6 sm:max-w-sm z-50 animate-enter pointer-events-none flex justify-center sm:justify-end">
          <div className="px-4 py-2.5 rounded-full bg-[#111315] text-white text-xs font-medium shadow-xl flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#F8D695] shrink-0" />
            <span>{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}
