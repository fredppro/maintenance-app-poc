import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/i18n/messages/en.json";
import {
  TenantContextSelector,
  type TenantContextOption,
} from "./tenant-context-selector";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  switchTenantContext: vi.fn(),
}));

vi.mock("@/i18n/routing", () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}));

vi.mock("@/features/organization/server/actions", () => ({
  switchTenantContext: mocks.switchTenantContext,
}));

const options: TenantContextOption[] = [
  {
    organizationId: "org",
    organizationName: "Workshop",
    siteId: "site-1",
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
];

function renderSelector(selectedSiteId = "site-1") {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <TenantContextSelector
        options={options}
        selectedSiteId={selectedSiteId}
        label="Switch site"
        displaySelectedOrganizationName={false}
        className="w-fit min-w-0 max-w-full"
      />
    </NextIntlClientProvider>,
  );
}

describe("TenantContextSelector", () => {
  beforeEach(() => {
    mocks.replace.mockReset();
    mocks.refresh.mockReset();
    mocks.switchTenantContext.mockReset().mockResolvedValue(undefined);
  });

  it("truncates the selected site while keeping long menu options readable", async () => {
    const user = userEvent.setup();
    renderSelector();

    const trigger = screen.getByRole("combobox", { name: "Switch site" });
    expect(trigger).toHaveClass("w-full", "min-w-0", "max-w-full");
    expect(
      screen.getByText("North workshop with a long descriptive name"),
    ).toHaveClass("truncate");

    trigger.focus();
    await user.keyboard("{ArrowDown}");
    const listbox = await screen.findByRole("listbox");
    expect(listbox).toHaveClass("w-max", "max-w-[min(24rem,90vw)]");
    expect(
      screen.getByRole("option", {
        name: "Workshop — North workshop with a long descriptive name",
      }),
    ).toHaveClass("whitespace-normal", "break-words");

    await user.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => {
      expect(mocks.switchTenantContext).toHaveBeenCalledWith({
        organizationId: "org",
        siteId: "site-2",
      });
    });
    expect(mocks.replace).toHaveBeenCalledWith("/");
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("keeps short selected site names content-sized", () => {
    renderSelector("site-2");

    expect(screen.getByText("South workshop")).toHaveClass("truncate");
    expect(
      screen.getByRole("combobox", { name: "Switch site" }).parentElement,
    ).toHaveClass("w-fit", "min-w-0", "max-w-full");
  });
});
