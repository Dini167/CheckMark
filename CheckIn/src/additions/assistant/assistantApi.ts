const ASSISTANT_URL: string = import.meta.env.VITE_ASSISTANT_URL ?? 'http://localhost:8001';

/** Sends a question to the RAG bot and passes each piece of the streamed answer to onText. */
export async function askAssistant(
    question: string,
    conversationId: string,
    onText: (piece: string) => void,
    signal: AbortSignal,
): Promise<void> {
    const token = localStorage.getItem('token');
    const response = await fetch(`${ASSISTANT_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ question, conversationId }),
        signal,
    });
    if (!response.ok || !response.body) {
        throw new Error(`Assistant request failed (${response.status})`);
    }
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    for (;;) {
        const { done, value } = await reader.read();
        if (done) return;
        onText(value);
    }
}
