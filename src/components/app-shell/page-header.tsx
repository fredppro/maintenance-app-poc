import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";

export function PageHeader({
  title,
  description,
  actions,
  layout = "default",
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  layout?: "default" | "compact";
}) {
  return (
    <div
      data-slot="page-header"
      className={cn(
        "flex min-w-0 shrink-0 gap-3",
        layout === "compact"
          ? "flex-col @md/page:flex-row @md/page:flex-wrap @md/page:items-center @md/page:justify-between"
          : "flex-col @xl/page:flex-row @xl/page:items-start @xl/page:justify-between @xl/page:gap-x-4",
      )}
    >
      <div className="min-w-0 max-w-prose flex-1">
        <h1 className="text-xl font-semibold tracking-tight text-foreground text-balance sm:text-2xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-prose text-pretty text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 @xl/page:shrink-0">{actions}</div>
      )}
    </div>
  );
}

export function PageToolbar({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-slot="page-toolbar"
      className={cn(
        "flex min-w-0 flex-col gap-3 @lg/page:flex-row @lg/page:flex-wrap @lg/page:items-center",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageSearch({
  value,
  onValueChange,
  label,
  placeholder,
  className,
}: {
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  placeholder: string;
  className?: string;
}) {
  return (
    <div
      data-slot="page-search"
      className={cn(
        "w-full min-w-0 @lg/page:min-w-52 @lg/page:flex-1",
        className,
      )}
    >
      <InputGroup className="w-full min-w-0">
        <InputGroupInput
          type="search"
          name="search"
          autoComplete="off"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          placeholder={placeholder}
          aria-label={label}
        />
        <InputGroupAddon>
          <Search aria-hidden="true" />
        </InputGroupAddon>
      </InputGroup>
    </div>
  );
}

export function PageBody({
  children,
  layout = "default",
}: {
  children: ReactNode;
  layout?: "default" | "workspace";
}) {
  return (
    <div
      data-slot="page-body"
      className={cn(
        "@container/page flex w-full min-w-0 flex-col gap-section p-page sm:p-page-desktop",
        layout === "workspace" && "h-full min-h-0 overflow-y-auto",
      )}
    >
      {children}
    </div>
  );
}

export function PageRegion({
  children,
  width = "full",
}: {
  children: ReactNode;
  width?: "full" | "form";
}) {
  return (
    <div
      data-slot="page-region"
      data-width={width}
      className={cn(
        "@container/page flex w-full min-w-0 flex-col gap-section",
        width === "form" && "max-w-(--content-width-form)",
      )}
    >
      {children}
    </div>
  );
}

export function PageGrid({ children }: { children: ReactNode }) {
  return (
    <div
      data-slot="page-grid"
      className="grid min-w-0 grid-cols-1 gap-section @2xl/page:grid-cols-2 @6xl/page:grid-cols-3"
    >
      {children}
    </div>
  );
}
