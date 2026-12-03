import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/i18n/messages/en.json";
import { SchedulerStoreProvider } from "@/features/scheduler/store/scheduler-provider";
import { AppShell } from "./app-shell";

const pathnameState = vi.hoisted(() => ({ value: "/workers" }));

vi.mock("@/i18n/routing", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => pathnameState.value,
}));
vi.mock("@/features/auth/client", () => ({ authClient: { signOut: vi.fn() } }));
vi.mock("@/features/organization/ui/tenant-context-selector", () => ({
  TenantContextSelector: ({
    options,
    selectedSiteId,
    label,
    className,
  }: {
    options: { siteId: string; siteName: string }[];
    selectedSiteId: string;
    label: string;
    className?: string;
  }) => (
    <button aria-label={label} className={className}>
      {options.find((option) => option.siteId === selectedSiteId)?.siteName}
    </button>
  ),
}));
vi.mock("./app-sidebar", () => ({ AppSidebar: () => null }));

describe("AppShell global search", () => {
  beforeEach(() => {
    pathnameState.value = "/workers";
  });

  it("places the search immediately before the language switcher on non-schedule pages", async () => {
    const user = userEvent.setup();
    render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <SchedulerStoreProvider>
          <AppShell
            user={{ name: "Alex", email: "alex@example.test" }}
            tenantContexts={[{
              organizationId: "org", organizationName: "Workshop",
              siteId: "site", siteName: "Primary workshop and assembly floor", role: "owner",
            }]}
            selectedSiteId="site" canManageMembers defaultSidebarOpen
          >
            <h1>Workers page</h1>
          </AppShell>
        </SchedulerStoreProvider>
      </NextIntlClientProvider>,
    );
    const header = screen.getByRole("banner");
    const skipLink = screen.getByRole("link", {
      name: "Skip to main content",
    });
    expect(skipLink).toHaveAttribute("href", "#main-content");
    expect(document.getElementById("main-content")).toHaveAttribute(
      "tabindex",
      "-1",
    );
    await user.tab();
    expect(skipLink).toHaveFocus();
    expect(header).toHaveClass(
      "@container/shell",
      "px-page",
      "sm:px-page-desktop",
      "pt-[env(safe-area-inset-top)]",
    );
    const mainContent = document.getElementById("main-content");
    expect(mainContent).toHaveClass("overflow-y-auto", "overscroll-y-contain");
    expect(header.closest("[data-slot=sidebar-wrapper]")).toHaveClass("h-dvh", "overflow-hidden");
    const search = within(header).getByRole("button", { name: /^Search\b/ });
    const searchContainer = search.parentElement!;
    const language = within(header).getByRole("button", { name: "Change language" });
    expect(searchContainer.nextElementSibling).toBe(language);
    expect(search).toHaveAttribute("data-size", "default");
    expect(search).toHaveClass("w-full", "min-w-0");
    expect(searchContainer).toHaveClass("min-w-28", "shrink-0", "pointer-coarse:min-w-control-lg");
    expect(searchContainer).toHaveClass("@md/shell:w-36", "@xl/shell:w-44", "@2xl/shell:w-56", "@5xl/shell:w-72");
    expect(search).toHaveTextContent(messages.Search.triggerLabel);
    const siteLabel = within(header).getByText("Primary workshop and assembly floor");
    expect(siteLabel).toHaveClass("truncate");
    expect(siteLabel.closest('[data-slot="breadcrumb-item"]')).toHaveClass("min-w-0");
    expect(screen.getByRole("heading", { name: "Workers page" })).toBeVisible();
    await user.click(search);
    expect(screen.getByRole("dialog", { name: "Search maintenance" })).toBeVisible();
    expect(screen.getByText(messages.Grid.noSearchResults)).toBeVisible();
  });

  it("keeps a multi-site selector compact within the breadcrumb", () => {
    render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <SchedulerStoreProvider>
          <AppShell
            user={{ name: "Alex", email: "alex@example.test" }}
            tenantContexts={[
              {
                organizationId: "org",
                organizationName: "Workshop",
                siteId: "site",
                siteName: "North workshop with a long descriptive name",
                role: "owner",
              },
              {
                organizationId: "org",
                organizationName: "Workshop",
                siteId: "site-2",
                siteName: "South workshop",
                role: "owner",
              },
            ]}
            selectedSiteId="site"
            canManageMembers
            defaultSidebarOpen
          >
            <h1>Workers page</h1>
          </AppShell>
        </SchedulerStoreProvider>
      </NextIntlClientProvider>,
    );

    const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
    const selector = within(breadcrumb).getByRole("button", {
      name: messages.Nav.switchContext,
    });
    expect(selector).toHaveTextContent("North workshop with a long descriptive name");
    expect(selector).toHaveClass("w-fit", "min-w-0", "max-w-full");
    expect(selector.parentElement).toHaveClass("min-w-0");
  });

  it("keeps the labeled search trigger available as the sidebar toggles", async () => {
    const user = userEvent.setup();
    render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <SchedulerStoreProvider>
          <AppShell
            user={{ name: "Alex", email: "alex@example.test" }}
            tenantContexts={[{
              organizationId: "org",
              organizationName: "Workshop",
              siteId: "site",
              siteName: "Workshop",
              role: "owner",
            }]}
            selectedSiteId="site"
            canManageMembers
            defaultSidebarOpen
          >
            <h1>Workers page</h1>
          </AppShell>
        </SchedulerStoreProvider>
      </NextIntlClientProvider>,
    );

    const search = screen.getByRole("button", {
      name: /^Search\b/,
    });
    await user.click(screen.getByRole("button", { name: "Toggle sidebar" }));
    expect(search).toBeInTheDocument();
    expect(search).toHaveTextContent(messages.Search.triggerLabel);
    await user.click(screen.getByRole("button", { name: "Toggle sidebar" }));
    expect(search).toBeInTheDocument();
  });

});
