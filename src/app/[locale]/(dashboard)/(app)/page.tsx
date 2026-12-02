import { getOnboardingProgress } from "@/features/organization/server/onboarding";
import { SchedulerDashboard } from "@/features/scheduler/ui/scheduler-dashboard";
import { PageViewTransition } from "@/components/app-shell/page-view-transition";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/i18n/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: AppLocale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Nav" });

  return { title: t("items.schedule") };
}

export default async function SchedulePage() {
  return (
    <PageViewTransition>
      <SchedulerDashboard onboarding={await getOnboardingProgress()} />
    </PageViewTransition>
  );
}
