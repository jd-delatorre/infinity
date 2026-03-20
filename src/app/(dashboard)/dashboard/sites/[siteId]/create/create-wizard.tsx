"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PhaseStepper } from "@/components/create/phase-stepper";
import { PlanningChat } from "@/components/create/planning-chat";
import { ArchitectureView } from "@/components/create/architecture-view";
import { DesignReview } from "@/components/create/design-review";
import { BuildProgress } from "@/components/create/build-progress";
import { SitePreview } from "@/components/create/site-preview";
import { DeployProgress } from "@/components/create/deploy-progress";

interface PageDesign {
  pageName: string;
  pagePath: string;
  screenId?: string;
  imageUrl: string;
}

interface SitePlan {
  id: string;
  sitemap: unknown;
  colorScheme: unknown;
  typography: unknown;
  features: unknown;
  siteType: string | null;
  pageCount: number | null;
  rawPlan: string;
  version: number;
  stitchProjectId?: string | null;
  designScreens?: unknown;
}

interface CreateWizardProps {
  site: {
    id: string;
    name: string;
    status: string;
    description: string;
    sitePlan: SitePlan | null;
  };
}

export function CreateWizard({ site }: CreateWizardProps) {
  const router = useRouter();
  const [currentStatus, setCurrentStatus] = useState(site.status);
  const [sitePlan, setSitePlan] = useState(site.sitePlan);
  const [designs, setDesigns] = useState<PageDesign[] | null>(
    (site.sitePlan?.designScreens as PageDesign[] | null) ?? null
  );

  async function handleReadyToArchitect() {
    try {
      const res = await fetch(`/api/sites/${site.id}/plan`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to generate architecture");
      }
      const plan = await res.json();
      setSitePlan(plan);
      setCurrentStatus("ARCHITECTURE");
    } catch (error) {
      alert(
        error instanceof Error ? error.message : "Failed to generate architecture"
      );
    }
  }

  // Architecture approved → go to Design phase
  function handleApproveArchitecture() {
    setCurrentStatus("DESIGNING");
  }

  // Designs generated from Stitch
  function handleDesignsGenerated(newDesigns: PageDesign[]) {
    setDesigns(newDesigns);
  }

  // User approves designs → trigger build
  async function handleApproveDesigns() {
    await triggerBuild();
  }

  // User skips designs → trigger build directly
  async function handleSkipDesigns() {
    await triggerBuild();
  }

  async function triggerBuild() {
    try {
      const res = await fetch(`/api/sites/${site.id}/build`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to start build");
      }
      setCurrentStatus("BUILDING");
    } catch (error) {
      alert(
        error instanceof Error ? error.message : "Failed to start build"
      );
    }
  }

  async function handleApproveAndDeploy() {
    try {
      const res = await fetch(`/api/sites/${site.id}/deploy`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to start deployment");
      }
      setCurrentStatus("DEPLOYING");
    } catch (error) {
      alert(
        error instanceof Error ? error.message : "Failed to start deployment"
      );
    }
  }

  function handleBuildComplete() {
    setCurrentStatus("PREVIEW");
  }

  function handleDeployComplete() {
    router.push(`/dashboard/sites/${site.id}`);
  }

  function renderPhaseContent() {
    switch (currentStatus) {
      case "PLANNING":
        return (
          <PlanningChat
            siteId={site.id}
            siteName={site.name}
            onReadyToArchitect={handleReadyToArchitect}
          />
        );
      case "ARCHITECTURE":
        return (
          <ArchitectureView
            siteId={site.id}
            sitePlan={sitePlan}
            onApproveAndBuild={handleApproveArchitecture}
            onPlanUpdated={setSitePlan}
          />
        );
      case "DESIGNING":
        return (
          <DesignReview
            siteId={site.id}
            designs={designs}
            stitchEnabled={true}
            onApproveDesigns={handleApproveDesigns}
            onSkipDesigns={handleSkipDesigns}
            onDesignsGenerated={handleDesignsGenerated}
          />
        );
      case "BUILDING":
        return (
          <BuildProgress
            siteId={site.id}
            onBuildComplete={handleBuildComplete}
          />
        );
      case "PREVIEW":
        return (
          <SitePreview
            siteId={site.id}
            onApproveAndDeploy={handleApproveAndDeploy}
          />
        );
      case "DEPLOYING":
        return (
          <DeployProgress
            siteId={site.id}
            onDeployComplete={handleDeployComplete}
          />
        );
      default:
        return <p>Unknown phase: {currentStatus}</p>;
    }
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header with stepper */}
      <div className="border-b bg-white px-4 py-4 dark:bg-zinc-900">
        <h1 className="mb-4 text-center text-lg font-semibold">{site.name}</h1>
        <PhaseStepper currentPhase={currentStatus} />
      </div>

      {/* Phase content */}
      <div className="flex-1 overflow-hidden">{renderPhaseContent()}</div>
    </div>
  );
}
