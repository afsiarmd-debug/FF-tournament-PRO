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
  senderNumber: string;
  status: DepositStatus;
  createdAt: string;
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
  winnerPrize?: number;
  startTime: string;
  status: TournamentStatus;
  maxPlayers: number;
  registeredCount: number;
  map: string;
  mode: string;
  teamSize: 'Solo' | 'Duo' | 'Squad';
  perKill?: number;
  rules: string;
  roomId?: string;
  roomPassword?: string;
  roomExpiryTime?: string;
  createdBy: string;
  createdAt: string;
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
  status: RegistrationStatus;
  winnerStatus?: 'pending' | 'win' | 'loss';
  kills?: number;
  winnings?: number;
  registeredAt: string;
  slot?: number;
  isPaid?: boolean;
}

export interface AppSettings {
  id: string;
  geminiApiKey: string;
  appVersion: string;
  updateLink: string;
  bkashNumber: string;
  nagadNumber: string;
  notice: string;
  currencyName: string;
  externalCallbackUrl?: string;
  enableExternalForwarding?: boolean;
  updatedAt: string;
}
