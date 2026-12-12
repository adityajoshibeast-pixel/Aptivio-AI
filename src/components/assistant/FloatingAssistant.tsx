"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Check,
  Copy,
  History,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import { useAssistant } from "@/hooks/useAssistant";

const SUGGESTED_PROMPTS = [
  "What career options match my skills?",
  "What skills should I learn next?",
  "Help me discover my strengths.",
  "How can I improve my career profile?",
  "What skills do I need for a career in technology?",
];

export function FloatingAssistant() {
  const [open, setOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const assistant = useAssistant();

  useEffect(() => {
    if (open) assistant.loadConversations();
  }, [open, assistant.loadConversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [assistant.messages, assistant.streaming]);

  const handleSend = (text = draft) => {
    const value = text.trim();
    if (!value) return;
    setDraft("");
    void assistant.sendMessage(value);
  };

  const copyMessage = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard access may be unavailable in restricted browsers.
    }
  };

  if (!open) {
    return (
      <div className="fixed bottom-5 right-4 z-50 sm:bottom-6 sm:right-6">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group flex h-14 w-14 items-center justify-center rounded-full bg-[#7557E8] text-white shadow-[0_16px_40px_rgba(23,37,84,0.24)] transition-transform hover:-translate-y-0.5"
          aria-label="Ask Aptivio AI"
          title="Ask Aptivio AI"
        >
          <Bot className="h-6 w-6" />
        </button>
      </div>
    );
  }

  const isWelcome = assistant.messages.length === 0;

  return (
    <div className="fixed inset-x-2 bottom-2 z-50 h-[calc(100dvh-1rem)] rounded-2xl border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.28)] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[610px] sm:w-[420px]">
      <header className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#7557E8] text-white">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#172554]">Aptivio AI</p>
            <p className="text-[11px] text-slate-500">Career assistant</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => assistant.startNewConversation()}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            aria-label="New conversation"
            title="New conversation"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setHistoryOpen((value) => !value)}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            aria-label="Conversation history"
            title="Conversation history"
          >
            <History className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            aria-label="Close assistant"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {historyOpen ? (
        <div className="h-[calc(100%-8rem)] overflow-y-auto p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#172554]">Recent conversations</h2>
            <button
              type="button"
              onClick={() => void assistant.loadConversations()}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              aria-label="Refresh history"
            >
              <RefreshCw className={`h-4 w-4 ${assistant.loadingHistory ? "animate-spin" : ""}`} />
            </button>
          </div>
          {assistant.loadingHistory ? (
            <div className="flex items-center gap-2 py-8 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading history...
            </div>
          ) : (
            <div className="space-y-2">
              {assistant.conversations.map((conversation) => (
                <div
                  key={conversation.id}
                  className="flex items-center gap-2 rounded-xl border border-slate-100 p-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setHistoryOpen(false);
                      void assistant.openConversation(conversation.id);
                    }}
                    className="min-w-0 flex-1 truncate text-left text-xs font-medium text-slate-700"
                  >
                    {conversation.title || "Career conversation"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const title = window.prompt(
                        "Rename conversation",
                        conversation.title || ""
                      );
                      if (title?.trim()) {
                        void assistant.renameConversation(
                          conversation.id,
                          title.trim()
                        );
                      }
                    }}
                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    aria-label={`Rename ${conversation.title || "conversation"}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void assistant.deleteConversation(conversation.id)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    aria-label={`Delete ${conversation.title || "conversation"}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {assistant.conversations.length === 0 && (
                <p className="py-8 text-center text-xs text-slate-500">
                  No previous conversations yet.
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="h-[calc(100%-8rem)] overflow-y-auto px-4 py-4">
          {isWelcome ? (
            <div>
              <div className="rounded-2xl rounded-tl-md bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-700">
                <p className="font-semibold text-[#172554]">
                  Hello! I&apos;m Aptivio AI, your career intelligence assistant.
                </p>
                <p className="mt-1">
                  I can help you understand your skills, explore career paths and plan your next steps.
                </p>
              </div>
              <div className="mt-4 space-y-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    disabled={assistant.streaming}
                    className="block w-full rounded-xl border border-slate-200 px-3 py-2.5 text-left text-xs text-slate-700 transition-colors hover:border-[#7557E8]/40 hover:bg-[#7557E8]/5 disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {assistant.messages.map((message, messageIndex) => (
                <div
                  key={message.id}
                  className={`group flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`relative max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-5 ${
                      message.role === "user"
                        ? "rounded-br-md bg-[#172554] text-white"
                        : "rounded-tl-md bg-slate-100 text-slate-800"
                    }`}
                  >
                    {message.role === "user" ? (
                      <>
                        <p className="whitespace-pre-wrap">{message.content}</p>
                        <time
                          dateTime={message.created_at}
                          className="mt-1 block text-right text-[9px] text-slate-300"
                        >
                          {new Date(message.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </time>
                      </>
                    ) : message.content ? (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        rehypePlugins={[rehypeSanitize]}
                        components={{
                          h1: ({ children }) => (
                            <h1 className="mb-3 mt-4 text-base font-bold text-[#172554] first:mt-0">{children}</h1>
                          ),
                          h2: ({ children }) => (
                            <h2 className="mb-2 mt-4 text-sm font-bold text-[#172554] first:mt-0">{children}</h2>
                          ),
                          h3: ({ children }) => (
                            <h3 className="mb-2 mt-3 text-xs font-bold text-[#172554] first:mt-0">{children}</h3>
                          ),
                          p: ({ children }) => (
                            <p className="mb-2.5 last:mb-0">{children}</p>
                          ),
                          ul: ({ children }) => (
                            <ul className="mb-2.5 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>
                          ),
                          ol: ({ children }) => (
                            <ol className="mb-2.5 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>
                          ),
                          li: ({ children }) => <li className="pl-0.5">{children}</li>,
                          blockquote: ({ children }) => (
                            <blockquote className="my-2 border-l-2 border-[#7557E8]/50 pl-3 text-slate-600">
                              {children}
                            </blockquote>
                          ),
                          hr: () => <hr className="my-3 border-slate-200" />,
                          strong: ({ children }) => (
                            <strong className="font-bold text-[#172554]">{children}</strong>
                          ),
                          a: ({ href, children }) => (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-[#7557E8] underline underline-offset-2"
                            >
                              {children}
                            </a>
                          ),
                          table: ({ children }) => (
                            <div className="my-3 max-w-full overflow-x-auto rounded-lg border border-slate-200">
                              <table className="min-w-full border-collapse text-left">{children}</table>
                            </div>
                          ),
                          th: ({ children }) => (
                            <th className="border-b border-slate-200 bg-slate-50 px-2 py-1.5 font-bold text-[#172554]">{children}</th>
                          ),
                          td: ({ children }) => (
                            <td className="border-b border-slate-100 px-2 py-1.5 align-top">{children}</td>
                          ),
                          pre: ({ children }) => (
                            <div className="group/code relative my-3 overflow-hidden rounded-lg border border-slate-200 bg-[#172554]">
                              <pre className="max-w-full overflow-x-auto p-3 pr-12 text-[11px] leading-5 text-slate-100">
                                {children}
                              </pre>
                            </div>
                          ),
                          code: ({ className, children }) => {
                            const code = String(children).replace(/\n$/, "");
                            const isBlock = Boolean(className) || code.includes("\n");
                            if (!isBlock) {
                              return (
                                <code className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[11px] text-[#172554]">
                                  {children}
                                </code>
                              );
                            }
                            return (
                              <>
                                <code className={`font-mono ${className || ""}`}>{children}</code>
                                <button
                                  type="button"
                                  onClick={() => void navigator.clipboard.writeText(code)}
                                  className="absolute right-2 top-2 rounded-md border border-white/10 bg-white/10 px-2 py-1 text-[10px] text-white"
                                  aria-label="Copy code"
                                >
                                  Copy
                                </button>
                              </>
                            );
                          },
                        }}
                      >
                        {message.content}
                      </ReactMarkdown>
                    ) : (
                      assistant.streaming ? (
                        <div
                          className="flex items-center gap-2 text-slate-500"
                          role="status"
                          aria-label="Aptivio AI is typing"
                        >
                          <span className="text-[11px] font-medium">Aptivio AI is typing</span>
                          <span className="flex items-center gap-1" aria-hidden="true">
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7557E8] [animation-delay:-0.2s]" />
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7557E8] [animation-delay:-0.1s]" />
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7557E8]" />
                          </span>
                        </div>
                      ) : ""
                    )}
                    {message.role === "assistant" &&
                      message.content &&
                      assistant.streaming &&
                      messageIndex === assistant.messages.length - 1 && (
                        <div
                          className="mt-2 flex items-center gap-1.5 text-slate-400"
                          role="status"
                          aria-label="Aptivio AI is still typing"
                        >
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7557E8] [animation-delay:-0.2s]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7557E8] [animation-delay:-0.1s]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7557E8]" />
                        </div>
                      )}
                    {message.role === "assistant" && message.content && (
                      <div className="mt-2 flex items-center gap-2 border-t border-slate-200/70 pt-2">
                        <button
                          type="button"
                          onClick={() => copyMessage(message.id, message.content)}
                          className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-slate-700"
                          aria-label="Copy response"
                        >
                          {copiedId === message.id ? (
                            <><Check className="h-3 w-3" /> Copied</>
                          ) : (
                            <><Copy className="h-3 w-3" /> Copy</>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void assistant.retryLastMessage()}
                          disabled={assistant.streaming}
                          className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-slate-700 disabled:opacity-50"
                          aria-label="Regenerate response"
                        >
                          <RefreshCw className="h-3 w-3" /> Regenerate
                        </button>
                        <time
                          dateTime={message.created_at}
                          className="ml-auto text-[9px] text-slate-400"
                        >
                          {new Date(message.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </time>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {assistant.loadingMessages && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading conversation...
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      )}

      <div className="h-16 border-t border-slate-100 p-3">
        {assistant.error && (
          <div className="absolute bottom-20 left-4 right-4 flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
            <p className="min-w-0 truncate">{assistant.error}</p>
            <button
              type="button"
              onClick={() => {
                const lastUserMessage = [...assistant.messages]
                  .reverse()
                  .find((message) => message.role === "user");
                if (lastUserMessage) {
                    void assistant.retryLastMessage();
                }
              }}
              disabled={assistant.streaming}
              className="shrink-0 font-semibold underline disabled:opacity-50"
            >
              Retry
            </button>
          </div>
        )}
        <form
          className="flex h-full items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            handleSend();
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={4000}
            placeholder="Ask about your career..."
            className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#7557E8]"
            aria-label="Message Aptivio AI"
          />
          <button
            type="submit"
            disabled={assistant.streaming || !draft.trim()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7557E8] text-white disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Send message"
          >
            {assistant.streaming ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MessageCircle className="h-4 w-4" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
