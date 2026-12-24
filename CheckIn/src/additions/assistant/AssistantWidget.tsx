import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../../hooks/useAuth';
import { askAssistant } from './assistantApi';
import { findPageLinks, PAGE_NAMES, signedInReply } from './pageLinks';
import type { Asker } from './pageLinks';
import FormattedAnswer from './FormattedAnswer';
import './assistant.css';

interface Message {
    author: 'user' | 'assistant';
    text: string;
    /** A question to send to the bot if the user answers yes. */
    followUp?: string;
}

const SUGGESTIONS = ['איך מתקנים שעות?', 'איך מחושב השכר?', 'איך מעלים אישור מחלה?'];
const THIS_PAGE_QUESTION = 'מה עושים בעמוד הזה?';
const UNAVAILABLE_MESSAGE = 'העוזר לא זמין כרגע. אפשר לנסות שוב בעוד רגע.';
const YES_ANSWER = 'כן, אשמח';
const SAYS_YES = /^\s*(כן|בטח|אשמח|רוצה|יאללה)/;
const PAGES_BEFORE_SIGN_IN = ['/login', '/register', '/forgot-password'];

export default function AssistantWidget() {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<Message[]>([]);
    const [draft, setDraft] = useState('');
    const [isAnswering, setIsAnswering] = useState(false);
    const conversationId = useRef(crypto.randomUUID());
    const request = useRef<AbortController | null>(null);
    const listEnd = useRef<HTMLDivElement>(null);
    const { user, token } = useAuth();
    const asker: Asker = user && token ? user.role : 'GUEST';
    const { pathname } = useLocation();
    const pageName: string | undefined = PAGE_NAMES[pathname];
    // only inside the site, on pages that need an account, does the user surely have one
    const hasAccount = asker !== 'GUEST' && !PAGES_BEFORE_SIGN_IN.includes(pathname);
    const suggestions = pageName ? [THIS_PAGE_QUESTION, ...SUGGESTIONS.slice(0, 2)] : SUGGESTIONS;

    useEffect(() => {
        listEnd.current?.scrollIntoView({ block: 'end' });
    }, [messages, isOpen]);
    useEffect(() => () => request.current?.abort(), []);

    const appendToAnswer = (piece: string) =>
        setMessages((current) => [...current.slice(0, -1), { author: 'assistant', text: current[current.length - 1].text + piece }]);

    const send = (question: string) => {
        const text = question.trim();
        if (!text || isAnswering) return;
        const lastMessage = messages[messages.length - 1];
        if (lastMessage?.followUp && SAYS_YES.test(text)) return askBot(lastMessage.followUp, text);
        const reply = hasAccount ? signedInReply(text, asker) : null;
        if (reply) {
            setDraft('');
            setMessages((current) => [...current, { author: 'user', text }, { author: 'assistant', ...reply }]);
            return;
        }
        askBot(text, text);
    };

    /** Sends the question to the bot and shows `shownText` as the user's message. */
    const askBot = async (text: string, shownText: string) => {
        const controller = new AbortController();
        request.current = controller;
        setDraft('');
        setIsAnswering(true);
        setMessages((current) => [...current, { author: 'user', text: shownText }, { author: 'assistant', text: '' }]);
        const appendIfCurrent = (piece: string) => {
            if (!controller.signal.aborted) appendToAnswer(piece);
        };
        try {
            // only the page's name goes with the question, never what is shown on it
            const question = pageName ? `[העמוד הנוכחי באתר: "${pageName}"] ${text}` : text;
            await askAssistant(question, conversationId.current, appendIfCurrent, controller.signal);
        } catch {
            appendIfCurrent(`\n\n${UNAVAILABLE_MESSAGE}`);
        } finally {
            if (request.current === controller) setIsAnswering(false);
        }
    };

    const startNewConversation = () => {
        request.current?.abort();
        request.current = null;
        conversationId.current = crypto.randomUUID();
        setMessages([]);
        setIsAnswering(false);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        send(draft);
    };

    const closeOnEscape = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setIsOpen(false);
    };

    return (
        <div className="assistant" onKeyDown={closeOnEscape}>
            {isOpen && (
                <section className="assistant-panel" role="dialog" aria-label="העוזר של CheckIn">
                    <header className="assistant-header">
                        <div>
                            <p className="assistant-title">העוזר של CheckIn</p>
                            <p className="assistant-subtitle">עונה מתוך מדריכי המערכת</p>
                        </div>
                        {messages.length > 0 && (
                            <button type="button" className="assistant-icon-btn" onClick={startNewConversation}>שיחה חדשה</button>
                        )}
                        <button type="button" className="assistant-icon-btn" aria-label="סגירת העוזר" onClick={() => setIsOpen(false)}>✕</button>
                    </header>

                    <div className="assistant-messages" aria-live="polite">
                        {messages.length === 0 && (
                            <div className="assistant-welcome">
                                <p>שלום! אפשר לשאול אותי כל דבר על CheckIn.</p>
                                <div className="assistant-suggestions">
                                    {suggestions.map((suggestion) => (
                                        <button key={suggestion} type="button" onClick={() => send(suggestion)}>{suggestion}</button>
                                    ))}
                                </div>
                            </div>
                        )}
                        {messages.map((message, i) => (
                            <div key={i} className={`assistant-bubble assistant-bubble-${message.author}`}>
                                {message.author === 'user' ? message.text : <FormattedAnswer text={message.text} />}
                                {message.author === 'assistant' && !message.text && <span className="assistant-typing" aria-label="העוזר כותב" />}
                                {message.followUp && i === messages.length - 1 && !isAnswering && (
                                    <div className="assistant-suggestions">
                                        <button type="button" onClick={() => askBot(message.followUp!, YES_ANSWER)}>{YES_ANSWER}</button>
                                    </div>
                                )}
                                {message.author === 'assistant' && !(isAnswering && i === messages.length - 1) && (
                                    <div className="assistant-links">
                                        {findPageLinks(messages[i - 1].text, message.text, asker).map((link) => (
                                            <Link key={link.path} to={link.path}>{link.label} ←</Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                        <div ref={listEnd} />
                    </div>

                    <form className="assistant-form" onSubmit={handleSubmit}>
                        <label htmlFor="assistant-question" className="visually-hidden">שאלה לעוזר</label>
                        <input
                            id="assistant-question"
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            placeholder="כתבו שאלה על CheckIn…"
                            maxLength={440}
                            autoComplete="off"
                            autoFocus
                        />
                        <button type="submit" disabled={isAnswering || !draft.trim()}>שליחה</button>
                    </form>
                </section>
            )}
            <button type="button" className="assistant-launcher" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
                {isOpen ? 'סגירה' : 'יש שאלה?'}
            </button>
        </div>
    );
}
