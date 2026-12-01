import {
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WorkerManagementPage from "./WorkerManagementPage";

const { getWorkersMock } = vi.hoisted(() => ({
  getWorkersMock: vi.fn(),
}));

vi.mock("../server/actions", () => ({
  deleteWorker: vi.fn(),
  getWorkers: getWorkersMock,
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock("./CreateUpdateUser", () => ({
  default: () => null,
}));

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

describe("WorkerManagementPage", () => {
  beforeEach(() => {
    getWorkersMock.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it("shows a recoverable error when loading workers fails", async () => {
    getWorkersMock
      .mockRejectedValueOnce(new Error("network unavailable"))
      .mockResolvedValueOnce([]);
    const onWorkersChange = vi.fn();
    const user = userEvent.setup();

    render(
      <WorkerManagementPage
        onBack={vi.fn()}
        onWorkersChange={onWorkersChange}
      />,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("failedLoad");

    await user.click(screen.getByRole("button", { name: "retry" }));

    await waitFor(() => {
      expect(screen.getByText("noWorkers")).toBeInTheDocument();
    });
    expect(getWorkersMock).toHaveBeenCalledTimes(2);
    expect(onWorkersChange).toHaveBeenCalledWith([]);
  });

  it("renders a named semantic table with a keyboard-accessible edit action", async () => {
    const user = userEvent.setup();
    getWorkersMock.mockResolvedValue([
      {
        id: "worker-1",
        name: "Morgan Lee",
        email: "morgan@example.test",
        phone: null,
        type: "INTERNAL",
        vendorId: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ]);

    render(
      <WorkerManagementPage
        onWorkersChange={vi.fn()}
      />,
    );

    const table = await screen.findByRole("table", { name: "title" });
    expect(
      screen.getByRole("button", {
        name: /Morgan Lee.*morgan@example\.test/,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(table.querySelector("thead")).toHaveClass("bg-muted/60");
    expect(table.querySelector("tbody")).toHaveClass("bg-card");
    expect(
      screen.getByRole("columnheader", { name: "columnName" }),
    ).toHaveAttribute("scope", "col");

    const list = screen.getByRole("list", { name: "title" });
    await user.click(within(list).getByRole("button", { name: "openActions" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await screen.findByRole("menu")).toHaveClass("rounded-xl");
    expect(await screen.findByRole("menuitem", { name: "edit" })).toBeVisible();
    expect(screen.getByRole("menuitem", { name: "edit" })).toHaveClass("rounded-md");
    expect(screen.getByRole("separator")).toHaveClass("mx-2", "my-2");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.keyboard("{Escape}");

    await user.click(within(table).getByRole("button", { name: "openActions" }));
    expect(await screen.findByRole("menu")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.keyboard("{Escape}");

    const row = screen.getByRole("row", { name: /Morgan Lee/ });
    expect(row).not.toHaveAttribute("tabindex");
    within(row).getByRole("button", { name: /edit Morgan Lee/i }).focus();
    await user.keyboard("{Enter}");
    const drawer = await screen.findByRole("dialog");
    expect(drawer).toHaveAttribute("data-slot", "sheet-content");
    expect(drawer).toHaveClass("sm:max-w-md");
    expect(within(drawer).getByRole("button", { name: "close" })).toBeVisible();
  });

  it("uses the shared sheet header and footer for add and edit", async () => {
    getWorkersMock.mockResolvedValue([
      {
        id: "worker-1",
        name: "Morgan Lee",
        email: "morgan@example.test",
        phone: null,
        type: "INTERNAL",
        vendorId: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ]);

    const user = userEvent.setup();
    render(<WorkerManagementPage onWorkersChange={vi.fn()} />);
    await screen.findByRole("table", { name: "title" });

    await user.click(screen.getByRole("button", { name: "createWorker" }));
    let sheet = await screen.findByRole("dialog", { name: "createWorker" });
    expect(within(sheet).getByText("drawerDescription")).toBeVisible();
    expect(within(sheet).getByRole("button", { name: "cancel" })).toBeVisible();
    expect(within(sheet).getByRole("button", { name: "createWorker" })).toBeVisible();
    await user.click(within(sheet).getByRole("button", { name: "close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await user.click(
      within(screen.getByRole("list", { name: "title" })).getByRole("button", {
        name: /Morgan Lee.*morgan@example\.test/,
      }),
    );
    sheet = await screen.findByRole("dialog", { name: "editWorker" });
    expect(within(sheet).getByRole("button", { name: "save" })).toBeVisible();
  });

  it("shares handle-only reordering between desktop and mobile without changing worker data", async () => {
    getWorkersMock.mockResolvedValue(["Morgan Lee", "Taylor Kim"].map((name, index) => ({
      id: `worker-${index + 1}`,
      name,
      email: `worker${index + 1}@example.test`,
      phone: null,
      type: "INTERNAL",
      vendorId: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    })));
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const item = this.closest<HTMLElement>("[data-reorder-id]");
      if (!item?.parentElement) return new DOMRect(0, 0, 800, 400);
      const index = Array.from(item.parentElement.children).indexOf(item);
      return new DOMRect(0, index * 60, 800, 60);
    });
    const user = userEvent.setup();
    const onWorkersChange = vi.fn();
    render(<WorkerManagementPage onWorkersChange={onWorkersChange} />);
    const table = await screen.findByRole("table", { name: "title" });
    const list = screen.getByRole("list");
    const rowIds = (root: HTMLElement, selector: string) =>
      Array.from(root.querySelectorAll(selector)).map((row) => row.getAttribute("data-reorder-id"));

    await user.click(within(table).getAllByRole("button", { name: "handle" })[0]);
    await user.keyboard(" {ArrowDown} ");
    await waitFor(() =>
      expect(
        rowIds(screen.getByRole("table", { name: "title" }), "tbody tr"),
      ).toEqual(["worker-2", "worker-1"]),
    );
    expect(rowIds(list, "li")).toEqual(["worker-2", "worker-1"]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(within(list).getAllByRole("button", { name: "handle" })[0]);
    await user.keyboard(" {ArrowDown}{Escape}");
    expect(rowIds(list, "li")).toEqual(["worker-2", "worker-1"]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.keyboard(" {ArrowDown} ");
    await waitFor(() => expect(rowIds(list, "li")).toEqual(["worker-1", "worker-2"]));
    expect(
      rowIds(screen.getByRole("table", { name: "title" }), "tbody tr"),
    ).toEqual(["worker-1", "worker-2"]);
    expect(getWorkersMock).toHaveBeenCalledOnce();
    expect(onWorkersChange).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(within(list).getByRole("button", { name: /Taylor Kim.*worker2@example\.test/ }));
    expect(await screen.findByRole("dialog")).toBeVisible();
  });

  it("searches workers by identifying fields and lets users recover from no matches", async () => {
    getWorkersMock.mockResolvedValue([
      {
        id: "worker-1",
        name: "Morgan Lee",
        email: "morgan@example.test",
        phone: "555-0101",
        type: "INTERNAL",
        vendorId: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      {
        id: "worker-2",
        name: "Taylor Kim",
        email: "taylor@example.test",
        phone: "555-0202",
        type: "EXTERNAL",
        vendorId: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ]);

    const user = userEvent.setup();
    render(<WorkerManagementPage onWorkersChange={vi.fn()} />);

    const search = await screen.findByRole("searchbox", { name: "searchLabel" });
    const table = await screen.findByRole("table", { name: "title" });

    await user.type(search, "taylor@example.test");
    expect(within(table).getByRole("row", { name: /Taylor Kim/ })).toBeInTheDocument();
    expect(within(table).queryByRole("row", { name: /Morgan Lee/ })).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "555-0101");
    expect(within(table).getByRole("row", { name: /Morgan Lee/ })).toBeInTheDocument();
    expect(within(table).queryByRole("row", { name: /Taylor Kim/ })).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "external");
    expect(within(table).getByRole("row", { name: /Taylor Kim/ })).toBeInTheDocument();
    expect(within(table).queryByRole("row", { name: /Morgan Lee/ })).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "no matching worker");
    expect(await screen.findByText("noFilteredResults")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "clearFilters" }));
    expect(await screen.findByRole("table", { name: "title" })).toBeInTheDocument();
  });

  it("combines worker-type filtering, sorting, page counts, and pagination", async () => {
    getWorkersMock.mockResolvedValue(
      Array.from({ length: 12 }, (_, index) => {
        const number = index + 1;
        return {
          id: `worker-${number}`,
          name: `Worker ${String(number).padStart(2, "0")}`,
          email: `worker${number}@example.test`,
          phone: `555-${String(number).padStart(4, "0")}`,
          type: number % 2 === 0 ? "EXTERNAL" : "INTERNAL",
          vendorId: null,
          createdAt: new Date(`2026-01-${String(number).padStart(2, "0")}T00:00:00.000Z`),
        };
      }),
    );

    const user = userEvent.setup();
    render(<WorkerManagementPage onWorkersChange={vi.fn()} />);
    const table = await screen.findByRole("table", { name: "title" });
    const pagination = screen.getByText("showingItems").closest("[data-slot=table-pagination]");

    expect(within(pagination as HTMLElement).getByText("showingItems")).toBeInTheDocument();
    expect(within(table).getAllByRole("row")).toHaveLength(11);

    await user.click(screen.getByRole("button", { name: "nextPage" }));
    expect(within(screen.getByRole("table", { name: "title" })).getAllByRole("row"))
      .toHaveLength(3);

    await chooseOption(user, "filterWorkerType", 1);
    expect(within(screen.getByRole("table", { name: "title" })).getAllByRole("row"))
      .toHaveLength(7);
    expect(within(pagination as HTMLElement).getByText("showingFiltered")).toBeInTheDocument();

    await chooseOption(user, "sortBy", 3);
    expect(screen.getByRole("combobox", { name: "sortBy" }))
      .toHaveTextContent("sortCreatedNewest");
    const mobileList = screen.getByRole("list", { name: "title" });
    expect(mobileList.querySelector("li")).toHaveTextContent("Worker 11");
    const sortedTable = screen.getByRole("table", { name: "title" });
    expect(within(sortedTable).getAllByRole("row")[1]).toHaveTextContent("Worker 11");
    expect(screen.queryByRole("button", { name: "handle" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "clearFilters" }));
    expect(
      within(screen.getByRole("table", { name: "title" })).getAllByRole("row"),
    ).toHaveLength(11);
    expect(within(pagination as HTMLElement).getByText("showingItems")).toBeInTheDocument();
  });
});
