// תוספת של Claude: אילו ספקי כניסה הוגדרו בשרת (נטען פעם אחת)
import { useQuery } from '@tanstack/react-query';
import { getSsoConfig } from '../api/accountApi';

export function useSsoConfig() {
    return useQuery({ queryKey: ['ssoConfig'], queryFn: getSsoConfig, staleTime: Infinity, retry: false });
}
