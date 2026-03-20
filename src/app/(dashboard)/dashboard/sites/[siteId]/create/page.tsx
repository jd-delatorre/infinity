import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { CreateWizard } from "./create-wizard";

export default async function CreateSitePage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const { siteId } = await params;

  const user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) redirect("/sign-in");

  const site = await db.site.findUnique({
    where: { id: siteId },
    include: {
      sitePlan: true,
    },
  });

  if (!site || site.userId !== user.id) {
    redirect("/dashboard/sites");
  }

  // If site is already active, go to the management dashboard
  if (site.status === "ACTIVE") {
    redirect(`/dashboard/sites/${siteId}`);
  }

  return (
    <CreateWizard
      site={{
        id: site.id,
        name: site.name,
        status: site.status,
        description: site.description,
        sitePlan: site.sitePlan,
      }}
    />
  );
}
