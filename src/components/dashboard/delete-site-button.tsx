"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DeleteSiteButton({
  siteId,
  siteName,
}: {
  siteId: string;
  siteName: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/sites/${siteId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to delete");
      }
      router.refresh();
    } catch (err) {
      console.error("Delete failed:", err);
      setDeleting(false);
      setConfirming(false);
    }
  }

  if (deleting) {
    return (
      <Button variant="destructive" size="xs" disabled>
        <Loader2 className="h-3 w-3 animate-spin" />
        Deleting...
      </Button>
    );
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-1">
        <Button
          variant="destructive"
          size="xs"
          onClick={() => handleDelete()}
        >
          Delete
        </Button>
        <Button
          variant="outline"
          size="xs"
          onClick={() => setConfirming(false)}
        >
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <Button
      variant="ghost"
      size="icon-xs"
      onClick={() => setConfirming(true)}
      title={`Delete "${siteName}"`}
      className="text-muted-foreground hover:text-destructive"
    >
      <Trash2 className="h-3.5 w-3.5" />
    </Button>
  );
}
