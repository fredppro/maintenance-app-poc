import { render, screen, within } from "@testing-library/react";
import { pt } from "date-fns/locale";
import { describe, expect, it } from "vitest";
import { Calendar } from "./calendar";

describe("Calendar", () => {
  it("formats month dropdown options using the supplied date-fns locale", () => {
    render(
      <Calendar
        mode="single"
        captionLayout="dropdown"
        locale={pt}
        month={new Date(2026, 11, 1)}
        startMonth={new Date(2026, 0, 1)}
        endMonth={new Date(2026, 11, 31)}
      />,
    );

    const monthSelect = screen.getByRole("combobox", { name: /month/i });
    expect(within(monthSelect).getByRole("option", { name: /dez/i }))
      .toBeInTheDocument();
  });
});
