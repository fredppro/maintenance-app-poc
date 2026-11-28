import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/i18n/messages/en.json";
import {
  MaintenancePointConfigurator,
  type MaintenancePointDraft,
} from "./maintenance-point-configurator";

function PointConfiguratorHarness({
  initialPoints = [],
  onEditingChange = vi.fn(),
}: {
  initialPoints?: MaintenancePointDraft[];
  onEditingChange?: (editing: boolean) => void;
}) {
  const [points, setPoints] = useState(initialPoints);

  return (
    <NextIntlClientProvider locale="en" messages={messages}>
      <output aria-label="Point order">
        {JSON.stringify(points.map((point) => point.name))}
      </output>
      <MaintenancePointConfigurator
        value={points}
        onChange={setPoints}
        onEditingChange={onEditingChange}
      />
    </NextIntlClientProvider>
  );
}

describe("MaintenancePointConfigurator", () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const item = this.closest<HTMLElement>("[data-reorder-id]");
      if (!item?.parentElement) return new DOMRect(0, 0, 600, 400);
      const index = Array.from(item.parentElement.children).indexOf(item);
      return this.tagName === "BUTTON"
        ? new DOMRect(8, index * 60 + 10, 36, 36)
        : new DOMRect(0, index * 60, 600, 60);
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it("stages multiple points and optional, non-completable checklist definitions", async () => {
    const user = userEvent.setup();
    const onEditingChange = vi.fn();
    render(<PointConfiguratorHarness onEditingChange={onEditingChange} />);

    await user.click(screen.getByRole("button", { name: "Add point" }));
    await user.type(screen.getByLabelText("Point name"), "Hydraulic line");
    await user.click(screen.getByRole("button", { name: "Add checklist item" }));
    await user.type(
      screen.getByRole("textbox", { name: "Checklist item 1" }),
      "Inspect hose",
    );
    await user.click(screen.getByRole("button", { name: "Done" }));

    await user.click(screen.getByRole("button", { name: "Add point" }));
    await user.type(screen.getByLabelText("Point name"), "Electrical cabinet");
    await user.click(screen.getByRole("button", { name: "Done" }));

    expect(screen.getByLabelText("Point order")).toHaveTextContent(
      '["Hydraulic line","Electrical cabinet"]',
    );
    expect(screen.queryByText("Inspect hose")).not.toBeInTheDocument();
    expect(screen.queryByText("No checklist steps")).not.toBeInTheDocument();
    expect(screen.getByText("1 item")).toBeInTheDocument();
    const checklistToggle = screen.getByRole("button", {
      name: "Toggle checklist for Hydraulic line",
    });
    expect(checklistToggle).toHaveAttribute("aria-expanded", "false");
    await user.click(checklistToggle);
    expect(checklistToggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Inspect hose")).toBeInTheDocument();
    const checklist = screen.getByRole("list", { name: "Checklist items" });
    expect(within(checklist).getAllByRole("listitem")).toHaveLength(1);
    const pointCard = checklistToggle.closest<HTMLElement>("[data-slot=collapsible]");
    expect(pointCard).not.toBeNull();
    if (!pointCard) throw new Error("Point card disclosure must be inside its card.");
    expect(within(pointCard).getAllByRole("button").map((button) =>
      button.getAttribute("aria-label"),
    )).toEqual([
      "Toggle checklist for Hydraulic line",
      "Reorder Hydraulic line",
      "Edit Hydraulic line",
      "Remove Hydraulic line",
    ]);
    expect(screen.queryByRole("button", { name: "Toggle checklist for Electrical cabinet" }))
      .not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save point" })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(onEditingChange).toHaveBeenNthCalledWith(1, true);
    expect(onEditingChange).toHaveBeenLastCalledWith(false);
  });

  it("edits and removes points without losing the saved checklist draft", async () => {
    const user = userEvent.setup();
    const initialPoints: MaintenancePointDraft[] = [
      {
        clientKey: "point-a",
        id: "point-a",
        name: "Hydraulic line",
        description: "",
        checklistItems: [{ id: "check-a", title: "Inspect hose" }],
      },
      {
        clientKey: "point-b",
        id: "point-b",
        name: "Electrical cabinet",
        description: "Check terminals",
        checklistItems: [],
      },
    ];
    render(<PointConfiguratorHarness initialPoints={initialPoints} />);

    const userMenu = screen.getByRole("button", { name: "Edit Hydraulic line" });
    await user.click(userMenu);
    expect(screen.getByText("Electrical cabinet")).toBeInTheDocument();
    expect(screen.getByText("Check terminals")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reorder Hydraulic line" }))
      .not.toBeInTheDocument();
    await user.clear(screen.getByLabelText("Point name"));
    await user.type(screen.getByLabelText("Point name"), "Hydraulic pump");
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByLabelText("Point order")).toHaveTextContent(
      '["Hydraulic pump","Electrical cabinet"]',
    );
    expect(screen.queryByText("Inspect hose")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Toggle checklist for Hydraulic pump" }),
    );
    expect(screen.getByText("Inspect hose")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit Hydraulic pump" }));
    await user.clear(screen.getByLabelText("Point name"));
    await user.type(screen.getByLabelText("Point name"), "Uncommitted name");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByLabelText("Point order")).toHaveTextContent(
      '["Hydraulic pump","Electrical cabinet"]',
    );
    expect(screen.queryByText("Uncommitted name")).not.toBeInTheDocument();
    expect(screen.getByText("Hydraulic pump")).toBeInTheDocument();
    expect(screen.getByText("Electrical cabinet")).toBeInTheDocument();
    expect(screen.getByText("Check terminals")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reorder Hydraulic pump" }))
      .toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove Electrical cabinet" }));
    expect(screen.getByLabelText("Point order")).toHaveTextContent(
      '["Hydraulic pump"]',
    );
  });

  it("rejects duplicate point names without committing the draft", async () => {
    const user = userEvent.setup();
    render(
      <PointConfiguratorHarness
        initialPoints={[{
          clientKey: "point-a",
          id: "point-a",
          name: "Hydraulic line",
          description: "",
          checklistItems: [],
        }]}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Add point" }));
    await user.type(screen.getByLabelText("Point name"), "hydraulic LINE");
    await user.click(screen.getByRole("button", { name: "Done" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "A point with this name already exists.",
    );
    expect(screen.getByLabelText("Point order")).toHaveTextContent(
      '["Hydraulic line"]',
    );
  });

  it("keeps long read-only checklists compact and independently expandable", async () => {
    const user = userEvent.setup();
    render(
      <PointConfiguratorHarness
        initialPoints={[
          {
            clientKey: "point-long",
            id: "point-long",
            name: "Hydraulic line",
            description: "Inspect the line and fittings.",
            checklistItems: Array.from({ length: 40 }, (_, index) => ({
              id: `check-${index}`,
              title: `Inspection step ${index + 1}`,
            })),
          },
          {
            clientKey: "point-short",
            id: "point-short",
            name: "Electrical cabinet",
            description: "",
            checklistItems: [{ id: "check-short", title: "Check terminals" }],
          },
          {
            clientKey: "point-empty",
            id: "point-empty",
            name: "Work area",
            description: "",
            checklistItems: [],
          },
        ]}
      />,
    );

    const longChecklistToggle = screen.getByRole("button", {
      name: "Toggle checklist for Hydraulic line",
    });
    const shortChecklistToggle = screen.getByRole("button", {
      name: "Toggle checklist for Electrical cabinet",
    });
    expect(screen.getByText("40 items")).toBeInTheDocument();
    expect(screen.queryByText("Inspection step 1")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Toggle checklist for Work area" }))
      .not.toBeInTheDocument();

    longChecklistToggle.focus();
    await user.keyboard("{Enter}");
    expect(longChecklistToggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Inspection step 40")).toBeInTheDocument();
    const controlledContentId = longChecklistToggle.getAttribute("aria-controls");
    expect(controlledContentId).toBeTruthy();
    expect(document.getElementById(controlledContentId ?? "")).toBeInTheDocument();

    shortChecklistToggle.focus();
    await user.keyboard(" ");
    expect(shortChecklistToggle).toHaveAttribute("aria-expanded", "true");
    expect(longChecklistToggle).toHaveAttribute("aria-expanded", "true");

    const checklists = screen.getAllByRole("list", { name: "Checklist items" });
    expect(checklists).toHaveLength(2);
    for (const checklist of checklists) {
      expect(within(checklist).queryByRole("checkbox")).not.toBeInTheDocument();
      expect(within(checklist).queryByRole("textbox")).not.toBeInTheDocument();
    }
  });

  it("supports keyboard reordering and keeps the configured order", async () => {
    const user = userEvent.setup();
    const initialPoints: MaintenancePointDraft[] = [
      {
        clientKey: "point-a",
        id: "point-a",
        name: "Hydraulic line",
        description: "",
        checklistItems: [],
      },
      {
        clientKey: "point-b",
        id: "point-b",
        name: "Electrical cabinet",
        description: "",
        checklistItems: [],
      },
    ];
    render(<PointConfiguratorHarness initialPoints={initialPoints} />);

    const handle = screen.getByRole("button", { name: "Reorder Hydraulic line" });
    await user.click(handle);
    await user.keyboard(" {ArrowDown}");
    await waitFor(() =>
      expect(screen.getByRole("status", { name: "" })).toHaveTextContent("Hydraulic line moved"),
    );
    await user.keyboard(" ");

    await waitFor(() =>
      expect(screen.getByLabelText("Point order")).toHaveTextContent(
        '["Electrical cabinet","Hydraulic line"]',
      ),
    );
  });
});
