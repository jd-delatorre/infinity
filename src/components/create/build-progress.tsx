"use client";

import { useState, useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles, CheckCircle, XCircle, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";

interface GenerationLogEntry {
  t: string;
  s: string;
  m: string;
  d?: string;
}

interface BuildProgressProps {
  siteId: string;
  onBuildComplete: () => void;
}

export function BuildProgress({ siteId, onBuildComplete }: BuildProgressProps) {
  const [status, setStatus] = useState("BUILDING");
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [logEntries, setLogEntries] = useState<GenerationLogEntry[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const logEndRef = useRef<HTMLDivElement>(null);

  // Poll for status updates
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/sites/${siteId}/status`);
        if (!res.ok) return;
        const data = await res.json();

        setStatus(data.status);
        setStep(data.generationStep);
        setError(data.generationError);

        const entries = (data.generationLog ?? []).filter(
          (e: unknown): e is GenerationLogEntry =>
            e != null && typeof e === "object" && "t" in e
        );
        setLogEntries(entries);

        if (data.status === "PREVIEW") {
          clearInterval(interval);
          setTimeout(onBuildComplete, 1000);
        } else if (data.status === "ERROR") {
          clearInterval(interval);
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [siteId, onBuildComplete]);

  // Elapsed timer
  useEffect(() => {
    const timer = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto-scroll log
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logEntries]);

  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;

  function stepColor(s: string): string {
    if (s === "error") return "bg-red-500";
    if (s === "complete") return "bg-emerald-500";
    return "bg-blue-500";
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      {/* Header */}
      <div className="text-center">
        {status === "ERROR" ? (
          <XCircle className="mx-auto h-12 w-12 text-red-500" />
        ) : status === "PREVIEW" ? (
          <CheckCircle className="mx-auto h-12 w-12 text-emerald-500" />
        ) : (
          <Sparkles className="mx-auto h-12 w-12 animate-pulse text-blue-500" />
        )}
        <h2 className="mt-3 text-xl font-bold">
          {status === "ERROR"
            ? "Build Failed"
            : status === "PREVIEW"
              ? "Build Complete!"
              : "Building Your Website"}
        </h2>
        <p className="text-sm text-muted-foreground">
          Elapsed: {minutes.toString().padStart(2, "0")}:
          {seconds.toString().padStart(2, "0")}
        </p>
        {step && status === "BUILDING" && (
          <Badge variant="secondary" className="mt-2">
            {step}
          </Badge>
        )}
      </div>

      {/* Error display */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Activity log */}
      <div className="rounded-lg border bg-zinc-950 p-4">
        <div className="mb-2 flex items-center gap-2 text-xs text-zinc-400">
          <Terminal className="h-3.5 w-3.5" />
          Build Log
        </div>
        <div className="h-64 overflow-y-auto font-mono text-xs">
          {logEntries.length === 0 ? (
            <p className="text-zinc-500">Waiting for build to start...</p>
          ) : (
            logEntries.map((entry, i) => (
              <div key={i} className="flex gap-2 py-0.5">
                <span className="shrink-0 text-zinc-500">
                  {new Date(entry.t).toLocaleTimeString("en-US", {
                    hour12: false,
                  })}
                </span>
                <Badge
                  className={cn(
                    "h-4 shrink-0 px-1.5 text-[10px] text-white",
                    stepColor(entry.s)
                  )}
                >
                  {entry.s}
                </Badge>
                <span className="text-zinc-200">{entry.m}</span>
                {entry.d && (
                  <span className="text-zinc-500">{entry.d}</span>
                )}
              </div>
            ))
          )}
          <div ref={logEndRef} />
        </div>
      </div>

      {status === "BUILDING" && (
        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          AI is generating your website code...
        </div>
      )}
    </div>
  );
}
