import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import messages from "@/i18n/messages/en.json";
import { ChecklistTemplateEditor } from "./checklist-template-editor";

function ChecklistHarness({
  canAdd = true,
  initialItems = [],
}: {
  canAdd?: boolean;
  initialItems?: string[];
}) {
  const [items, setItems] = useState(() =>
    initialItems.map((title, index) => ({ id: `item-${index}`, title })),
  );
  return (
    <NextIntlClientProvider locale="en" messages={messages}>
      <output aria-label="Checklist values">
        {JSON.stringify(items.map((item) => item.title))}
      </output>
      <ChecklistTemplateEditor
        value={items}
        onChange={setItems}
        canAdd={canAdd}
      />
    </NextIntlClientProvider>
  );
}

describe("ChecklistTemplateEditor", () => {
  it("adds items inline with Enter and removes an individual item", async () => {
    const user = userEvent.setup();
    render(<ChecklistHarness />);

    await user.click(screen.getByRole("button", { name: "Add checklist item" }));
    const firstItem = screen.getByRole("textbox", { name: "Checklist item 1" });
    expect(firstItem).toHaveClass(
      "px-3",
      "data-[size=sm]:h-control-sm",
      "py-2",
      "focus-visible:ring-[3px]",
      "pointer-coarse:h-control-lg",
      "bg-muted/40",
      "hover:bg-muted/60",
      "focus-visible:bg-background",
      "active:bg-background",
    );
    await user.click(firstItem);
    expect(firstItem).toHaveFocus();
    await user.type(firstItem, "Inspect belt");
    await user.keyboard("{Enter}");
    await user.type(
      screen.getByRole("textbox", { name: "Checklist item 2" }),
      "Check lubrication",
    );

    expect(screen.getByLabelText("Checklist values")).toHaveTextContent(
      '["Inspect belt","Check lubrication"]',
    );

    await user.click(
      screen.getByRole("button", { name: "Remove checklist item 1" }),
    );
    await waitFor(() =>
      expect(screen.getAllByRole("textbox", { name: "Checklist item 1" })).toHaveLength(1),
    );

    expect(screen.getByLabelText("Checklist values")).toHaveTextContent(
      '["Check lubrication"]',
    );
    expect(
      screen.getByRole("textbox", { name: "Checklist item 1" }),
    ).toHaveValue("Check lubrication");
  });

  it("prevents adding checklist items until the maintenance point is named", async () => {
    const user = userEvent.setup();
    render(
      <ChecklistHarness canAdd={false} initialItems={["Inspect belt"]} />,
    );

    expect(
      screen.getByRole("button", { name: "Add checklist item" }),
    ).toBeDisabled();
    await user.type(
      screen.getByRole("textbox", { name: "Checklist item 1" }),
      " again",
    );
    await user.keyboard("{Enter}");

    expect(screen.getByLabelText("Checklist values")).toHaveTextContent(
      '["Inspect belt again"]',
    );
    expect(
      screen.queryByRole("textbox", { name: "Checklist item 2" }),
    ).not.toBeInTheDocument();
  });

  it("uses draggable non-completion rows for checklist definitions", async () => {
    render(
      <ChecklistHarness
        initialItems={["Inspect belt", "Check lubrication"]}
      />,
    );

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Reorder checklist item 1" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Reorder checklist item 2" }),
    ).toBeInTheDocument();
  });
});
