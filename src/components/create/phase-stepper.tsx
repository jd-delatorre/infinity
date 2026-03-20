"use client";

import { Check, MessageSquare, LayoutGrid, Paintbrush, Hammer, Eye, Rocket } from "lucide-react";
import { cn } from "@/lib/utils";

const PHASES = [
  { key: "PLANNING", label: "Planning", icon: MessageSquare },
  { key: "ARCHITECTURE", label: "Architecture", icon: LayoutGrid },
  { key: "DESIGNING", label: "Design", icon: Paintbrush },
  { key: "BUILDING", label: "Build", icon: Hammer },
  { key: "PREVIEW", label: "Preview", icon: Eye },
  { key: "DEPLOYING", label: "Deploy", icon: Rocket },
] as const;

const PHASE_ORDER: Record<string, number> = {
  PLANNING: 0,
  ARCHITECTURE: 1,
  DESIGNING: 2,
  BUILDING: 3,
  PREVIEW: 4,
  DEPLOYING: 5,
  ACTIVE: 6,
};

interface PhaseStepperProps {
  currentPhase: string;
}

export function PhaseStepper({ currentPhase }: PhaseStepperProps) {
  const currentIndex = PHASE_ORDER[currentPhase] ?? 0;

  return (
    <div className="flex items-center justify-center gap-0">
      {PHASES.map((phase, index) => {
        const Icon = phase.icon;
        const isComplete = index < currentIndex;
        const isCurrent = index === currentIndex;

        return (
          <div key={phase.key} className="flex items-center">
            {/* Step circle + label */}
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors",
                  isComplete &&
                    "border-emerald-500 bg-emerald-500 text-white",
                  isCurrent &&
                    "border-blue-500 bg-blue-500 text-white",
                  !isComplete &&
                    !isCurrent &&
                    "border-zinc-300 bg-white text-zinc-400 dark:border-zinc-600 dark:bg-zinc-800"
                )}
              >
                {isComplete ? (
                  <Check className="h-5 w-5" />
                ) : (
                  <Icon className="h-5 w-5" />
                )}
              </div>
              <span
                className={cn(
                  "text-xs font-medium",
                  isCurrent && "text-blue-600 dark:text-blue-400",
                  isComplete && "text-emerald-600 dark:text-emerald-400",
                  !isComplete && !isCurrent && "text-zinc-400"
                )}
              >
                {phase.label}
              </span>
            </div>

            {/* Connector line */}
            {index < PHASES.length - 1 && (
              <div
                className={cn(
                  "mx-2 mb-6 h-0.5 w-12 sm:w-16 md:w-20",
                  index < currentIndex
                    ? "bg-emerald-500"
                    : "bg-zinc-200 dark:bg-zinc-700"
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
