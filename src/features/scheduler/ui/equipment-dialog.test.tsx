import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/i18n/messages/en.json";
import { SchedulerStoreProvider } from "../store/scheduler-provider";
import type { Equipment } from "../types";
import { EquipmentDialog } from "./equipment-dialog";
import { toast } from "sonner";

const {
  addEquipmentMock,
  createSectionMock,
  getEquipmentRelocationsMock,
  getMaintenancePointsMock,
  relocateEquipmentMock,
  updateEquipmentMock,
  uploadEquipmentImageMock,
} = vi.hoisted(() => ({
  addEquipmentMock: vi.fn(),
  createSectionMock: vi.fn(),
  getEquipmentRelocationsMock: vi.fn(),
  getMaintenancePointsMock: vi.fn(),
  relocateEquipmentMock: vi.fn(),
  updateEquipmentMock: vi.fn(),
  uploadEquipmentImageMock: vi.fn(),
}));

vi.mock("../server/actions", () => ({
  addEquipment: addEquipmentMock,
  createSection: createSectionMock,
  getEquipmentRelocations: getEquipmentRelocationsMock,
  getMaintenancePoints: getMaintenancePointsMock,
  relocateEquipment: relocateEquipmentMock,
  updateEquipment: updateEquipmentMock,
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

vi.mock("./equipment-image-field", () => ({
  EquipmentImageField: ({
    onChange,
  }: {
    onChange: (value: {
      fileId: string | null;
      pending: Blob | null;
      fileName?: string | null;
      fileSize?: number | null;
    }) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onChange({
          fileId: null,
          pending: new Blob(["photo"], { type: "image/jpeg" }),
          fileName: "equipment-photo.jpg",
          fileSize: 5,
        })
      }
    >
      Select equipment photo
    </button>
  ),
  uploadEquipmentImage: uploadEquipmentImageMock,
}));

const equipment: Equipment = {
  id: "equipment-1",
  name: "Workshop Lathe",
  category: "Tools",
  imageFileId: null,
  sectionId: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

function renderDialog(equipmentOverride: Equipment | null = equipment) {
  const onOpenChange = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <SchedulerStoreProvider
        initialState={{
          equipment: equipmentOverride ? [equipmentOverride] : [],
          sites: [{ id: "site-1", name: "Workshop", current: true }],
          sections: [],
        }}
      >
        <EquipmentDialog
          open
          onOpenChange={onOpenChange}
          equipment={equipmentOverride}
          categories={["Tools"]}
        />
      </SchedulerStoreProvider>
    </NextIntlClientProvider>,
  );
  return { onOpenChange };
}

describe("EquipmentDialog maintenance-point editing", () => {
  beforeEach(() => {
    addEquipmentMock.mockReset().mockResolvedValue({ ...equipment, id: "created-equipment" });
    getEquipmentRelocationsMock.mockResolvedValue([]);
    getMaintenancePointsMock.mockResolvedValue([]);
    updateEquipmentMock.mockClear();
    uploadEquipmentImageMock.mockReset();
    uploadEquipmentImageMock.mockResolvedValue("file-new");
    updateEquipmentMock.mockResolvedValue(equipment);
    vi.mocked(toast.error).mockClear();
    vi.mocked(toast.success).mockClear();
  });

  it("inherits inset geometry and keeps actions outside the scrolling body", async () => {
    renderDialog();
    await screen.findByText("No maintenance points have been added.");
    const dialog = screen.getByRole("dialog", { name: "Edit Equipment" });
    const body = dialog.querySelector("[data-slot=sheet-body]");
    const save = screen.getByRole("button", { name: "Save Changes" });
    expect(dialog).toHaveAttribute("data-variant", "inset");
    expect(dialog).toHaveClass("sm:rounded-sheet", "overflow-hidden");
    expect(body).toHaveClass("min-h-0", "overflow-y-auto");
    expect(body).not.toContainElement(save);
    expect(save.closest("form")).toBe(body?.closest("form"));
  });

  it("stages multiple maintenance points and saves them with the equipment", async () => {
    const user = userEvent.setup();
    const { onOpenChange } = renderDialog();

    await screen.findByText("No maintenance points have been added.");
    await user.click(screen.getByRole("button", { name: "Add point" }));
    await user.type(screen.getByLabelText("Point name"), "Hydraulic line");
    await user.click(screen.getByRole("button", { name: "Add checklist item" }));
    await user.type(
      screen.getByRole("textbox", { name: "Checklist item 1" }),
      "Check for leaks",
    );
    await user.click(screen.getByRole("button", { name: "Done" }));

    await user.click(screen.getByRole("button", { name: "Add point" }));
    await user.type(screen.getByLabelText("Point name"), "Electrical cabinet");
    await user.type(screen.getByLabelText("Description"), "Check terminals");
    await user.click(screen.getByRole("button", { name: "Done" }));

    expect(screen.getByText("Hydraulic line")).toBeInTheDocument();
    expect(screen.getByText("Electrical cabinet")).toBeInTheDocument();
    expect(updateEquipmentMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(updateEquipmentMock).toHaveBeenCalledWith(
        equipment.id,
        expect.objectContaining({
          maintenancePoints: [
            {
              name: "Hydraulic line",
              description: null,
              checklistItems: ["Check for leaks"],
            },
            {
              name: "Electrical cabinet",
              description: "Check terminals",
              checklistItems: [],
            },
          ],
        }),
      );
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("requires a point name before staging its configuration", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("button", { name: "Add point" }));
    await user.type(screen.getByLabelText("Description"), "Inspect for leaks");
    await user.click(screen.getByRole("button", { name: "Done" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a name to finish editing this point.",
    );
    expect(updateEquipmentMock).not.toHaveBeenCalled();
  });

  it("keeps the existing point ID when editing its checklist definition", async () => {
    const user = userEvent.setup();
    getMaintenancePointsMock.mockResolvedValue([{
      id: "point-hydraulic",
      name: "Hydraulic line",
      description: "Inspect for leaks",
      checklistItems: [
        { id: "check-hose", title: "Inspect hose", sortOrder: 0 },
      ],
    }] as never);
    renderDialog();

    await screen.findByRole("button", {
      name: "Toggle checklist for Hydraulic line",
    });
    await user.click(
      screen.getByRole("button", {
        name: "Toggle checklist for Hydraulic line",
      }),
    );
    await screen.findByText("Inspect hose");
    await user.click(screen.getByRole("button", { name: "Edit Hydraulic line" }));
    await user.clear(screen.getByRole("textbox", { name: "Checklist item 1" }));
    await user.type(
      screen.getByRole("textbox", { name: "Checklist item 1" }),
      "Inspect and test hose",
    );
    await user.click(screen.getByRole("button", { name: "Done" }));
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(updateEquipmentMock).toHaveBeenCalledWith(
      equipment.id,
      expect.objectContaining({
        maintenancePoints: [{
          id: "point-hydraulic",
          name: "Hydraulic line",
          description: "Inspect for leaks",
          checklistItems: ["Inspect and test hose"],
        }],
      }),
    ));
  });

  it("stages point removal until the equipment save", async () => {
    const user = userEvent.setup();
    getMaintenancePointsMock.mockResolvedValue([{
      id: "point-hydraulic",
      name: "Hydraulic line",
      description: null,
      checklistItems: [],
    }] as never);
    renderDialog();

    await screen.findByText("Hydraulic line");
    await user.click(screen.getByRole("button", { name: "Remove Hydraulic line" }));
    expect(updateEquipmentMock).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(updateEquipmentMock).toHaveBeenCalledWith(
      equipment.id,
      expect.objectContaining({ maintenancePoints: [] }),
    ));
  });

  it("creates equipment with multiple optional checklist definitions in one action", async () => {
    const user = userEvent.setup();
    const { onOpenChange } = renderDialog(null);

    await user.type(screen.getByLabelText("Equipment Name"), "New lathe");
    await user.click(screen.getByRole("button", { name: "Add point" }));
    await user.type(screen.getByLabelText("Point name"), "Monthly inspection");
    await user.click(screen.getByRole("button", { name: "Add checklist item" }));
    await user.type(
      screen.getByRole("textbox", { name: "Checklist item 1" }),
      "Inspect belts",
    );
    await user.click(screen.getByRole("button", { name: "Done" }));

    await user.click(screen.getByRole("button", { name: "Add point" }));
    await user.type(screen.getByLabelText("Point name"), "Electrical cabinet");
    await user.click(screen.getByRole("button", { name: "Done" }));
    await user.click(screen.getByRole("button", { name: "Add Equipment" }));

    await waitFor(() => expect(addEquipmentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "New lathe",
        maintenancePoints: [
          expect.objectContaining({
            name: "Monthly inspection",
            checklistItems: ["Inspect belts"],
          }),
          expect.objectContaining({
            name: "Electrical cabinet",
            checklistItems: [],
          }),
        ],
      }),
    ));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("reuses a confirmed equipment photo upload after a save retry", async () => {
    const user = userEvent.setup();
    updateEquipmentMock
      .mockRejectedValueOnce(new Error("save failed"))
      .mockResolvedValueOnce({ ...equipment, imageFileId: "file-new" });
    const { onOpenChange } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Select equipment photo" }));
    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Failed to update equipment"),
    );

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(uploadEquipmentImageMock).toHaveBeenCalledTimes(1);
    expect(updateEquipmentMock).toHaveBeenLastCalledWith(
      equipment.id,
      expect.objectContaining({ imageFileId: "file-new" }),
    );
  });
});
