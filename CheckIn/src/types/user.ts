
export interface User {
    id: number;
    name: string;
    email: string;
    role: Role; // תוספת של Claude: גם מנהל ארגון
    salary: number | null;
    team: Team | null; // תוספת של Claude: למנהל ארגון אין צוות
    organization: { id: number; name: string } | null; // תוספת של Claude
    twoFactorEnabled: boolean; // תוספת של Claude
}
export type Role = "EMPLOYEE" | "TEAM_LEADER" | "ORG_ADMIN"; // תוספת של Claude
export interface Team {
    id: number;
    name: string;
    joinCode?: string;
}
export interface AuthResponse {
    token: string;
    user: User;
}