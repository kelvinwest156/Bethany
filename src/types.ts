export type SubUnionId = 'GHAMSU' | 'EPSU' | 'ZISAM' | 'Associates';

export interface DailyVerse {
  reference: string;
  text: string;
}

export interface ChurchConfig {
  name: string;
  hubTitle: string;
  tagline: string;
  nehemiahStones: number;
  nehemiahGoal: number;
  dailyVerse: DailyVerse;
  hasOrganizerPin: boolean;
}

export interface BarnabasBoost {
  id: string;
  fromId: string;
  fromName: string;
  message: string;
  createdAt: string;
}

export interface Member {
  id: string;
  name: string;
  union: SubUnionId;
  unionRole: string; // e.g., 'Sub-Union President', 'Vice President', 'Secretary', 'Organizer', 'Member'
  centralRole: string; // e.g., 'PU President', 'PU General Secretary', 'PU Organizing Secretary', or ''
  group: string; // Ministry wing / committee e.g., Choir, Ushers, Media, Prayer
  role: 'organizer' | 'member';
  hasPin: boolean;
  avatarColor: string;
  favoriteVerse: string;
  bio: string;
  talents: number;
  gamesPlayed: number;
  prayersOffered: number;
  dailyStreak?: number;
  lastDailyDate?: string;
  badges: string[];
  boostsReceived: BarnabasBoost[];
  createdAt: string;
}

export interface EventModules {
  giftExchange: boolean;
  rsvp: boolean;
  potluck: boolean;
  eventWall: boolean;
  games: boolean;
}

export interface EventRsvp {
  memberId: string;
  status: 'going' | 'maybe';
  note: string;
}

export interface PotluckItem {
  id: string;
  item: string;
  category: string;
  claimedBy: string | null;
  claimedByName: string | null;
}

export interface WallMessage {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
}

export interface ExchangeParticipant {
  memberId: string;
  gold: string;
  frankincense: string;
  myrrh: string;
  avoid: string;
  joinedAt: string;
}

export interface ExclusionPair {
  id: string;
  a: string;
  b: string;
  reason: string;
}

export interface RevealedPair {
  giverId: string;
  receiverId: string;
  thankYouNote: string;
}

export interface GiftExchangePublic {
  theme: string;
  budget: string;
  crossUnionMode: boolean;
  status: 'open' | 'drawn' | 'revealed';
  drawnAt: string | null;
  revealedAt: string | null;
  participants: ExchangeParticipant[];
  exclusions: ExclusionPair[];
  stats: {
    totalParticipants: number;
    totalAssigned: number;
    openedCount: number;
    readyCount: number;
  };
  progressByGiver: Record<string, { opened: boolean; giftReady: boolean }>;
  revealedPairs: RevealedPair[];
}

export type EventCategory =
  | 'gift_exchange'
  | 'fellowship'
  | 'game_night'
  | 'prayer'
  | 'outreach'
  | 'retreat';

export type HostScope = 'ALL' | SubUnionId;

export interface ChurchEvent {
  id: string;
  title: string;
  subtitle: string;
  hostUnion: HostScope;
  category: EventCategory;
  date: string;
  time: string;
  location: string;
  description: string;
  accentColor: string;
  status: 'live' | 'upcoming' | 'past';
  createdBy: string;
  modules: EventModules;
  rsvps: EventRsvp[];
  potluckItems: PotluckItem[];
  wallMessages: WallMessage[];
  giftExchange: GiftExchangePublic | null;
}

export interface WhisperMessage {
  id: string;
  senderRole: 'secret_giver' | 'recipient';
  text: string;
  createdAt: string;
}

export interface MyScrollResponse {
  firstOpen: boolean;
  assignment: {
    recipient: Member | null;
    wishlist: ExchangeParticipant | null;
    openedAt: string | null;
    giftReady: boolean;
    whispersToRecipient: WhisperMessage[];
  };
  incomingWhispers: WhisperMessage[];
  revealedGiver: Member | null;
  state: AppState;
}

