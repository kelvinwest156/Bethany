import React, { useState } from 'react';
import { X, ShieldCheck, Users, RefreshCw, Sparkles, Settings, CheckCircle2 } from 'lucide-react';
import type { AppState, ChurchEvent, SubUnionId } from '../types';
import { api } from '../api';
import { FELLOWSHIP_GROUPS } from '../data/bibleContent';
import { SUB_UNION_LIST } from '../data/unions';

interface OrganizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: AppState;
  organizerPin: string;
  onUnlockOrganizer: (pin: string) => void;
  onStateUpdate: (state: AppState, newMemberId?: string) => void;
  onToast: (msg: string) => void;
}

export const OrganizerModal: React.FC<OrganizerModalProps> = ({
  isOpen,
  onClose,
  state,
  organizerPin,
  onUnlockOrganizer,
  onStateUpdate,
  onToast,
}) => {
  const [pinInput, setPinInput] = useState(organizerPin || '');
  const [tab, setTab] = useState<'bulk' | 'settings' | 'fresh'>('bulk');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Bulk import state
  const openExchangeEvents: ChurchEvent[] = state.events.filter(
    (e) => e.giftExchange && e.giftExchange.status === 'open'
  );
  const [bulkNames, setBulkNames] = useState('');
  const [bulkUnion, setBulkUnion] = useState<SubUnionId>('GHAMSU');
  const [bulkGroup, setBulkGroup] = useState('General Fellowship');
  const [autoJoinEventId, setAutoJoinEventId] = useState(openExchangeEvents[0]?.id || '');

  // Church settings state
  const [churchName, setChurchName] = useState(state.church.name);
  const [tagline, setTagline] = useState(state.church.tagline);
  const [newPin, setNewPin] = useState('');

  // Clean slate for Sunday state
  const [freshChurchName, setFreshChurchName] = useState(state.church.name);
  const [freshAdminName, setFreshAdminName] = useState('');
  const [freshAdminUnion, setFreshAdminUnion] = useState<SubUnionId>('GHAMSU');
  const [freshTitle, setFreshTitle] = useState('Protestant Union Sunday Great Gift Exchange — Gifts of the Magi');
  const [freshBudget, setFreshBudget] = useState('GHS 50 – 100 / $10 – $20 (or heartfelt handmade)');
  const [freshPin, setFreshPin] = useState('7777');

  if (!isOpen) return null;

  const isUnlocked = Boolean(organizerPin);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.verifyOrganizer(pinInput);
      onUnlockOrganizer(pinInput);
      onToast('Organizer Console unlocked!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid Organizer PIN.');
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkImport(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.bulkAddMembers({
        organizerPin,
        namesText: bulkNames,
        union: bulkUnion,
        group: bulkGroup,
        autoJoinEventId: autoJoinEventId || undefined,
      });
      onStateUpdate(res.state);
      setBulkNames('');
      onToast(`Added ${res.addedCount} new church member(s)!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk import failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const updated = await api.updateChurch({
        organizerPin,
        name: churchName,
        tagline,
        newOrganizerPin: newPin.trim() || undefined,
      });
      if (newPin.trim().length >= 4) {
        onUnlockOrganizer(newPin.trim());
      }
      onStateUpdate(updated);
      setNewPin('');
      onToast('Church profile settings saved!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  }

  async function handleStartFresh(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!freshAdminName.trim()) {
      setError('Enter your name as the Church Organizer.');
      return;
    }
    setBusy(true);
    try {
      const res = await api.startFresh({
        organizerPin,
        churchName: freshChurchName,
        adminName: freshAdminName,
        adminUnion: freshAdminUnion,
        adminGroup: 'Elders & Leadership',
        newOrganizerPin: freshPin || organizerPin,
        sundayTitle: freshTitle,
        budget: freshBudget,
      });
      onUnlockOrganizer(freshPin || organizerPin);
      onStateUpdate(res, res.adminId);
      onToast('Fresh church workspace ready for Sunday! Share the link or bulk-add your members.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not initialize fresh church workspace.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRestoreDemo() {
    setError('');
    setBusy(true);
    try {
      const updated = await api.resetDemo(organizerPin);
      onStateUpdate(updated, updated.members[0]?.id);
      onToast('Demo church data restored!');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not restore demo data.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1F2421]/45 backdrop-blur-xs sm:p-4">
      <div className="bg-[#FFFDF9] border border-[#E7DFD2] rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden animate-sheet-in pb-safe">
        <div className="w-10 h-1 rounded-full bg-[#D8CCB8] mx-auto mt-2.5 sm:hidden shrink-0" />
        <div className="px-5 sm:px-6 pt-4 sm:pt-5 pb-4 border-b border-[#EFE8DC] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#FDF4E3] text-[#A66F1C] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-[#1F2421]">Church Steward Console</h2>
              <p className="text-xs text-[#6B746E]">
                Manage Sunday rosters, church branding, and clean-slate setup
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

        <div className="p-6 overflow-y-auto flex-1">
          {!isUnlocked ? (
            <form onSubmit={handleUnlock} className="space-y-4 max-w-sm mx-auto py-4">
              <div className="p-4 rounded-2xl bg-[#FDF4E3] border border-[#EED7A8] text-xs text-[#7D5112]">
                <strong>Organizer Access:</strong> Enter your Steward PIN to bulk-add church members,
                run gift draws, or launch a fresh slate for Sunday.{' '}
                <span className="font-mono-code font-semibold">(Demo PIN: 7777)</span>
              </div>
              {error && (
                <div className="p-3 rounded-xl bg-[#FCEEE9] text-[#A8472B] text-xs font-medium">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                  Steward PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Enter 7777"
                  className="w-full px-4 py-3 bg-white border border-[#E7DFD2] rounded-xl text-center text-lg font-mono-code tracking-widest focus:outline-none focus:border-[#2F5D46]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white font-semibold text-sm cursor-pointer transition"
              >
                {busy ? 'Checking PIN...' : 'Unlock Steward Console'}
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Nav pills */}
              <div className="grid grid-cols-3 gap-1.5 bg-[#F3EDE2] p-1 rounded-xl">
                <button
                  onClick={() => setTab('bulk')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    tab === 'bulk' ? 'bg-white text-[#2F5D46] shadow-xs' : 'text-[#59615C]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  Bulk Add Roster
                </button>
                <button
                  onClick={() => setTab('settings')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    tab === 'settings' ? 'bg-white text-[#2F5D46] shadow-xs' : 'text-[#59615C]'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  Church Details
                </button>
                <button
                  onClick={() => setTab('fresh')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    tab === 'fresh' ? 'bg-white text-[#2F5D46] shadow-xs' : 'text-[#59615C]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Sunday Launch
                </button>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-[#FCEEE9] text-[#A8472B] text-xs font-medium">
                  {error}
                </div>
              )}

              {tab === 'bulk' && (
                <form onSubmit={handleBulkImport} className="space-y-4">
                  <p className="text-xs text-[#59615C] leading-relaxed">
                    Have a list of church members ready for Sunday? Paste their names (one per line or
                    comma-separated) to add them all in one click.
                  </p>
                  <div>
                    <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                      Member Names (one per line)
                    </label>
                    <textarea
                      rows={5}
                      value={bulkNames}
                      onChange={(e) => setBulkNames(e.target.value)}
                      placeholder={'Brother Timothy Osei\nSister Deborah Bello\nElder Peter Mensah\nNaomi Johnson'}
                      className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm focus:outline-none focus:border-[#2F5D46]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                        Sub-Union *
                      </label>
                      <select
                        value={bulkUnion}
                        onChange={(e) => setBulkUnion(e.target.value as SubUnionId)}
                        className="w-full px-3 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm"
                      >
                        {SUB_UNION_LIST.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                        Ministry Wing
                      </label>
                      <select
                        value={bulkGroup}
                        onChange={(e) => setBulkGroup(e.target.value)}
                        className="w-full px-3 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm"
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
                        Auto-enroll?
                      </label>
                      <select
                        value={autoJoinEventId}
                        onChange={(e) => setAutoJoinEventId(e.target.value)}
                        className="w-full px-3 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm"
                      >
                        <option value="">Directory only</option>
                        {openExchangeEvents.map((e) => (
                          <option key={e.id} value={e.id}>
                            Enroll in: {e.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white font-semibold text-sm cursor-pointer transition"
                  >
                    {busy ? 'Importing Roster...' : 'Import Church Members'}
                  </button>
                </form>
              )}

              {tab === 'settings' && (
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                      Church Name
                    </label>
                    <input
                      type="text"
                      value={churchName}
                      onChange={(e) => setChurchName(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                      Welcome Tagline
                    </label>
                    <input
                      type="text"
                      value={tagline}
                      onChange={(e) => setTagline(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#47504A] mb-1.5">
                      Change Steward PIN (leave blank to keep current)
                    </label>
                    <input
                      type="password"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      placeholder="New 4+ digit PIN"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#E7DFD2] rounded-xl text-sm font-mono-code"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white font-semibold text-sm cursor-pointer transition"
                  >
                    Save Church Settings
                  </button>
                </form>
              )}

              {tab === 'fresh' && (
                <div className="space-y-5">
                  <div className="p-4 rounded-2xl bg-[#E8F1EC] border border-[#C8DED1] text-xs text-[#234735] leading-relaxed">
                    <div className="flex items-center gap-1.5 font-semibold mb-1">
                      <CheckCircle2 className="w-4 h-4" />
                      Ready to go live for your real church this Sunday?
                    </div>
                    This clears all demo people and demo posts and sets up a fresh hub customized for
                    your church and this Sunday’s gift exchange!
                  </div>

                  <form onSubmit={handleStartFresh} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#47504A] mb-1">
                          Church Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={freshChurchName}
                          onChange={(e) => setFreshChurchName(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-[#E7DFD2] rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#47504A] mb-1">
                          Your Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={freshAdminName}
                          onChange={(e) => setFreshAdminName(e.target.value)}
                          placeholder="e.g., Bro. Kwame"
                          className="w-full px-3 py-2 bg-white border border-[#E7DFD2] rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#47504A] mb-1">
                          Your Sub-Union
                        </label>
                        <select
                          value={freshAdminUnion}
                          onChange={(e) => setFreshAdminUnion(e.target.value as SubUnionId)}
                          className="w-full px-3 py-2 bg-white border border-[#E7DFD2] rounded-xl text-sm"
                        >
                          {SUB_UNION_LIST.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#47504A] mb-1">
                        Sunday Event Title
                      </label>
                      <input
                        type="text"
                        value={freshTitle}
                        onChange={(e) => setFreshTitle(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#E7DFD2] rounded-xl text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#47504A] mb-1">
                          Gift Budget Guidance
                        </label>
                        <input
                          type="text"
                          value={freshBudget}
                          onChange={(e) => setFreshBudget(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-[#E7DFD2] rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#47504A] mb-1">
                          New Steward PIN
                        </label>
                        <input
                          type="text"
                          value={freshPin}
                          onChange={(e) => setFreshPin(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-[#E7DFD2] rounded-xl text-sm font-mono-code"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3 rounded-xl bg-[#C98A2B] hover:bg-[#A66F1C] text-white font-semibold text-sm cursor-pointer transition"
                    >
                      Start Fresh Clean Church Hub for Sunday
                    </button>
                  </form>

                  <div className="pt-3 border-t border-[#EFE8DC] flex items-center justify-between">
                    <span className="text-xs text-[#6B746E]">
                      Want to explore sample church activity again?
                    </span>
                    <button
                      type="button"
                      onClick={handleRestoreDemo}
                      disabled={busy}
                      className="px-3.5 py-2 rounded-xl border border-[#D8CCB8] bg-white hover:bg-[#F3EDE2] text-xs font-semibold text-[#47504A] flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Restore Demo Data
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
