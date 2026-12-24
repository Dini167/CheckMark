export interface RegisterFormValues {
    name: string;
    email: string;
    password: string;
    role: "EMPLOYEE" | "ORG_ADMIN" | ""; // תוספת של Claude: ראש צוות מצטרף בהזמנה, ומי שנרשם יכול לפתוח ארגון
    joinCode?: string;
    organizationName?: string; // תוספת של Claude
    workWeek?: "PRIVATE_5" | "PUBLIC_5"; // תוספת של Claude
}

