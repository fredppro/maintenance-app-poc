import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import messages from "@/i18n/messages/pt-pt.json";
import { DailyHoursEditor } from "./entry-form-parts";

describe("DailyHoursEditor", () => {
  it("formats work-hour totals with the active locale", () => {
    render(
      <NextIntlClientProvider locale="pt-pt" messages={messages}>
        <DailyHoursEditor
          value={[
            {
              workerId: "worker-1",
              workDate: "2026-03-01",
              startTime: "08:00",
              hours: 1.5,
            },
          ]}
          workers={[{ id: "worker-1", name: "Alex" }]}
          assignedWorkerIds={["worker-1"]}
          startTime={new Date("2026-03-01T08:00:00.000Z")}
          locale="pt-pt"
          timeZone="UTC"
          onChange={vi.fn()}
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("Total: 1,5 h")).toBeInTheDocument();
  });
});
