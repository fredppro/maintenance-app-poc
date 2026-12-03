import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import messages from "@/i18n/messages/en.json";
import { Filter } from "lucide-react";
import {
  TableControlGroup,
  TableControlSelect,
  TablePagination,
} from "./table-controls";

function renderPagination(props: ComponentProps<typeof TablePagination>) {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <TablePagination {...props} />
    </NextIntlClientProvider>,
  );
}

describe("TableControlSelect", () => {
  it("uses compact secondary styling and marks active selections", () => {
    render(
      <TableControlSelect
        label="Filter by stock status"
        value="needsReorder"
        onValueChange={vi.fn()}
        icon={Filter}
        active
        options={[
          { value: "all", label: "All stock" },
          { value: "needsReorder", label: "Needs reorder" },
        ]}
      />,
    );

    const trigger = screen.getByRole("combobox", {
      name: "Filter by stock status",
    });
    expect(trigger).toHaveAttribute("data-size", "sm");
    expect(trigger).toHaveAttribute("data-active", "true");
    expect(trigger).toHaveClass(
      "bg-muted/70",
      "text-foreground",
      "shadow-none",
      "w-full",
      "min-w-0",
      "@md/page:w-fit",
      "@md/page:min-w-36",
    );
    expect(trigger.querySelector('[data-icon="inline-start"]')).toBeInTheDocument();
    expect(trigger).toHaveAttribute("title", "Needs reorder");
    expect(trigger).toHaveClass(
      "*:data-[slot=select-value]:block",
      "*:data-[slot=select-value]:min-w-0",
      "*:data-[slot=select-value]:truncate",
    );
    expect(trigger).not.toHaveClass("*:data-[slot=select-value]:flex");
  });
});

describe("TableControlGroup", () => {
  it("uses equal-width compact columns until the available container can fit controls inline", () => {
    render(
      <TableControlGroup>
        <button type="button">Filter</button>
        <button type="button">Sort</button>
      </TableControlGroup>,
    );

    expect(screen.getByRole("button", { name: "Filter" }).parentElement).toHaveClass(
      "grid",
      "w-full",
      "grid-cols-1",
      "@xs/page:grid-cols-2",
      "@lg/page:flex",
      "@lg/page:w-auto",
    );
  });
});

describe("TablePagination", () => {
  it("distinguishes filtered results from the full dataset and supports paging", async () => {
    const user = userEvent.setup();
    const onPageIndexChange = vi.fn();
    const onPageSizeChange = vi.fn();

    renderPagination({
      totalCount: 37,
      filteredCount: 12,
      isFiltered: true,
      pageIndex: 1,
      pageSize: 10,
      pageCount: 2,
      onPageIndexChange,
      onPageSizeChange,
    });

    expect(screen.getByRole("status")).toHaveTextContent(
      "Showing 11–12 of 12 results (37 total)",
    );
    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Previous page" }));
    expect(onPageIndexChange).toHaveBeenCalledWith(0);
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();

    const pageSize = screen.getByRole("combobox", { name: "Rows per page" });
    pageSize.focus();
    await user.keyboard("{ArrowDown}");
    await screen.findByRole("listbox");
    await user.keyboard("25{Enter}");
    expect(onPageSizeChange).toHaveBeenCalledWith(25);
  });

  it("reports the visible range when the results are unfiltered", () => {
    renderPagination({
      totalCount: 12,
      filteredCount: 12,
      isFiltered: false,
      pageIndex: 0,
      pageSize: 10,
      pageCount: 2,
      onPageIndexChange: vi.fn(),
      onPageSizeChange: vi.fn(),
    });

    expect(screen.getByRole("status")).toHaveTextContent(
      "Showing 1–10 of 12 items",
    );
  });
});
