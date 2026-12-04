import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUp,
  Compass,
  History,
  MessageSquare,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  maskProfanityWithStars,
  type VontaAiStyle,
} from '../utils/vontaAiModeration';
import { useThemePreference } from '../utils/themePreference';

export interface VontaChatSuggestedLink {
  label: string;
  path: string;
}

export interface VontaChatMessage {
  id: string;
  role: 'user' | 'assistant';
  paragraphs: string[];
  suggestedLink?: VontaChatSuggestedLink | null;
  isWarning?: boolean;
  isError?: boolean;
  createdAt: number;
}

export interface VontaConversation {
  id: string;
  title: string;
  messages: VontaChatMessage[];
  updatedAt: number;
}

const STORAGE_KEY = 'vonta_ai_conversations_v1';

const STARTER_PROMPTS: string[] = [
  'Apa itu VONTA dan untuk apa kegunaannya?',
  'Bagaimana fitur Blueprint, 3D Model, dan Field Pin bekerja?',
  'Peran apa saja yang tersedia di platform VONTA?',
];

const STYLE_LABELS: Record<VontaAiStyle, string> = {
  guide: 'Guide · Clear steps',
  concise: 'Concise · Short',
  detailed: 'Detailed · Walkthrough',
};

const STYLE_BADGES: Record<VontaAiStyle, string> = {
  guide: 'Guide',
  concise: 'Concise',
  detailed: 'Detailed',
};

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function buildConversationTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return 'Untitled';
  return clean.length > 38 ? `${clean.slice(0, 35).trimEnd()}...` : clean;
}

function loadSavedConversations(): VontaConversation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is VontaConversation =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        Array.isArray(item.messages) &&
        item.messages.length > 0
    );
  } catch {
    return [];
  }
}

