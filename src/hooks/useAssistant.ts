"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getFirebaseAuth } from "@/lib/firebase";
import { authorizedFetch } from "@/lib/api-client";
import type { AiConversation, AiMessage } from "@/types";

export function useAssistant() {
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  const loadConversations = useCallback(async () => {
    setLoadingHistory(true);
    setError(null);
    try {
      const data = await authorizedFetch<{ conversations: AiConversation[] }>(
        "/api/assistant/conversations"
      );
      setConversations(data.conversations);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load history.");
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  const openConversation = useCallback(async (id: string) => {
    setLoadingMessages(true);
    setError(null);
    setConversationId(id);
    try {
      const data = await authorizedFetch<{ messages: AiMessage[] }>(
        `/api/assistant/conversations/${id}/messages`
      );
      setMessages(data.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load messages.");
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  const startNewConversation = useCallback(() => {
    abortRef.current?.abort();
    inFlightRef.current = false;
    setConversationId(null);
    setMessages([]);
    setError(null);
  }, []);

  const sendMessage = useCallback(
    async (content: string) => {
      const message = content.trim();
      if (!message || inFlightRef.current) return;

      const currentUser = getFirebaseAuth().currentUser;
      if (!currentUser) {
        setError("You must be signed in to use the assistant.");
        return;
      }

      setStreaming(true);
      inFlightRef.current = true;
      setError(null);
      const optimisticUserId = `local-user-${Date.now()}`;
      const optimisticAssistantId = `local-assistant-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: optimisticUserId,
          conversation_id: conversationId || "",
          firebase_uid: currentUser.uid,
          role: "user",
          content: message,
          created_at: new Date().toISOString(),
          model_name: null,
          token_usage: null,
        },
        {
          id: optimisticAssistantId,
          conversation_id: conversationId || "",
          firebase_uid: currentUser.uid,
          role: "assistant",
          content: "",
          created_at: new Date().toISOString(),
          model_name: null,
          token_usage: null,
        },
      ]);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const token = await currentUser.getIdToken();
        const response = await fetch("/api/assistant/chat", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            Accept: "text/event-stream",
          },
          body: JSON.stringify({
            conversationId,
            message,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const payload = await response.json().catch(() => null);
          throw new Error(
            typeof payload?.error === "string"
              ? payload.error
              : `Assistant request failed (${response.status}).`
          );
        }
        if (!response.body) {
          throw new Error("The assistant response stream was unavailable.");
        }

        const headerConversationId =
          response.headers.get("X-Conversation-Id");
        if (headerConversationId) {
          setConversationId(headerConversationId);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split(/\r?\n\r?\n/);
          buffer = events.pop() || "";

          for (const event of events) {
            const dataLine = event
              .split(/\r?\n/)
              .find((line) => line.startsWith("data:"));
            if (!dataLine) continue;
            const payload = JSON.parse(dataLine.slice(5).trim()) as {
              type: "meta" | "delta" | "done" | "error";
              conversationId?: string;
              content?: string;
              message?: string;
            };
            if (payload.type === "meta" && payload.conversationId) {
              setConversationId(payload.conversationId);
            }
            if (payload.type === "delta" && payload.content) {
              setMessages((prev) =>
                prev.map((item) =>
                  item.id === optimisticAssistantId
                    ? { ...item, content: item.content + payload.content }
                    : item
                )
              );
            }
            if (payload.type === "error") {
              throw new Error(
                payload.message || "The assistant response was interrupted."
              );
            }
          }
        }

        await loadConversations();
      } catch (err) {
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error ? err.message : "Failed to contact the assistant.";
        setError(message);
        setMessages((prev) =>
          prev.map((item) =>
            item.id === optimisticAssistantId
              ? { ...item, content: "I couldn't complete that response. Please try again." }
              : item
          )
        );
      } finally {
        setStreaming(false);
        inFlightRef.current = false;
      }
    },
    [conversationId, loadConversations, streaming]
  );

  const renameConversation = useCallback(
    async (id: string, title: string) => {
      try {
        const data = await authorizedFetch<{ conversation: AiConversation }>(
          `/api/assistant/conversations/${id}`,
          { method: "PATCH", body: JSON.stringify({ title }) }
        );
        setConversations((prev) =>
          prev.map((item) => (item.id === id ? data.conversation : item))
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to rename.");
      }
    },
    []
  );

  const deleteConversation = useCallback(
    async (id: string) => {
      try {
        await authorizedFetch<{ deletedId: string }>(
          `/api/assistant/conversations/${id}`,
          { method: "DELETE" }
        );
        setConversations((prev) => prev.filter((item) => item.id !== id));
        if (conversationId === id) startNewConversation();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to delete.");
      }
    },
    [conversationId, startNewConversation]
  );

  const retryLastMessage = useCallback(async () => {
    const lastUserMessage = [...messages]
      .reverse()
      .find((item) => item.role === "user");
    if (!lastUserMessage) return;

    setMessages((prev) =>
      prev.filter(
        (item) =>
          item.role !== "assistant" ||
          item.id !== [...prev].reverse().find((candidate) => candidate.role === "assistant")?.id
      )
    );

    const currentUser = getFirebaseAuth().currentUser;
    if (!currentUser || inFlightRef.current) return;

    setStreaming(true);
    inFlightRef.current = true;
    setError(null);
    const optimisticAssistantId = `local-assistant-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: optimisticAssistantId,
        conversation_id: conversationId || "",
        firebase_uid: currentUser.uid,
        role: "assistant",
        content: "",
        created_at: new Date().toISOString(),
        model_name: null,
        token_usage: null,
      },
    ]);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const token = await currentUser.getIdToken();
      const response = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          conversationId,
          message: lastUserMessage.content,
          retry: true,
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(
          typeof payload?.error === "string"
            ? payload.error
            : `Assistant request failed (${response.status}).`
        );
      }
      if (!response.body) throw new Error("The assistant response stream was unavailable.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() || "";
        for (const event of events) {
          const dataLine = event.split(/\r?\n/).find((line) => line.startsWith("data:"));
          if (!dataLine) continue;
          const payload = JSON.parse(dataLine.slice(5).trim()) as {
            type: "meta" | "delta" | "done" | "error";
            conversationId?: string;
            content?: string;
            message?: string;
          };
          if (payload.type === "meta" && payload.conversationId) setConversationId(payload.conversationId);
          if (payload.type === "delta" && payload.content) {
            setMessages((prev) =>
              prev.map((item) =>
                item.id === optimisticAssistantId
                  ? { ...item, content: item.content + payload.content }
                  : item
              )
            );
          }
          if (payload.type === "error") throw new Error(payload.message || "The assistant response was interrupted.");
        }
      }
      await loadConversations();
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : "Failed to retry.");
      }
    } finally {
      setStreaming(false);
      inFlightRef.current = false;
    }
  }, [conversationId, loadConversations, messages]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  return {
    conversations,
    conversationId,
    messages,
    loadingHistory,
    loadingMessages,
    streaming,
    error,
    loadConversations,
    openConversation,
    startNewConversation,
    sendMessage,
    renameConversation,
    deleteConversation,
    retryLastMessage,
  };
}
