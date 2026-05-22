export type UserRole = 'user' | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  freeFireId?: string;
  balance: number;
  totalPlayed?: number;
  totalWon?: number;
  totalDeposited?: number;
  totalWithdrawn?: number;
  role: UserRole;
  isBanned?: boolean;
  createdAt: string;
  phoneNumber?: string;
  matchesPlayed?: number;
  loyaltyPoints: number;
  xp: number;
  guildId?: string;
}

export interface Guild {
  id: string;
  name: string;
  leaderId: string;
  description: string;
  createdAt: string;
}

export interface GuildMember {
  userId: string;
  displayName: string;
  joinedAt: string;
  role: 'leader' | 'member';
}

export interface PlayerPerformance {
  userId: string;
  matches: number;
  wins: number;
  totalKills: number;
  averageKillsPerMatch: number;
  lastUpdated: string;
}

export type DepositStatus = 'pending' | 'approved' | 'rejected';
export type PaymentMethod = 'bkash' | 'nagad' | 'rocket' | 'upay';

export interface DepositRequest {
  id: string;
  userId: string;
  userDisplayName: string;
  amount: number;
  method: PaymentMethod;
  transactionId: string;
  senderNumber?: string;
  status: DepositStatus;
  createdAt: string;
  collectionName?: string;
}

export type WithdrawalStatus = 'pending' | 'approved' | 'rejected';

export interface WithdrawalRequest {
  id: string;
  userId: string;
  userDisplayName: string;
  amount: number;
  method: PaymentMethod;
  receiverNumber: string;
  status: WithdrawalStatus;
  createdAt: string;
}

export type ReportStatus = 'pending' | 'resolved';

export interface SupportTicket {
  id: string;
  userId: string;
  userDisplayName: string;
  category: 'deposit' | 'registration' | 'tournament' | 'other';
  subject: string;
  description: string;
  status: 'open' | 'in-progress' | 'resolved' | 'closed';
  createdAt: string;
  updatedAt: string;
  adminResponse?: string;
}

export interface PlayerReport {
  id: string;
  userId: string;
  userDisplayName: string;
  freeFireId: string;
  reportDetails: string;
  status: ReportStatus;
  createdAt: string;
}

export type TournamentStatus = 'upcoming' | 'ongoing' | 'completed';

export interface Tournament {
  id: string;
  title: string;
  description: string;
  entryFee: number;
  prizePool: number;
  prize1?: number;
  prize2?: number;
  prize3?: number;
  prize4?: number;
  prize5?: number;
  prize6?: number;
  prize7?: number;
  rankPrizes?: Record<number, number>;
  winnerPrize?: number;
  startTime: string;
  status: TournamentStatus;
  completedAt?: string;
  maxPlayers: number;
  registeredCount: number;
  map: string;
  mode: string;
  tournamentCategory?: string; // Add this line
  teamSize: 'Solo' | 'Duo' | 'Squad';
  allowSoloEntry?: boolean;
  perKill?: number;
  rules: string;
  roomId?: string;
  roomPassword?: string;
  roomExpiryTime?: string;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  thumbnailUrl?: string; // Add this line
}

export type RegistrationStatus = 'pending' | 'confirmed' | 'rejected';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface Registration {
  id: string;
  tournamentId: string;
  userId: string;
  userDisplayName: string;
  freeFireId: string;
  inGameName?: string;
  teamName?: string;
  teammates?: {
    displayName: string;
    freeFireId?: string;
    ign?: string;
  }[];
  status: RegistrationStatus;
  winnerStatus?: 'pending' | 'win' | 'loss';
  kills?: number;
  winnings?: number;
  registeredAt: string;
  slot?: number;
  isPaid?: boolean;
}

export interface AppSettings {
  id?: string;
  geminiApiKey?: string;
  appVersion?: string;
  updateLink?: string;
  bkashNumber?: string;
  nagadNumber?: string;
  notice?: string;
  currencyName: string;
  externalCallbackUrl?: string;
  enableExternalForwarding?: boolean;
  maintenanceMode?: boolean;
  maintenanceMessage?: string;
  contactEmail?: string;
  telegramLink?: string;
  whatsappLink?: string;
  youtubeLink?: string;
  logoUrl?: string;
  heroBannerUrl?: string;
  categoryIconUrl?: string;
  imgbbApiKey?: string;
  appName?: string;
  minDeposit?: number;
  minWithdrawal?: number;
  updatedAt?: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  isRead: boolean;
  createdAt: string;
}

export interface MatchResult {
  id: string;
  tournamentId: string;
  registrationId: string;
  userId: string;
  screenshotUrl: string;
  status: 'pending' | 'verified' | 'rejected';
  verifiedAt?: string;
  verificationNotes?: string;
}

export interface Post {
  id: string;
  userId: string;
  userName: string;
  content: string;
  screenshotUrl?: string;
  likes: string[];
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  guildId: string;
  userId: string;
  userName: string;
  message: string;
  createdAt: string;
}
