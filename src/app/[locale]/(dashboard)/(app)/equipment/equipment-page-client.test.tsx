import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import messages from "@/i18n/messages/en.json";
import { SchedulerStoreProvider } from "@/features/scheduler/store/scheduler-provider";
import type { Equipment, MaintenanceEntry } from "@/features/scheduler/types";
import { EquipmentPageClient } from "./equipment-page-client";

vi.mock("@/i18n/routing", () => ({
  Link: ({ children, ...props }: { children: React.ReactNode }) => <a {...props}>{children}</a>,
}));
vi.mock("@/features/scheduler/ui/equipment-dialog", () => ({
  EquipmentDialog: ({ open, equipment }: { open: boolean; equipment: Equipment | null }) =>
    open ? <div role="dialog">{equipment ? `editing ${equipment.name}` : "creating"}</div> : null,
}));

const equipment = [
  { id: "e1", name: "Press", category: "Machining", sectionId: "sec-1", imageFileId: null },
  { id: "e2", name: "Lathe", category: "Tools", sectionId: null, imageFileId: "img-1" },
] as Equipment[];
const entry = {
  id: "t1",
  equipmentId: "e1",
  status: "scheduled",
  startTime: new Date("2999-01-01"),
  endTime: new Date("2999-01-01"),
} as MaintenanceEntry;

function renderPage(state: object) {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <SchedulerStoreProvider initialState={state}>
        <EquipmentPageClient />
      </SchedulerStoreProvider>
    </NextIntlClientProvider>,
  );
}

async function chooseOption(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  stepsFromSelected: number,
) {
  const trigger = screen.getByRole("combobox", { name: label });
  trigger.focus();
  await user.keyboard("{ArrowDown}");
  await screen.findByRole("listbox");
  await user.keyboard(`${"{ArrowDown}".repeat(stepsFromSelected)}{Enter}`);
}

