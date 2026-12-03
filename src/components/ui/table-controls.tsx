"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type TableControlOption = {
  value: string;
  label: string;
};

export function TableControlGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-slot="table-control-group"
      className={cn(
        "grid w-full min-w-0 grid-cols-1 gap-2 @xs/page:grid-cols-2 @lg/page:flex @lg/page:w-auto @lg/page:flex-wrap @lg/page:items-center",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function TableControlSelect({
  label,
  value,
  onValueChange,
  options,
  icon: Icon,
  active = false,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: TableControlOption[];
  icon: LucideIcon;
  active?: boolean;
}) {
  const selectedLabel = options.find((option) => option.value === value)?.label;

  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        aria-label={label}
        title={selectedLabel}
        data-active={active ? "true" : undefined}
        size="sm"
        className={cn(
          "w-full min-w-0 shadow-none transition-colors hover:bg-muted/70 hover:text-foreground @md/page:w-fit @md/page:min-w-36",
          active
            ? "border-border bg-muted/70 text-foreground"
            : "border-border/70 bg-muted/30 text-muted-foreground",
        )}
      >
        <Icon data-icon="inline-start" aria-hidden="true" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export function useTablePagination<T>(rows: T[]) {
  const [state, setState] = useState({
    pageSize: 10,
    pageIndex: 0,
  });
  const pageSize = state.pageSize;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const pageIndex = Math.min(state.pageIndex, pageCount - 1);

  const pageRows = useMemo(
    () => rows.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize),
    [pageIndex, pageSize, rows],
  );

  const onPageIndexChange = (nextPageIndex: number) => {
    setState({
      pageSize,
      pageIndex: Math.max(0, Math.min(nextPageIndex, pageCount - 1)),
    });
  };
  const onPageSizeChange = (nextPageSize: number) => {
    setState({
      pageSize: nextPageSize,
      pageIndex: 0,
    });
  };
  const resetPage = () =>
    setState((current) =>
      current.pageIndex === 0 ? current : { ...current, pageIndex: 0 },
    );

  return {
    pageRows,
    pageIndex,
    pageSize,
    pageCount,
    resetPage,
    onPageIndexChange,
    onPageSizeChange,
  };
}

export function TablePagination({
  totalCount,
  filteredCount,
  isFiltered,
  pageIndex,
  pageSize,
  pageCount,
  onPageIndexChange,
  onPageSizeChange,
}: {
  totalCount: number;
  filteredCount: number;
  isFiltered: boolean;
  pageIndex: number;
  pageSize: number;
  pageCount: number;
  onPageIndexChange: (pageIndex: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  const t = useTranslations("DataTable");
  const start = filteredCount === 0 ? 0 : pageIndex * pageSize + 1;
  const end = Math.min((pageIndex + 1) * pageSize, filteredCount);
  const summary = isFiltered
    ? filteredCount === 0
      ? t("filteredCount", { count: filteredCount, total: totalCount })
      : t("showingFiltered", {
          start,
          end,
          count: filteredCount,
          total: totalCount,
        })
    : filteredCount === 0
      ? t("itemsCount", { count: totalCount })
      : t("showingItems", { start, end, count: totalCount });

  return (
    <div
      data-slot="table-pagination"
      className="flex min-w-0 flex-col gap-3 @md/page:flex-row @md/page:items-center @md/page:justify-between"
    >
      <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
        {summary}
      </p>
      {totalCount > 10 && (
        <div className="flex min-w-0 flex-col gap-3 @md/page:flex-row @md/page:items-center @md/page:justify-end">
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-sm text-muted-foreground">
              {t("rowsPerPage")}
            </span>
            <Select
              value={String(pageSize)}
              onValueChange={(value) => onPageSizeChange(Number(value))}
            >
              <SelectTrigger
                aria-label={t("rowsPerPage")}
                size="sm"
                className="w-20"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {[10, 25, 50].map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          {pageCount > 1 && (
            <Pagination
              aria-label={t("pagination")}
              className="mx-0 w-auto justify-center"
            >
              <PaginationContent>
                <PaginationItem>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={t("previousPage")}
                    disabled={pageIndex === 0}
                    onClick={() => onPageIndexChange(pageIndex - 1)}
                  >
                    <ChevronLeft aria-hidden="true" />
                  </Button>
                </PaginationItem>
                <PaginationItem>
                  <span className="px-2 text-sm text-muted-foreground">
                    {t("pageOf", { page: pageIndex + 1, pages: pageCount })}
                  </span>
                </PaginationItem>
                <PaginationItem>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={t("nextPage")}
                    disabled={pageIndex >= pageCount - 1}
                    onClick={() => onPageIndexChange(pageIndex + 1)}
                  >
                    <ChevronRight aria-hidden="true" />
                  </Button>
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </div>
      )}
    </div>
  );
}
