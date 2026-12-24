// תוספת של Claude: כל עמוד חדש נטען רק כשנכנסים אליו, כדי שהטעינה הראשונה של האתר תישאר קלה.
import { lazy } from 'react';

export const AccountPage = lazy(() => import('../account/AccountPage'));
export const AcceptInvitationPage = lazy(() => import('../auth/AcceptInvitationPage'));
export const ForgotPasswordPage = lazy(() => import('../auth/ForgotPasswordPage'));
export const ResetPasswordPage = lazy(() => import('../auth/ResetPasswordPage'));
export const LeavePage = lazy(() => import('../employee/LeavePage'));
export const TasksPage = lazy(() => import('../employee/TasksPage'));
export const AnnouncementsPage = lazy(() => import('../leader/AnnouncementsPage'));
export const LeaveRequestsPage = lazy(() => import('../leader/LeaveRequestsPage'));
export const NonWorkingDaysPage = lazy(() => import('../leader/NonWorkingDaysPage'));
export const TeamAuditPage = lazy(() => import('../leader/TeamAuditPage'));
export const TeamDashboardPage = lazy(() => import('../leader/TeamDashboardPage'));
export const TeamPayrollPage = lazy(() => import('../leader/TeamPayrollPage'));
export const OrganizationAuditPage = lazy(() => import('../organization/OrganizationAuditPage'));
export const OrganizationDashboardPage = lazy(() => import('../organization/OrganizationDashboardPage'));
export const OrganizationPayrollPage = lazy(() => import('../organization/OrganizationPayrollPage'));
export const OrganizationSettingsPage = lazy(() => import('../organization/OrganizationSettingsPage'));
export const TeamsPage = lazy(() => import('../organization/TeamsPage'));
