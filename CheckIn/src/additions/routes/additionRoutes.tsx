// תוספת של Claude: הנתיבים של כל העמודים החדשים. נכנסים לתוך <Routes> ב־AppRoutes.tsx.
import { Suspense, type ReactNode } from 'react';
import { Navigate, Route } from 'react-router';
import ProtectedRoute from '../../routes/ProtectedRoute';
import {
    AccountPage,
    AcceptInvitationPage,
    ForgotPasswordPage,
    ResetPasswordPage,
    LeavePage,
    TasksPage,
    AnnouncementsPage,
    LeaveRequestsPage,
    NonWorkingDaysPage,
    TeamAuditPage,
    TeamDashboardPage,
    TeamPayrollPage,
    OrganizationAuditPage,
    OrganizationDashboardPage,
    OrganizationPayrollPage,
    OrganizationSettingsPage,
    TeamsPage,
} from './lazyPages';

const WORKERS = ['EMPLOYEE', 'TEAM_LEADER'] as const;
const LEADER = ['TEAM_LEADER'] as const;
const ADMIN = ['ORG_ADMIN'] as const;

/** A page for signed-out visitors; a signed-in user goes to their home page. */
function guestOnly(element: ReactNode, signedIn: boolean, homePath: string) {
    return signedIn ? <Navigate replace to={homePath} /> : lazyPage(element);
}

const loading = <div className="page"><p className="loading">טוען...</p></div>;
const lazyPage = (page: ReactNode) => <Suspense fallback={loading}>{page}</Suspense>;

export function additionRoutes(signedIn: boolean, homePath: string) {
    const only = (roles: readonly ('EMPLOYEE' | 'TEAM_LEADER' | 'ORG_ADMIN')[], page: ReactNode) => (
        <ProtectedRoute allowedRole={[...roles]}>{lazyPage(page)}</ProtectedRoute>
    );
    return (
        <>
            <Route path="/forgot-password" element={guestOnly(<ForgotPasswordPage />, signedIn, homePath)} />
            <Route path="/reset-password/:token" element={lazyPage(<ResetPasswordPage />)} />
            <Route path="/invite/:token" element={guestOnly(<AcceptInvitationPage />, signedIn, homePath)} />
            <Route path="/account" element={<ProtectedRoute>{lazyPage(<AccountPage />)}</ProtectedRoute>} />

            <Route path="/employee/leave" element={only(WORKERS, <LeavePage />)} />
            <Route path="/employee/tasks" element={only(WORKERS, <TasksPage />)} />

            <Route path="/team-leader/dashboard" element={only(LEADER, <TeamDashboardPage />)} />
            <Route path="/team-leader/leave-requests" element={only(LEADER, <LeaveRequestsPage />)} />
            <Route path="/team-leader/payroll" element={only(LEADER, <TeamPayrollPage />)} />
            <Route path="/team-leader/announcements" element={only(LEADER, <AnnouncementsPage />)} />
            <Route path="/team-leader/non-working-days" element={only(LEADER, <NonWorkingDaysPage />)} />
            <Route path="/team-leader/audit" element={only(LEADER, <TeamAuditPage />)} />

            <Route path="/organization" element={only(ADMIN, <OrganizationDashboardPage />)} />
            <Route path="/organization/teams" element={only(ADMIN, <TeamsPage />)} />
            <Route path="/organization/payroll" element={only(ADMIN, <OrganizationPayrollPage />)} />
            <Route path="/organization/settings" element={only(ADMIN, <OrganizationSettingsPage />)} />
            <Route path="/organization/audit" element={only(ADMIN, <OrganizationAuditPage />)} />
        </>
    );
}
