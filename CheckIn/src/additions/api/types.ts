// תוספת של Claude: הטיפוסים של היכולות החדשות, בדיוק לפי מה שהשרת מחזיר (ראו /api-docs).

export interface UserSummary {
    id: number;
    name: string;
}

export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type LeaveType = 'VACATION' | 'RESERVE_DUTY' | 'UNPAID';

export interface VacationBalance {
    year: number;
    entitlement: number;
    used: number;
    pending: number;
    remaining: number;
}

export interface LeaveRequest {
    id: number;
    user: UserSummary;
    type: LeaveType;
    fromDate: string;
    toDate: string;
    workDays: number;
    note: string | null;
    status: ReviewStatus;
    reviewedBy: UserSummary | null;
    reviewedAt: string | null;
    createdAt: string;
}

export interface MonthAbsences {
    vacationDays: number;
    reserveDutyDays: number;
    unpaidLeaveDays: number;
    sickDays: number;
}

export interface PaySummary {
    month: string;
    salary: number | null;
    salaryMissing: boolean;
    workedDays: number;
    regularHours: number;
    overtimeHours: number;
    overtime125Hours: number;
    overtime150Hours: number;
    restDayHours: number;
    basePay: number | null;
    overtimePay: number | null;
    restDayPay: number | null;
    bonus: number | null;
    total: number | null;
    absences: MonthAbsences;
    isLocked: boolean;
    isCurrentMonth: boolean;
}

export interface TeamPayroll {
    month: string;
    isLocked: boolean;
    members: (PaySummary & { user: UserSummary; role: 'EMPLOYEE' | 'TEAM_LEADER' })[];
    employeesTotal: number;
    leaderBonus: number;
    teamTotal: number;
    membersMissingSalary: number;
}

export interface MonthLock {
    month: string;
    lockedAt: string;
    lockedBy: UserSummary;
}

export interface AuditEntry {
    id: number;
    action: string;
    actionLabel: string;
    entityType: string;
    entityId: number | null;
    actor: UserSummary | null;
    details: unknown;
    createdAt: string;
}

export interface AttendanceStats {
    presentDays: number;
    missingDays: number;
    missingExitDays: number;
    excusedDays: number;
    rate: number | null;
}

export interface HoursStats {
    total: number;
    overtime: number;
    restDay: number;
    homeShare: number | null;
}

export interface PendingRequests {
    corrections: number;
    sickNotes: number;
    leaveRequests: number;
}

export interface CostPoint {
    month: string;
    total: number;
    overtimePay: number;
}

export interface TeamDashboard {
    month: string;
    team: { id: number; name: string };
    memberCount: number;
    attendance: AttendanceStats;
    hours: HoursStats;
    pending: PendingRequests;
    payrollTotal: number;
    costTrend: CostPoint[];
    members: { user: UserSummary; presentDays: number; missingDays: number; hours: number; overtimeHours: number }[];
}

export interface OrganizationDashboard {
    month: string;
    memberCount: number;
    attendance: AttendanceStats;
    hours: HoursStats;
    pending: PendingRequests;
    payrollTotal: number;
    costTrend: CostPoint[];
    teams: {
        team: { id: number; name: string };
        leader: UserSummary;
        memberCount: number;
        attendanceRate: number | null;
        missingDays: number;
        overtimeHours: number;
        payrollTotal: number;
        pending: number;
    }[];
}

export type WorkWeek = 'PRIVATE_5' | 'PUBLIC_5';

export interface Organization {
    id: number;
    name: string;
    workWeek: WorkWeek;
    shortDay: number;
    vacationDaysPerYear: number;
    teams: { id: number; name: string; joinCode: string; leader: UserSummary; memberCount: number }[];
    admins: UserSummary[];
}

export interface Invitation {
    id: number;
    email: string;
    role: 'TEAM_LEADER' | 'ORG_ADMIN';
    teamName: string | null;
    hourlyRate: number | null;
    status: 'PENDING' | 'ACCEPTED' | 'EXPIRED';
    expiresAt: string;
    createdAt: string;
    invitedBy: UserSummary;
}

export interface CreatedInvitation extends Invitation {
    inviteUrl: string;
    emailSent: boolean;
}

export interface InvitationPreview {
    organizationName: string;
    role: 'TEAM_LEADER' | 'ORG_ADMIN';
    teamName: string | null;
    email: string;
    expiresAt: string;
}

export interface OrganizationPayroll {
    month: string;
    teams: {
        team: { id: number; name: string };
        leader: UserSummary;
        isLocked: boolean;
        memberCount: number;
        membersMissingSalary: number;
        teamTotal: number;
    }[];
    organizationTotal: number;
    allLocked: boolean;
}

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface Task {
    id: number;
    title: string;
    taskDate: string;
    status: TaskStatus;
    priority: TaskPriority;
    estimatedMinutes: number;
    carriedOverCount: number;
    createdAt: string;
    updatedAt: string;
}

export interface TaskPlan {
    date: string;
    source: 'rules' | 'ai';
    tasks: Task[];
    totalMinutes: number;
    availableMinutes: number;
    overloaded: boolean;
    overloadMinutes: number;
    suggestedToMove: number[];
    message: string;
}

export interface Announcement {
    id: number;
    title: string;
    content: string;
    expiresAt: string | null;
    isActive: boolean;
    author: UserSummary;
    createdAt: string;
}

export type NonWorkingDayType = 'HOLIDAY' | 'VACATION' | 'STUDY_DAY';

export interface NonWorkingDay {
    id: number;
    date: string;
    type: NonWorkingDayType;
    note: string | null;
}

export type SsoProvider = 'GOOGLE' | 'MICROSOFT';

export interface SsoIdentity {
    provider: SsoProvider;
    email: string | null;
    createdAt: string;
}
