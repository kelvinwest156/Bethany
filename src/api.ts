import type { AppState, MyScrollResponse } from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      requiresPin?: boolean;
    };
    err.status = res.status;
    err.requiresPin = data.requiresPin;
    throw err;
  }
  return data as T;
}

export const api = {
  bootstrap: () => request<AppState>('/api/bootstrap'),

  verifyOrganizer: (pin: string) =>
    request<{ ok: boolean }>('/api/organizer/verify', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),

  updateChurch: (payload: {
    organizerPin: string;
    name?: string;
    tagline?: string;
    newOrganizerPin?: string;
  }) =>
    request<AppState>('/api/church', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  resetDemo: (organizerPin: string) =>
    request<AppState>('/api/church/reset-demo', {
      method: 'POST',
      body: JSON.stringify({ organizerPin }),
    }),

  startFresh: (payload: {
    organizerPin: string;
    churchName: string;
    adminName: string;
    adminUnion?: string;
    adminGroup: string;
    newOrganizerPin: string;
    sundayTitle: string;
    budget: string;
  }) =>
    request<AppState & { adminId: string }>('/api/church/start-fresh', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createMember: (payload: {
    name: string;
    union: string;
    unionRole?: string;
    centralRole?: string;
    group: string;
    pin?: string;
    favoriteVerse?: string;
    bio?: string;
  }) =>
    request<{ member: AppState['members'][0]; state: AppState }>('/api/members', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  bulkAddMembers: (payload: {
    organizerPin: string;
    namesText: string;
    union: string;
    group?: string;
    autoJoinEventId?: string;
  }) =>
    request<{ addedCount: number; state: AppState }>('/api/members/bulk', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateMember: (
    id: string,
    payload: {
      union?: string;
      unionRole?: string;
      centralRole?: string;
      group?: string;
      favoriteVerse?: string;
      bio?: string;
      pin?: string;
      organizerPin?: string;
    }
  ) =>
    request<{ member: AppState['members'][0]; state: AppState }>(`/api/members/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  sendBoost: (id: string, fromId: string, message: string) =>
    request<{ state: AppState }>(`/api/members/${id}/boost`, {
      method: 'POST',
      body: JSON.stringify({ fromId, message }),
    }),

  createEvent: (payload: {
    title: string;
    subtitle?: string;
    hostUnion?: string;
    category: string;
    date: string;
    time: string;
    location: string;
    description: string;
    accentColor?: string;
    createdBy: string;
    modules: {
      giftExchange: boolean;
      rsvp: boolean;
      potluck: boolean;
      eventWall: boolean;
      games: boolean;
    };
    giftTheme?: string;
    giftBudget?: string;
    crossUnionMode?: boolean;
  }) =>
    request<{ event: AppState['events'][0]; state: AppState }>('/api/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteEvent: (id: string, organizerPin: string) =>
    request<{ state: AppState }>(`/api/events/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ organizerPin }),
    }),

  rsvpEvent: (id: string, memberId: string, status: string, note?: string) =>
    request<{ state: AppState }>(`/api/events/${id}/rsvp`, {
      method: 'POST',
      body: JSON.stringify({ memberId, status, note }),
    }),

  addPotluckItem: (id: string, item: string, category: string, memberId?: string) =>
    request<{ state: AppState }>(`/api/events/${id}/potluck`, {
      method: 'POST',
      body: JSON.stringify({ item, category, memberId }),
    }),

  claimPotluckItem: (eventId: string, itemId: string, memberId: string) =>
    request<{ state: AppState }>(`/api/events/${eventId}/potluck/${itemId}/claim`, {
      method: 'POST',
      body: JSON.stringify({ memberId }),
    }),

  postEventWall: (eventId: string, authorId: string, text: string) =>
    request<{ state: AppState }>(`/api/events/${eventId}/wall`, {
      method: 'POST',
      body: JSON.stringify({ authorId, text }),
    }),

  joinExchange: (
    eventId: string,
    payload: {
      memberId: string;
      gold: string;
      frankincense: string;
      myrrh: string;
      avoid: string;
    }
  ) =>
    request<{ joined?: boolean; updated?: boolean; splicedLatecomer?: boolean; note?: string; state: AppState }>(
      `/api/events/${eventId}/exchange/join`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  removeExchangeParticipant: (eventId: string, memberId: string, organizerPin: string) =>
    request<{ state: AppState }>(`/api/events/${eventId}/exchange/participants/${memberId}`, {
      method: 'DELETE',
      body: JSON.stringify({ organizerPin }),
    }),

  manageExclusion: (
    eventId: string,
    payload: { a?: string; b?: string; reason?: string; removeId?: string }
  ) =>
    request<{ state: AppState }>(`/api/events/${eventId}/exchange/exclusions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateExchangeSettings: (eventId: string, crossUnionMode: boolean) =>
    request<{ state: AppState }>(`/api/events/${eventId}/exchange/settings`, {
      method: 'POST',
      body: JSON.stringify({ crossUnionMode }),
    }),

  runExchangeDraw: (eventId: string, organizerPin: string) =>
    request<{
      ok: boolean;
      matchedCount: number;
      crossUnionCount?: number;
      strictCrossUnionAchieved?: boolean;
      state: AppState;
    }>(`/api/events/${eventId}/exchange/draw`, {
      method: 'POST',
      body: JSON.stringify({ organizerPin }),
    }),

  resetExchangeDraw: (eventId: string, organizerPin: string) =>
    request<{ state: AppState }>(`/api/events/${eventId}/exchange/reset`, {
      method: 'POST',
      body: JSON.stringify({ organizerPin }),
    }),

  toggleRevealDay: (eventId: string, organizerPin: string) =>
    request<{ state: AppState }>(`/api/events/${eventId}/exchange/reveal-day`, {
      method: 'POST',
      body: JSON.stringify({ organizerPin }),
    }),

  openMyScroll: (eventId: string, memberId: string, pin?: string) =>
    request<MyScrollResponse>(`/api/events/${eventId}/exchange/my-scroll`, {
      method: 'POST',
      body: JSON.stringify({ memberId, pin }),
    }),

  setGiftReady: (eventId: string, memberId: string, giftReady: boolean) =>
    request<{ giftReady: boolean; state: AppState }>(`/api/events/${eventId}/exchange/gift-ready`, {
      method: 'POST',
      body: JSON.stringify({ memberId, giftReady }),
    }),

  sendWhisper: (
    eventId: string,
    memberId: string,
    direction: 'to_recipient' | 'to_secret_giver',
    text: string
  ) =>
    request<{ whispers: MyScrollResponse['incomingWhispers']; state: AppState }>(
      `/api/events/${eventId}/exchange/whisper`,
      {
        method: 'POST',
        body: JSON.stringify({ memberId, direction, text }),
      }
    ),

  organizerAudit: (eventId: string, organizerPin: string) =>
    request<{
      pairs: {
        giverId: string;
        giverName: string;
        receiverId: string;
        receiverName: string;
        opened: boolean;
        giftReady: boolean;
      }[];
    }>(`/api/events/${eventId}/exchange/organizer-audit`, {
      method: 'POST',
      body: JSON.stringify({ organizerPin }),
    }),

  createPost: (payload: {
    authorId: string;
    channel: string;
    unionTag?: string;
    type: string;
    title?: string;
    content: string;
    verse?: string;
    pollOptions?: string[];
  }) =>
    request<{ post: AppState['posts'][0]; state: AppState }>('/api/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reactPost: (postId: string, memberId: string, reaction: string) =>
    request<{ state: AppState }>(`/api/posts/${postId}/react`, {
      method: 'POST',
      body: JSON.stringify({ memberId, reaction }),
    }),

  commentPost: (postId: string, authorId: string, text: string) =>
    request<{ state: AppState }>(`/api/posts/${postId}/comment`, {
      method: 'POST',
      body: JSON.stringify({ authorId, text }),
    }),

  votePoll: (postId: string, memberId: string, optionId: string) =>
    request<{ state: AppState }>(`/api/posts/${postId}/vote`, {
      method: 'POST',
      body: JSON.stringify({ memberId, optionId }),
    }),

  recordGameScore: (payload: {
    memberId: string;
    game: string;
    talentsEarned: number;
    detail: string;
    unlockedBadge?: string;
  }) =>
    request<{ newBadge: string | null; talentsTotal: number; state: AppState }>('/api/games/score', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
