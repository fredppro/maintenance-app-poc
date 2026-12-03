"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { MotionConfig } from "motion/react";
import { toast } from "sonner";
import LanguageSwitcher from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { authClient } from "@/features/auth/client";
import {
  TenantContextSelector,
  type TenantContextOption,
} from "@/features/organization/ui/tenant-context-selector";
import { usePathname, useRouter } from "@/i18n/routing";
import { AppSidebar, type AppUser } from "./app-sidebar";
import { findNavItem } from "./nav";
import { MaintenanceSearch } from "./maintenance-search";

export function AppShell({
  children,
  user,
  tenantContexts,
  selectedSiteId,
  canManageMembers,
  organizationLogoId = null,
  defaultSidebarOpen,
}: {
  children: ReactNode;
  user: AppUser;
  tenantContexts: TenantContextOption[];
  selectedSiteId: string;
  canManageMembers: boolean;
  /** Stored file id of the organization logo, if it has one. */
  organizationLogoId?: string | null;
  defaultSidebarOpen: boolean;
}) {
  const t = useTranslations("Nav");
  const router = useRouter();
  const pathname = usePathname();
  const current = findNavItem(pathname);
  const selected = tenantContexts.find((c) => c.siteId === selectedSiteId);

  async function signOut() {
    const { error } = await authClient.signOut();
    if (error) {
      toast.error(error.message);
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <MotionConfig reducedMotion="user">
      <SidebarProvider defaultOpen={defaultSidebarOpen} className="h-dvh overflow-hidden">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-foreground focus:ring-2 focus:ring-ring"
        >
          {t("skipToContent")}
        </a>
        <AppSidebar
          user={user}
          canManageMembers={canManageMembers}
          onAccount={() => router.push("/account")}
          logo={
            organizationLogoId && selected
              ? { src: `/api/files/${organizationLogoId}`, alt: selected.organizationName }
              : undefined
          }
          onSignOut={signOut}
        />
        <SidebarInset className="min-h-0 min-w-0 overflow-hidden">
          <header className="@container/shell flex h-[calc(3.5rem+env(safe-area-inset-top))] shrink-0 items-center gap-2 border-b border-border bg-background px-page pt-[env(safe-area-inset-top)] sm:px-page-desktop">
            <SidebarTrigger aria-label={t("toggleSidebar")} />
            <Separator orientation="vertical" className="h-5" />
            <Breadcrumb className="min-w-0 flex-1">
              <BreadcrumbList className="min-w-0 flex-nowrap">
                <BreadcrumbItem className="min-w-0 max-w-[min(14rem,45%)]">
                  {tenantContexts.length > 1 ? (
                    <TenantContextSelector
                      options={tenantContexts}
                      selectedSiteId={selectedSiteId}
                      label={t("switchContext")}
                      displaySelectedOrganizationName={false}
                      className="w-fit min-w-0 max-w-full"
                    />
                  ) : (
                    <span className="block min-w-0 truncate text-foreground">
                      {selected?.siteName ?? t("noContext")}
                    </span>
                  )}
                </BreadcrumbItem>
                {current && (
                  <>
                    <BreadcrumbSeparator />
                  <BreadcrumbItem className="hidden sm:inline-flex">
                    {t(`groups.${current.group.id}`)}
                  </BreadcrumbItem>
                  <BreadcrumbSeparator className="hidden sm:block" />
                  <BreadcrumbItem className="min-w-0">
                    <BreadcrumbPage className="truncate">
                      {t(`items.${current.item.id}`)}
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                  </>
                )}
              </BreadcrumbList>
            </Breadcrumb>
            <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
              <MaintenanceSearch />
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
          </header>
          <div
            id="main-content"
            tabIndex={-1}
            className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain scroll-mt-14 pb-[env(safe-area-inset-bottom)]"
          >
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </MotionConfig>
  );
}