describe("EquipmentPageClient", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows an empty state with the add action when there is no equipment", () => {
    renderPage({ equipment: [] });
    expect(screen.getByText("No equipment yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add equipment/i })).toBeInTheDocument();
  });

  it("lists equipment with section, unassigned state and upcoming count", () => {
    renderPage({
      equipment,
      entries: [entry],
      sections: [{ id: "sec-1", name: "Dock", siteId: "site-1" }],
    });
    const table = screen.getByRole("table", { name: "Equipment" });
    expect(table.querySelector("thead")).toHaveClass("bg-muted/60");
    expect(table.querySelector("tbody")).toHaveClass("bg-card");
    expect(
      within(table).getByRole("columnheader", { name: "Actions" }),
    ).toHaveAttribute("scope", "col");
    const press = screen.getByRole("row", { name: /Press/ });
    expect(within(press).getByText("Machining · Dock")).toBeInTheDocument();
    expect(within(press).getByText("1")).toBeInTheDocument();
    expect(
      within(screen.getByRole("row", { name: /Lathe/ }))
        .getByText("Tools · Unassigned"),
    ).toBeInTheDocument();
    const mobileList = screen.getByRole("list", { name: "Equipment" });
    expect(mobileList).toHaveClass("@5xl/page:hidden");
    expect(within(mobileList).getByRole("button", { name: "Reorder Press" })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Equipment" }).parentElement?.parentElement)
      .toHaveClass("hidden", "@5xl/page:block");
  });

  it("shares temporary reordering between equipment cards and the desktop table", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const item = this.closest<HTMLElement>("[data-reorder-id]");
      if (!item?.parentElement) return new DOMRect(0, 0, 800, 400);
      const index = Array.from(item.parentElement.children).indexOf(item);
      return this.tagName === "BUTTON"
        ? new DOMRect(8, index * 64 + 12, 44, 44)
        : new DOMRect(0, index * 64, 800, 64);
    });
    const user = userEvent.setup();
    renderPage({ equipment });
    const mobileList = screen.getByRole("list", { name: "Equipment" });
    const table = screen.getByRole("table", { name: "Equipment" });
    await user.click(within(mobileList).getByRole("button", { name: "Reorder Press" }));
    await user.keyboard(" {ArrowDown} ");
    await waitFor(() => {
      expect(Array.from(mobileList.children).map((row) => row.getAttribute("data-reorder-id")))
        .toEqual(["e2", "e1"]);
      expect(Array.from(table.querySelectorAll("tbody tr")).map((row) => row.getAttribute("data-reorder-id")))
        .toEqual(["e2", "e1"]);
    });
  });

  it("filters by name or category and reports when nothing matches", async () => {
    const user = userEvent.setup();
    renderPage({ equipment });
    const search = screen.getByRole("searchbox", { name: /search equipment/i });

    await user.type(search, "tools");
    expect(screen.queryByText("Press")).not.toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Equipment" })).getByText("Lathe"))
      .toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "zzz");
    expect(
      within(screen.getByRole("list", { name: "Equipment" }))
        .getByText("No equipment matches the current filters."),
    ).toBeInTheDocument();
  });

  it("opens the form for a new item or for the selected item", async () => {
    const user = userEvent.setup();
    renderPage({ equipment });

    await user.click(screen.getByRole("button", { name: /add equipment/i }));
    expect(screen.getByRole("dialog")).toHaveTextContent("creating");
  });

  it("uses the shared row action menu for equipment actions", async () => {
    const user = userEvent.setup();
    renderPage({ equipment });
    const equipmentList = screen.getByRole("list", { name: "Equipment" });

    await user.click(
      within(equipmentList).getByRole("button", { name: "Actions: Press" }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      await screen.findByRole("menuitem", { name: "View in schedule" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Edit" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("editing Press");
  });

  it("keeps desktop row actions independent from row editing", async () => {
    const user = userEvent.setup();
    renderPage({ equipment });
    await chooseOption(user, "Sort by", 1);
    const table = screen.getByRole("table", { name: "Equipment" });

    await user.click(
      within(table).getByRole("button", { name: "Actions: Press" }),
    );
    expect(await screen.findByRole("menu")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the form pre-filled for the edited equipment", async () => {
    const user = userEvent.setup();
    renderPage({ equipment });
    await user.click(
      within(screen.getByRole("list", { name: "Equipment" }))
        .getByRole("button", { name: /Edit Lathe/ }),
    );
    expect(screen.getByRole("dialog")).toHaveTextContent("editing Lathe");
  });

  it("opens the edit experience from a named keyboard-accessible table action", async () => {
    const user = userEvent.setup();
    renderPage({ equipment });
    const row = screen.getByRole("row", { name: /Press/ });

    expect(row).not.toHaveAttribute("tabindex");
    within(row).getByRole("button", { name: "Edit Press" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("dialog")).toHaveTextContent("editing Press");
  });

  it.each(["__all__", "__none__"])(
    "filters a literal category named %s instead of treating it as a control value",
    async (categoryName) => {
      const user = userEvent.setup();
      const categorized = [
        ...equipment,
        {
          id: "special",
          name: "Special machine",
          category: categoryName,
          sectionId: null,
          imageFileId: null,
        },
      ] as Equipment[];
      renderPage({ equipment: categorized });

      await chooseOption(user, "Filter by category", 3);

      const list = screen.getByRole("list", { name: "Equipment" });
      expect(within(list).getByText("Special machine")).toBeInTheDocument();
      expect(within(list).queryByText("Press")).not.toBeInTheDocument();
      expect(within(list).queryByText("Lathe")).not.toBeInTheDocument();
    },
  );

  it("combines category filters, sorting, result counts, and pagination", async () => {
    const manyEquipment = Array.from({ length: 12 }, (_, index) => {
      const number = index + 1;
      return {
        id: `e${number}`,
        name: `Machine ${String(number).padStart(2, "0")}`,
        category: number % 2 === 0 ? "Tools" : "Machining",
        sectionId: null,
        imageFileId: null,
      };
    }) as Equipment[];
    const user = userEvent.setup();
    const { container } = renderPage({ equipment: manyEquipment });
    const table = await screen.findByRole("table", { name: "Equipment" });
    const summary = container.querySelector(
      '[data-slot="table-pagination"] [role="status"]',
    );

    expect(summary).toHaveTextContent("Showing 1–10 of 12 items");
    expect(within(table).getAllByRole("row")).toHaveLength(11);

    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(within(table).getAllByRole("row")).toHaveLength(3);

    await chooseOption(user, "Filter by category", 2);
    expect(summary).toHaveTextContent("Showing 1–6 of 6 results (12 total)");
    expect(within(table).getAllByRole("row")).toHaveLength(7);

    await chooseOption(user, "Sort by", 2);
    expect(within(table).getAllByRole("row")[1]).toHaveTextContent("Machine 12");

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(summary).toHaveTextContent("Showing 1–10 of 12 items");
  });
});
