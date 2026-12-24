

import {useAuth} from '../hooks/useAuth';
import { Navigate } from 'react-router';
import type { ReactNode } from 'react';
import { getHomePath } from '../utils/getHomePath';
import type { Role } from '../types/user'; // תוספת של Claude

export default function ProtectedRoute({ allowedRole, children }: { allowedRole?: Role[], children: ReactNode }) {
    const { user,token } = useAuth();
    const defaultPath = getHomePath(user, token);
    if (!user || !token) {
        return <Navigate replace to="/login" />;
    }
    if (allowedRole && (allowedRole.length > 0 && !allowedRole.includes(user?.role))) {
        return <Navigate replace to={defaultPath} />;
    }
    return children;
}