export interface PollOption {
  id: string;
  text: string;
  votes: string[];
}

export interface PostComment {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
}

export type CommunityChannel =
  | 'upper-room'
  | 'mount-olive'
  | 'joppa-market'
  | 'galilee-lounge';

export type PostType = 'update' | 'prayer' | 'testimony' | 'shoutout' | 'poll';

export interface CommunityPost {
  id: string;
  channel: CommunityChannel;
  unionTag?: HostScope;
  type: PostType;
  authorId: string;
  authorName: string;
  authorUnion?: SubUnionId;
  authorGroup: string;
  authorColor: string;
  title: string;
  content: string;
  verse: string;
  pollOptions: PollOption[] | null;
  reactions: {
    amen: string[];
    love: string[];
    joy: string[];
    fire: string[];
  };
  prayingIds: string[];
  comments: PostComment[];
  createdAt: string;
}

export interface GameHistoryEntry {
  id: string;
  memberId: string;
  memberName: string;
  memberUnion?: SubUnionId;
  game: string;
  detail: string;
  talentsEarned: number;
  createdAt: string;
}

export interface LiveRoomPlayer {
  memberId: string;
  name: string;
  union: SubUnionId;
  avatarColor: string;
  score: number;
  streak: number;
  lastDelta: number;
  answeredIndex: number | null;
}

export type LiveRoomMode = 'trivia' | 'blitz' | 'mystery';
export type LiveRoomVisibility = 'open' | 'private';

export interface LiveRoomQuestion {
  id: string;
  question: string;
  clues?: string[];
  options: [string, string, string, string];
  reference: string;
  correctIndex?: number; // Only exposed during reveal/finished!
}

export interface LiveRoomReaction {
  id: string;
  emoji: string;
  memberName: string;
  createdAt: string;
}

export interface LiveRoom {
  code: string; // 6-digit random PIN e.g. "482915"
  gateName: string; // Biblical arena name e.g. "Mount Zion Arena"
  hostId: string;
  hostName: string;
  hostUnion: HostScope;
  restrictedUnion: SubUnionId | null; // When set, only members of this sub-union may join as players (all unions can watch!)
  title: string;
  mode: LiveRoomMode;
  visibility: LiveRoomVisibility;
  secondsPerQuestion: number;
  locked: boolean;
  status: 'lobby' | 'question' | 'reveal' | 'finished';
  currentIndex: number;
  totalQuestions: number;
  questionEndsAt: string | null;
  currentQuestion: LiveRoomQuestion | null;
  players: LiveRoomPlayer[];
  reactions: LiveRoomReaction[];
  createdAt: string;
}

export interface DuelChallenge {
  id: string;
  challengerId: string;
  challengerName: string;
  challengerUnion: SubUnionId;
  challengerColor: string;
  opponentId: string;
  opponentName: string;
  opponentUnion: SubUnionId;
  opponentColor: string;
  questionIds: string[];
  challengerScore: number;
  challengerTimeMs: number;
  opponentScore: number | null;
  opponentTimeMs: number | null;
  status: 'pending' | 'completed';
  winnerId: string | null; // memberId or 'tie'
  createdAt: string;
  completedAt: string | null;
}

export interface DailyCompletionEntry {
  memberId: string;
  memberName: string;
  union: SubUnionId;
  won: boolean;
  marchesUsed: number;
  grid: string;
  createdAt: string;
}

export interface AppState {
  church: ChurchConfig;
  members: Member[];
  events: ChurchEvent[];
  posts: CommunityPost[];
  gameHistory: GameHistoryEntry[];
  liveRooms: LiveRoom[];
  duels: DuelChallenge[];
  dailyCompletions: Record<string, DailyCompletionEntry[]>;
}

export type ActiveTab = 'courtyard' | 'exchange' | 'gatherings' | 'community' | 'games';
