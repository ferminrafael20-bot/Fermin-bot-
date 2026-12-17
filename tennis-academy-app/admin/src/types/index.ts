export type UserRole = 'student' | 'coach' | 'admin';

export interface AppUser {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
}

export type CoachSpecialty = 'individual' | 'grupal' | 'ambas';

export interface Coach {
  id: string;
  name: string;
  photoUrl?: string;
  phone?: string;
  email?: string;
  specialty: CoachSpecialty;
  active: boolean;
  monthlySalary?: number; // sueldo fijo mensual (CLP)
  ratePerClass?: number; // lo que se le paga por cada clase particular dictada (CLP)
  ratePerGroupMonthly?: number; // lo que se le paga por mes por cada grupo asignado (CLP)
}

export type Level = 'principiante' | 'intermedio' | 'avanzado';

export interface ClassSlot {
  id: string;
  title: string;
  coachId: string;
  coachName: string;
  date: string;
  startTime: string;
  endTime: string;
  capacity: number;
  bookedBy: string[];
  pendingHolds?: Record<string, { bookingId: string; expiresAt: number }>;
  waitlist?: string[];
  price: number;
  level: Level;
  status: 'open' | 'full' | 'cancelled';
}

export interface TrainingGroup {
  id: string;
  name: string;
  level: Level;
  coachId: string;
  coachName: string;
  schedule: string;
  capacity: number;
  memberIds: string[];
  pendingMemberIds?: string[];
  waitlist?: string[];
  monthlyPrice: number;
}

export type BookingStatus = 'pending_payment' | 'confirmed' | 'moved' | 'cancelled';

export interface Booking {
  id: string;
  userId: string;
  slotId: string;
  status: BookingStatus;
  paymentId?: string;
  packageId?: string;
  attended?: boolean;
  createdAt: any;
}

export type PaymentPurpose = 'class' | 'group' | 'subscription' | 'subscriptionChange' | 'classPackage' | 'tournament';
export type PaymentStatus = 'pending' | 'authorized' | 'failed' | 'refunded';

export interface Payment {
  id: string;
  userId: string;
  purpose: PaymentPurpose;
  purposeId: string;
  amount: number;
  status: PaymentStatus;
  createdAt: any;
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

export interface ClassPackage {
  id: string;
  name: string;
  classCount: number;
  price: number;
  validityDays: number;
  description?: string;
  active: boolean;
}

export type TournamentStatus = 'open' | 'groups_generated' | 'completed' | 'cancelled';

export interface Tournament {
  id: string;
  name: string;
  level: Level;
  description?: string;
  registrationFee: number;
  registrationDeadline: number; // epoch ms
  maxParticipants?: number;
  groupSize: number;
  status: TournamentStatus;
  participantIds: string[];
  pendingHolds?: Record<string, { expiresAt: number }>;
  createdAt: any;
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

export type TournamentMatchStatus = 'pending' | 'completed';

export interface TournamentMatch {
  id: string;
  groupId: string;
  playerAId: string;
  playerBId: string;
  status: TournamentMatchStatus;
  scoreA?: number;
  scoreB?: number;
  winnerId?: string;
}

// --- Administracion interna: gastos, honorarios y asistencia ---

export type ExpenseCategory = 'canchas' | 'cuerdas' | 'pelotas' | 'sueldos' | 'adicionales' | 'otro';

export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  canchas: 'Canchas',
  cuerdas: 'Cuerdas',
  pelotas: 'Pelotas',
  sueldos: 'Sueldos',
  adicionales: 'Adicionales',
  otro: 'Otro',
};

export interface Expense {
  id: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  date: string; // YYYY-MM-DD, el dia en que se genero el gasto
  month: string; // YYYY-MM, para agrupar por mes sin reparsear "date"
  createdAt: number;
}

// Asistencia de un alumno a una clase grupal en un dia puntual (las clases
// particulares usan el campo "attended" directo en el documento de la reserva,
// ya que ahi un classSlot = una fecha unica; los grupos en cambio se repiten
// semana a semana con el mismo documento, asi que necesitan un registro por dia).
export interface GroupAttendanceRecord {
  id: string;
  groupId: string;
  groupName: string;
  date: string; // YYYY-MM-DD
  studentId: string;
  studentName: string;
  present: boolean;
  createdAt: number;
}
