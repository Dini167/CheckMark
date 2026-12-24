
import type { User } from '../types/user';

export const getHomePath = (user: User | null, token: string | null) =>
    !user || !token ? '/login'
        : user.role === 'ORG_ADMIN' ? '/organization' // תוספת של Claude
        : user.role === 'TEAM_LEADER' ? '/team-leader' : '/employee';

