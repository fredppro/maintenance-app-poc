import { InventoryPageClient } from "./inventory-page-client";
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

  return { title: t("items.inventory") };
}

export default function InventoryPage() {
  return (
    <PageViewTransition>
      <InventoryPageClient />
    </PageViewTransition>
  );
}