export default function VontaAiChatPanel() {
  const { resolvedTheme } = useThemePreference();
  const isDark = resolvedTheme === 'dark';

  const [conversations, setConversations] = useState<VontaConversation[]>(() =>
    loadSavedConversations()
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [inputText, setInputText] = useState<string>('');
  const [answerStyle, setAnswerStyle] = useState<VontaAiStyle>('guide');
  const [thinkingConvId, setThinkingConvId] = useState<string | null>(null);
  const [sendingConvId, setSendingConvId] = useState<string | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState<boolean>(false);

  const messagesScrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const thinkingTimerRef = useRef<number>(0);

  // Persist non-empty conversations cleanly to localStorage
  useEffect(() => {
    try {
      const nonEmpty = conversations.filter((c) => c.messages.length > 0);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nonEmpty));
    } catch {
      // Ignore storage quota or private browsing errors cleanly
    }
  }, [conversations]);

  useEffect(() => {
    return () => {
      if (thinkingTimerRef.current) {
        window.clearTimeout(thinkingTimerRef.current);
      }
    };
  }, []);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  const messages = activeConversation?.messages ?? [];
  const isThinkingHere = Boolean(activeId && thinkingConvId === activeId);
  const isSending = Boolean(sendingConvId);

  const scrollChatToBottom = useCallback(() => {
    const el = messagesScrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    scrollChatToBottom();
  }, [messages.length, isThinkingHere, scrollChatToBottom]);

  const handleStartNewChat = useCallback(() => {
    setActiveId(null);
    setInputText('');
    setMobileHistoryOpen(false);
    inputRef.current?.focus();
  }, []);

  const handleSelectConversation = useCallback((id: string) => {
    setActiveId(id);
    setMobileHistoryOpen(false);
  }, []);

  const handleDeleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeId === id) {
        setActiveId(null);
      }
    },
    [activeId]
  );

  const submitMessage = useCallback(
    async (rawMessage: string) => {
      const trimmed = rawMessage.trim();
      if (!trimmed || isSending) return;

      // Immediately apply exact-length star masking on any harsh words in the user bubble
      const { maskedText } = maskProfanityWithStars(trimmed);
      const userMsg: VontaChatMessage = {
        id: createId('u'),
        role: 'user',
        paragraphs: [maskedText],
        createdAt: Date.now(),
      };

      const targetConvId = activeId ?? createId('conv');
      const existingHistory =
        conversations
          .find((c) => c.id === targetConvId)
          ?.messages.filter((m) => !m.isError)
          .map((m) => ({
            role: m.role,
            text: m.paragraphs.join('\n\n'),
          })) ?? [];

      // Step 1: Append the user's message FIRST so it enters the chat log before AI starts thinking
      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.id === targetConvId);
        if (idx >= 0) {
          const updated = [...prev];
          const target = updated[idx];
          updated[idx] = {
            ...target,
            title:
              target.messages.length === 0
                ? buildConversationTitle(maskedText)
                : target.title,
            messages: [...target.messages, userMsg],
            updatedAt: Date.now(),
          };
          return updated;
        }
        return [
          {
            id: targetConvId,
            title: buildConversationTitle(maskedText),
            messages: [userMsg],
            updatedAt: Date.now(),
          },
          ...prev,
        ];
      });

      setActiveId(targetConvId);
      setInputText('');
      setSendingConvId(targetConvId);

      // Step 2: Enter visible Thinking state strictly after the user message renders
      await new Promise<void>((resolve) => {
        thinkingTimerRef.current = window.setTimeout(() => {
          setThinkingConvId(targetConvId);
          resolve();
        }, 140);
      });

      try {
        const res = await fetch('/api/vonta-ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            style: answerStyle,
            history: existingHistory,
          }),
        });

        const data = await res.json().catch(() => null);

        if (!res.ok || !data?.ok) {
          const errMessage =
            typeof data?.message === 'string' && data.message.trim()
              ? data.message.trim()
              : 'VONTA AI could not process your request right now. Please try again shortly.';

          const errorMsg: VontaChatMessage = {
            id: createId('a'),
            role: 'assistant',
            paragraphs: [errMessage],
            isError: true,
            createdAt: Date.now(),
          };
          setConversations((prev) =>
            prev.map((c) =>
              c.id === targetConvId
                ? { ...c, messages: [...c.messages, errorMsg], updatedAt: Date.now() }
                : c
            )
          );
          return;
        }

        // Sync final server-moderated user text in case server normalized anything further
        const serverUserText =
          typeof data.moderatedUserText === 'string' && data.moderatedUserText
            ? data.moderatedUserText
            : maskedText;

        const replyParagraphs =
          Array.isArray(data.reply?.paragraphs) && data.reply.paragraphs.length > 0
            ? (data.reply.paragraphs as string[])
            : ['Silakan ajukan pertanyaan seputar fitur dan layanan VONTA.'];

        const assistantMsg: VontaChatMessage = {
          id: createId('a'),
          role: 'assistant',
          paragraphs: replyParagraphs,
          suggestedLink: data.reply?.suggestedLink ?? null,
          isWarning: Boolean(data.isWarning),
          createdAt: Date.now(),
        };

        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== targetConvId) return c;
            const updatedMsgs = c.messages.map((m) =>
              m.id === userMsg.id ? { ...m, paragraphs: [serverUserText] } : m
            );
            return {
              ...c,
              title:
                updatedMsgs.length === 1
                  ? buildConversationTitle(serverUserText)
                  : c.title,
              messages: [...updatedMsgs, assistantMsg],
              updatedAt: Date.now(),
            };
          })
        );
      } catch {
        const netErr: VontaChatMessage = {
          id: createId('a'),
          role: 'assistant',
          paragraphs: [
            'Unable to reach VONTA AI right now. Please check your connection and try again.',
          ],
          isError: true,
          createdAt: Date.now(),
        };
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConvId
              ? { ...c, messages: [...c.messages, netErr], updatedAt: Date.now() }
              : c
          )
        );
      } finally {
        setThinkingConvId((curr) => (curr === targetConvId ? null : curr));
        setSendingConvId((curr) => (curr === targetConvId ? null : curr));
      }
    },
    [activeId, answerStyle, conversations, isSending]
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitMessage(inputText);
    }
  };

  return (
    <div
      data-testid="vonta-ai-chat-card"
      className={`relative mx-auto flex h-[640px] w-full max-w-[1320px] flex-col overflow-hidden rounded-[24px] border transition-colors md:h-[660px] md:flex-row ${
        isDark
          ? 'border-[#283548] bg-[#151C26] shadow-[0_28px_72px_rgba(0,0,0,0.5)]'
          : 'border-[#D9DEE2] bg-white shadow-[0_26px_68px_rgba(20,34,59,0.09)]'
      }`}
    >
      {mobileHistoryOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileHistoryOpen(false)}
          className="absolute inset-0 z-10 bg-black/30 md:hidden"
        />
      )}

      {/* Left Sidebar: Conversations & + New chat */}
      <aside
        aria-label="Conversations history"
        className={`${
          mobileHistoryOpen
            ? 'absolute inset-y-0 left-0 z-20 flex w-[84%] max-w-[300px] shadow-2xl'
            : 'hidden md:flex'
        } shrink-0 flex-col border-r md:static md:w-[272px] md:shadow-none ${
          isDark
            ? 'border-[#283548] bg-[#111722]'
            : 'border-[#D9DEE2] bg-[#FAFBFD]'
        }`}
      >
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <h3 className="vt-chat-sidebar-title">
            Conversations
          </h3>
          <button
            type="button"
            aria-label="Close conversations"
            onClick={() => setMobileHistoryOpen(false)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#52606B] hover:bg-[#E6E9ED]/60 md:hidden dark:text-[#94A3B8]"
          >
            <X size={17} />
          </button>
        </div>

        <div className="px-5 pb-4">
          <button
            type="button"
            data-testid="vonta-ai-new-chat"
            onClick={handleStartNewChat}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-[14px] font-medium transition-colors ${
              isDark
                ? 'border-[#334155] bg-[#151C26] text-[#F1F5F9] hover:border-[#F0824B] hover:bg-[#1B2432]'
                : 'border-[#D9DEE2] bg-white text-[#1B2A4A] hover:border-[#A64011] hover:bg-[#FFF8F4] hover:text-[#A64011]'
            }`}
          >
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            <span>New chat</span>
          </button>
        </div>

        <div
          className={`border-t ${isDark ? 'border-[#283548]' : 'border-[#E6E9ED]'}`}
        />

        <div
          data-testid="vonta-ai-history-list"
          className="flex-1 overflow-y-auto px-3 py-3"
        >
          {conversations.length === 0 ? (
            <p className="px-2 py-2 text-[14px] leading-relaxed text-[#52606B] dark:text-[#94A3B8]">
              Your first chat will appear here.
            </p>
          ) : (
            <ul className="space-y-1">
              {conversations.map((conv) => {
                const isSelected = conv.id === activeId;
                return (
                  <li key={conv.id} className="group flex items-center gap-1">
                    <button
                      type="button"
                      data-testid={`vonta-ai-history-item-${conv.id}`}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={() => handleSelectConversation(conv.id)}
                      className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13.5px] transition-colors ${
                        isSelected
                          ? isDark
                            ? 'bg-[#D4652F]/18 font-semibold text-[#F0824B]'
                            : 'bg-[#FFF1EA] font-semibold text-[#A64011]'
                          : isDark
                            ? 'text-[#CBD5E1] hover:bg-[#1B2432] hover:text-white'
                            : 'text-[#344250] hover:bg-[#EEF2F6] hover:text-[#1B2A4A]'
                      }`}
                    >
                      <MessageSquare
                        size={14}
                        strokeWidth={1.9}
                        aria-hidden="true"
                        className="shrink-0 opacity-75"
                      />
                      <span className="truncate">{conv.title}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete conversation ${conv.title}`}
                      onClick={() => handleDeleteConversation(conv.id)}
                      className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#64748B] opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 hover:bg-[#FEE2E2] hover:text-[#B91C1C] dark:hover:bg-[#7F1D1D]/40 dark:hover:text-[#FCA5A5]"
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* Right Main Chat Pane */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Chat Header */}
        <div
          className={`flex items-center justify-between gap-4 border-b px-5 py-3.5 sm:px-7 ${
            isDark ? 'border-[#283548]' : 'border-[#E6E9ED]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open conversation history"
              onClick={() => setMobileHistoryOpen((prev) => !prev)}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border md:hidden ${
                isDark
                  ? 'border-[#334155] text-[#E2E8F0]'
                  : 'border-[#D9DEE2] text-[#1B2A4A]'
              }`}
            >
              <History size={16} />
            </button>

            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[#A64011] uppercase dark:text-[#F0824B]">
                VONTA AI · GUIDE
              </p>
              <p
                data-testid="vonta-ai-chat-title"
                className="vt-chat-header-title truncate text-[16.5px] font-semibold tracking-[-0.015em] text-[#1B2A4A] dark:text-[#F1F5F9]"
              >
                {activeConversation?.title ?? 'Untitled'}
              </p>
            </div>
          </div>

          <span className="shrink-0 text-[13.5px] font-medium text-[#52606B] dark:text-[#94A3B8]">
            {STYLE_BADGES[answerStyle]}
          </span>
        </div>

        {/* Scrollable Message Viewport */}
        <div
          ref={messagesScrollRef}
          data-testid="vonta-ai-messages-scroll"
          className="flex-1 overflow-y-auto px-5 py-6 sm:px-9"
        >
          {messages.length === 0 ? (
            <div className="mx-auto flex min-h-full max-w-[580px] flex-col items-center justify-center text-center">
              <div
                aria-hidden="true"
                className={`mb-4 inline-flex h-10 w-10 items-center justify-center rounded-2xl ${
                  isDark
                    ? 'bg-[#D4652F]/18 text-[#F0824B]'
                    : 'bg-[#FFF1EA] text-[#A64011]'
                }`}
              >
                <Sparkles size={20} strokeWidth={2} />
              </div>

              <h3 className="vt-chat-welcome-title">
                What would you like to know about VONTA?
              </h3>

              <p className="mt-2.5 text-[15px] leading-relaxed text-[#52606B] dark:text-[#A9B7C6]">
                Ask about VONTA features, blueprints, 3D workspace, Field Pins, or site roles.
              </p>

              <div className="mt-6 flex flex-col items-center gap-2.5">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    data-testid="vonta-ai-starter-pill"
                    onClick={() => void submitMessage(prompt)}
                    className={`cursor-pointer rounded-full border px-4.5 py-2 text-[13.5px] font-medium transition-colors ${
                      isDark
                        ? 'border-[#334155] bg-[#1B2432] text-[#E2E8F0] hover:border-[#F0824B] hover:text-[#F0824B]'
                        : 'border-[#D9DEE2] bg-white text-[#1B2A4A] hover:border-[#A64011] hover:bg-[#FFF8F4] hover:text-[#A64011]'
                    }`}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto flex w-full max-w-[780px] flex-col gap-6">
              {messages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div
                      data-testid="vonta-ai-user-message"
                      className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap ${
                        isDark
                          ? 'bg-[#1F2938] text-[#F1F5F9]'
                          : 'bg-[#EEF2F7] text-[#1B2A4A]'
                      }`}
                    >
                      {msg.paragraphs.join('\n\n')}
                    </div>
                  </div>
                ) : (
                  <div
                    key={msg.id}
                    data-testid="vonta-ai-assistant-message"
                    className="flex flex-col items-start gap-2"
                  >
                    <span className="text-[11.5px] font-bold tracking-[0.06em] text-[#1B2A4A] uppercase dark:text-[#F1F5F9]">
                      VONTA AI
                    </span>

                    <div
                      className={`space-y-3 text-[15.5px] leading-[1.68] ${
                        msg.isWarning
                          ? 'border-l-2 border-[#D4652F] pl-3.5 text-[#1B2A4A] dark:border-[#F0824B] dark:text-[#F1F5F9]'
                          : msg.isError
                            ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
                            : 'text-[#1B2A4A] dark:text-[#E2E8F0]'
                      }`}
                    >
                      {msg.paragraphs.map((para, pIdx) => (
                        <p key={pIdx} className="m-0 whitespace-pre-line">
                          {para}
                        </p>
                      ))}
                    </div>

                    {msg.suggestedLink && (
                      <Link
                        to={msg.suggestedLink.path}
                        className="mt-1 inline-block text-[15px] font-medium text-[#A64011] underline decoration-[1.5px] underline-offset-4 transition-colors hover:text-[#1B2A4A] dark:text-[#F0824B] dark:hover:text-white"
                      >
                        {msg.suggestedLink.label}
                      </Link>
                    )}
                  </div>
                )
              )}

              {isThinkingHere && (
                <div
                  data-testid="vonta-ai-thinking"
                  aria-live="polite"
                  className="flex flex-col items-start gap-1.5"
                >
                  <span className="text-[11.5px] font-bold tracking-[0.06em] text-[#1B2A4A] uppercase dark:text-[#F1F5F9]">
                    VONTA AI
                  </span>
                  <div className="flex items-center gap-2 text-[15px] text-[#52606B] dark:text-[#A9B7C6]">
                    <span>Thinking</span>
                    <span className="inline-flex items-center gap-1" aria-hidden="true">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#D4652F] dark:bg-[#F0824B]" />
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#D4652F] [animation-delay:160ms] dark:bg-[#F0824B]" />
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#D4652F] [animation-delay:320ms] dark:bg-[#F0824B]" />
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Disclaimer + Composer */}
        <div className="px-5 pt-1 pb-5 sm:px-9">
          <p className="mb-2 text-center text-[12px] text-[#52606B] dark:text-[#94A3B8]">
            VONTA AI can make mistakes. Check important information.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitMessage(inputText);
            }}
            className={`rounded-2xl border px-4 pt-3 pb-2.5 transition-colors ${
              isDark
                ? 'border-[#334155] bg-[#1B2432] focus-within:border-[#F0824B]'
                : 'border-[#D9DEE2] bg-white focus-within:border-[#1B2A4A]'
            }`}
          >
            <textarea
              ref={inputRef}
              data-testid="vonta-ai-input"
              aria-label="Message VONTA AI"
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Message VONTA AI..."
              className="w-full resize-none bg-transparent text-[15px] text-[#1B2A4A] placeholder-[#64748B] focus:outline-none dark:text-[#F1F5F9] dark:placeholder-[#94A3B8]"
            />

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#52606B] dark:text-[#94A3B8]">
                <Compass size={14} strokeWidth={1.9} className="text-[#A64011] dark:text-[#F0824B]" aria-hidden="true" />
                <span>VONTA product topics</span>
              </span>

              <div className="flex items-center gap-2.5">
                <label className="inline-flex items-center gap-1.5 text-[12.5px] text-[#52606B] dark:text-[#94A3B8]">
                  <span>Style</span>
                  <select
                    aria-label="Response style"
                    value={answerStyle}
                    onChange={(e) => setAnswerStyle(e.target.value as VontaAiStyle)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[12.5px] font-medium focus:outline-none ${
                      isDark
                        ? 'border-[#334155] bg-[#151C26] text-[#E2E8F0]'
                        : 'border-[#D9DEE2] bg-[#FAFBFD] text-[#1B2A4A]'
                    }`}
                  >
                    {(Object.keys(STYLE_LABELS) as VontaAiStyle[]).map((key) => (
                      <option key={key} value={key}>
                        {STYLE_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="submit"
                  data-testid="vonta-ai-send"
                  aria-label="Send message"
                  disabled={!inputText.trim() || isSending}
                  className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    isDark
                      ? 'bg-[#D4652F] text-white hover:bg-[#E2743E]'
                      : 'bg-[#1B2A4A] text-white hover:bg-[#304262]'
                  }`}
                >
                  <ArrowUp size={17} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
