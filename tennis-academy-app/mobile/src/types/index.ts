export type UserRole = 'student' | 'coach' | 'admin';

export interface AppUser {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  subscriptionActive: boolean;
  subscriptionPlan?: SubscriptionPlan;
  createdAt: number;
}

export type SubscriptionPlan = 'basic' | 'plus' | 'pro';

export interface ClassSlot {
  id: string;
  title: string;
  coachId: string;
  coachName: string;
  date: string; // ISO date, e.g. 2026-09-20
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  capacity: number;
  bookedBy: string[];
  waitlist?: string[];
  price: number;
  level: 'principiante' | 'intermedio' | 'avanzado';
  status: 'open' | 'full' | 'cancelled';
}

export type BookingStatus = 'pending_payment' | 'confirmed' | 'moved' | 'cancelled';

export interface Booking {
  id: string;
  userId: string;
  slotId: string;
  status: BookingStatus;
  paymentId?: string;
  packageId?: string; // si se agendo usando un credito de un paquete de clases
  createdAt: number;
}

export interface TrainingGroup {
  id: string;
  name: string;
  level: 'principiante' | 'intermedio' | 'avanzado';
  coachId: string;
  coachName: string;
  schedule: string; // e.g. "Lun y Mie 18:00-19:30"
  capacity: number;
  memberIds: string[];
  pendingMemberIds?: string[];
  waitlist?: string[];
  monthlyPrice: number;
}

export interface AffiliatedBrand {
  id: string;
  name: string;
  logoUrl?: string;
  discountPercent: number;
  code: string;
  description?: string;
  websiteUrl?: string;
}

export interface SubscriptionInfo {
  id: string;
  userId: string;
  plan: SubscriptionPlan;
  status: 'active' | 'cancelled' | 'expired';
  discountPercent: number;
  startDate: number;
  renewalDate: number;
}

export interface Product {
  id: string;
  title: string;
  price: number;
  currency: string;
  imageUrl: string;
  mlUrl: string;
  mlId: string;
  category: string;
  lastScrapedAt: number;
  affiliateUrl?: string;
}

export type PaymentPurpose = 'class' | 'subscription' | 'subscriptionChange' | 'group' | 'classPackage' | 'tournament';

export interface PaymentPreferenceResponse {
  url: string;
  paymentId: string;
}

export type PaymentStatus = 'pending' | 'authorized' | 'failed' | 'refunded';

// --- Paquetes de clases (se compran una vez y se van agendando clase por clase) ---
export interface ClassPackage {
  id: string;
  name: string;
  classCount: number;
  price: number;
  validityDays: number;
  description?: string;
  active: boolean;
}

// --- Torneos (formato todos-contra-todos por grupos) ---
export type TournamentStatus = 'open' | 'groups_generated' | 'completed' | 'cancelled';

export interface Tournament {
  id: string;
  name: string;
  level: 'principiante' | 'intermedio' | 'avanzado';
  description?: string;
  registrationFee: number;
  registrationDeadline: number; // epoch ms
  maxParticipants?: number;
  groupSize: number;
  status: TournamentStatus;
  participantIds: string[];
  pendingHolds?: Record<string, { expiresAt: number }>;
}

export interface TournamentStanding {
  played: number;
  won: number;
  lost: number;
  setsWon: number;
  setsLost: number;
  points: number;
}

export interface TournamentGroup {
  id: string;
  name: string;
  playerIds: string[];
  standings?: Record<string, TournamentStanding>;
}

export interface TournamentMatch {
  id: string;
  groupId: string;
  playerAId: string;
  playerBId: string;
  status: 'pending' | 'completed';
  scoreA?: number;
  scoreB?: number;
  winnerId?: string;
}

export type UserPackageStatus = 'active' | 'completed' | 'expired';

export interface UserPackage {
  id: string;
  userId: string;
  packageId: string;
  packageName: string;
  totalClasses: number;
  usedClasses: number;
  remainingClasses: number;
  purchasedAt: number;
  expiresAt: number;
  status: UserPackageStatus;
  paymentId: string;
}
