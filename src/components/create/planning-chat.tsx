"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import {
  Send,
  Loader2,
  Sparkles,
  User,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Message {
  id?: string;
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
}

interface PlanningChatProps {
  siteId: string;
  siteName: string;
  onReadyToArchitect: () => void;
}

export function PlanningChat({
  siteId,
  siteName,
  onReadyToArchitect,
}: PlanningChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [readyToArchitect, setReadyToArchitect] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  // Load existing conversation on mount
  useEffect(() => {
    async function loadMessages() {
      try {
        const res = await fetch(`/api/sites/${siteId}/chat`);
        if (res.ok) {
          const data = await res.json();
          setMessages(data);

          // Check if AI already signaled readiness
          const lastAssistant = [...data]
            .reverse()
            .find((m: Message) => m.role === "assistant");
          if (lastAssistant?.content.includes('"readyToArchitect": true')) {
            setReadyToArchitect(true);
          }
        }
      } catch (err) {
        console.error("Failed to load messages:", err);
      } finally {
        setIsLoading(false);
      }
    }
    loadMessages();
  }, [siteId]);

  // Auto-scroll on new messages
  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Send initial greeting if no messages exist
  useEffect(() => {
    if (!isLoading && messages.length === 0) {
      sendMessage(
        `Hi! I want to build a website called "${siteName}". Help me plan it out.`
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading]);

  async function sendMessage(text: string) {
    if (isStreaming) return;

    const userMessage: Message = { role: "user", content: text };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsStreaming(true);

    // Add placeholder for assistant response
    const assistantMessage: Message = { role: "assistant", content: "" };
    setMessages((prev) => [...prev, assistantMessage]);

    try {
      const res = await fetch(`/api/sites/${siteId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to send message");
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let fullResponse = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        fullResponse += chunk;

        // Update the last assistant message with streamed content
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: "assistant",
            content: fullResponse,
          };
          return updated;
        });
      }

      // Check if AI signaled readiness
      if (fullResponse.includes('"readyToArchitect": true')) {
        setReadyToArchitect(true);
      }
    } catch (error) {
      console.error("Chat error:", error);
      // Remove the empty assistant message on error
      setMessages((prev) => {
        const updated = [...prev];
        if (
          updated.length > 0 &&
          updated[updated.length - 1].content === ""
        ) {
          updated.pop();
        }
        return updated;
      });
    } finally {
      setIsStreaming(false);
      textareaRef.current?.focus();
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (input.trim() && !isStreaming) {
      sendMessage(input.trim());
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }

  // Strip the JSON readiness flag from displayed messages
  function displayContent(content: string): string {
    return content.replace(/```json\s*\{[^}]*"readyToArchitect"[^}]*\}\s*```/g, "").trim();
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-220px)] flex-col">
      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-3xl space-y-4">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={cn(
                "flex gap-3",
                msg.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              {msg.role === "assistant" && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900">
                  <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                </div>
              )}
              <Card
                className={cn(
                  "max-w-[80%] px-4 py-3",
                  msg.role === "user"
                    ? "bg-blue-600 text-white"
                    : "bg-zinc-50 dark:bg-zinc-800"
                )}
              >
                <p className="whitespace-pre-wrap text-sm leading-relaxed">
                  {displayContent(msg.content)}
                  {msg.role === "assistant" &&
                    isStreaming &&
                    i === messages.length - 1 && (
                      <span className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-current" />
                    )}
                </p>
              </Card>
              {msg.role === "user" && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-200 dark:bg-zinc-700">
                  <User className="h-4 w-4 text-zinc-600 dark:text-zinc-300" />
                </div>
              )}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Ready to architect banner */}
      {readyToArchitect && (
        <div className="border-t bg-emerald-50 px-4 py-3 dark:bg-emerald-950/30">
          <div className="mx-auto flex max-w-3xl items-center justify-between">
            <p className="text-sm text-emerald-700 dark:text-emerald-300">
              The AI has enough information to design your site architecture.
            </p>
            <Button
              onClick={onReadyToArchitect}
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              Generate Architecture
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Input area */}
      <div className="border-t bg-white px-4 py-4 dark:bg-zinc-900">
        <form
          onSubmit={handleSubmit}
          className="mx-auto flex max-w-3xl gap-3"
        >
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe what you want to build..."
            rows={1}
            className="min-h-[44px] max-h-[120px] resize-none"
            disabled={isStreaming}
          />
          <Button
            type="submit"
            size="icon"
            disabled={!input.trim() || isStreaming}
          >
            {isStreaming ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
        <p className="mx-auto mt-2 max-w-3xl text-center text-xs text-muted-foreground">
          The more detail you share, the better your site will be. Press
          Enter to send, Shift+Enter for new line.
        </p>
      </div>
    </div>
  );
}
