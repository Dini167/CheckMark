export interface CurrentPulse {
    id: number;
    question: string;
    openedAt: string;
    expiresAt: string;
    secondsLeft: number;
}

export interface RedDot {
    date: string;
    user: { id: number; name: string };
    missedCount: number;
}
