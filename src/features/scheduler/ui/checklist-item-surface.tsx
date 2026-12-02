"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

export function ChecklistItemSurface({
  asChild = false,
  completed = false,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  asChild?: boolean;
  completed?: boolean;
}) {
  const Component = asChild ? Slot : "div";

  return (
    <Component
      data-slot="checklist-item-surface"
      data-completed={completed || undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-md border border-border px-3 py-2 text-sm transition-colors",
        completed && "bg-muted/40",
        className,
      )}
      {...props}
    />
  );
}
