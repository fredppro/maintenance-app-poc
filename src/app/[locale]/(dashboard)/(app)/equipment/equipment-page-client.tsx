"use client";

import {
  ArrowUpDown,
  Box,
  CalendarDays,
  Filter,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  PageBody,
  PageHeader,
  PageSearch,
  PageToolbar,
} from "@/components/app-shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableDragHandle,
  TableHead,
  TableHeader,
  TableRow,
  TableSurface,
  TableEmptyRow,
  type ReorderingOptions,
} from "@/components/ui/table";
import {
  Reorderable,
  ReorderableHandle,
  ReorderableItem,
  mergeVisibleReorder,
} from "@/components/ui/reorderable";
import { TableRowActions } from "@/components/ui/table-row-actions";
import {
  TableControlSelect,
  TablePagination,
  useTablePagination,
} from "@/components/ui/table-controls";
import { summarizeEquipmentMaintenance } from "@/features/scheduler/utils/insights";
import { useSchedulerStore } from "@/features/scheduler/store/scheduler-provider";
import type { Equipment } from "@/features/scheduler/types";
import { EquipmentThumbnail } from "@/features/scheduler/ui/equipment-thumbnail";
import { EquipmentDialog } from "@/features/scheduler/ui/equipment-dialog";
import { Link } from "@/i18n/routing";

export function EquipmentPageClient() {
  const t = useTranslations("EquipmentPage");
  const tCommon = useTranslations("Common");
  const tDataTable = useTranslations("DataTable");
  const format = useFormatter();
  const locale = useLocale();
  const equipment = useSchedulerStore((s) => s.equipment);
  const entries = useSchedulerStore((s) => s.entries);
  const sections = useSchedulerStore((s) => s.sections);
  const timeZone = useSchedulerStore((s) => s.timeZone);
  const [query, setQuery] = useState("");
  const [equipmentOrder, setEquipmentOrder] = useState<string[]>([]);
  const [categoryFilter, setCategoryFilter] = useState("__all__");
  const [sortBy, setSortBy] = useState("manual");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Equipment | null>(null);

  const categories = useMemo(
    () => [
      ...new Set(equipment.map((e) => e.category).filter(Boolean) as string[]),
    ],
    [equipment],
  );

  const [now] = useState(() => Date.now());
  const rows = useMemo(
    () =>
      equipment.map((e) => ({
        equipment: e,
        section: sections.find((s) => s.id === e.sectionId)?.name,
        ...summarizeEquipmentMaintenance(e.id, entries, now),
      })),
    [equipment, entries, sections, now],
  );
  const q = query.trim().toLocaleLowerCase(locale);
  const filteredRows = useMemo(
    () =>
      rows.filter(({ equipment: item }) => {
        const matchesQuery =
          !q ||
          item.name.toLocaleLowerCase(locale).includes(q) ||
          item.category?.toLocaleLowerCase(locale).includes(q);
        const matchesCategory =
          categoryFilter === "__all__" ||
          (categoryFilter === "__none__"
            ? !item.category
            : item.category === categoryFilter);
        return matchesQuery && matchesCategory;
      }),
    [categoryFilter, locale, q, rows],
  );
  const collator = useMemo(
    () => new Intl.Collator(locale, { numeric: true, sensitivity: "base" }),
    [locale],
  );
  const sortedRows = useMemo(() => {
    if (sortBy === "manual") {
      const order = new Map(equipmentOrder.map((id, index) => [id, index]));
      return [...filteredRows].sort(
        (a, b) =>
          (order.get(a.equipment.id) ?? Number.MAX_SAFE_INTEGER)
          - (order.get(b.equipment.id) ?? Number.MAX_SAFE_INTEGER),
      );
    }

    return [...filteredRows].sort((a, b) => {
      if (sortBy === "nameDesc") {
        return collator.compare(b.equipment.name, a.equipment.name);
      }
      if (sortBy === "upcoming") {
        return b.upcomingCount - a.upcomingCount
          || collator.compare(a.equipment.name, b.equipment.name);
      }
      if (sortBy === "next") {
        const nextTimestamp = (value?: Date | string) =>
          value ? new Date(value).getTime() : Number.POSITIVE_INFINITY;
        return nextTimestamp(a.next) - nextTimestamp(b.next)
          || collator.compare(a.equipment.name, b.equipment.name);
      }
      return collator.compare(a.equipment.name, b.equipment.name);
    });
  }, [collator, equipmentOrder, filteredRows, sortBy]);
  const pagination = useTablePagination(sortedRows);
  const visibleRows = pagination.pageRows;
  const categoryOptions = useMemo(() => [
    { value: "__all__", label: t("allCategories") },
    ...categories.map((category) => ({ value: category, label: category })),
    ...(equipment.some((item) => !item.category)
      ? [{ value: "__none__", label: t("noCategory") }]
      : []),
  ], [categories, equipment, t]);
  const reorderEnabled = sortBy === "manual";
  const reordering = useMemo<ReorderingOptions>(() => ({
    enabled: reorderEnabled,
    items: visibleRows.map((row) => row.equipment.id),
    getItemLabel: (id) =>
      equipment.find((item) => item.id === id)?.name ?? id,
    onReorder: (visibleOrder) => {
      setEquipmentOrder((current) =>
        mergeVisibleReorder(
          equipment.map((item) => item.id),
          current,
          visibleOrder,
        ),
      );
    },
  }), [equipment, reorderEnabled, visibleRows]);
  const tReordering = useTranslations("Reordering");

  const fmt = (d?: Date | string) =>
    d
      ? format.dateTime(new Date(d), { dateStyle: "medium", timeZone })
      : t("none");

  const openEquipmentEditor = (item: Equipment | null) => {
    setEditing(item);
    setDialogOpen(true);
  };

  const renderEquipmentActions = (item: Equipment) => (
    <TableRowActions label={`${t("columns.actions")}: ${item.name}`}>
      <DropdownMenuGroup>
        <DropdownMenuItem onSelect={() => openEquipmentEditor(item)}>
          <Pencil aria-hidden="true" />
          {tCommon("edit")}
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/">
            <CalendarDays aria-hidden="true" />
            {t("viewInSchedule")}
          </Link>
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </TableRowActions>
  );

  return (
    <PageBody>
      <PageHeader
        title={t("title")}
        description={t("description")}
      />

      <PageToolbar
        className={equipment.length > 0 ? "justify-between @md/page:flex-wrap" : "justify-end"}
      >
        {equipment.length > 0 && (
          <PageSearch
            value={query}
            onValueChange={(value) => {
              setQuery(value);
              pagination.resetPage();
            }}
            label={t("search")}
            placeholder={t("search")}
          />
        )}
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 @md/page:w-auto">
          {equipment.length > 0 && (
            <>
              {categoryOptions.length > 1 && (
                <TableControlSelect
                  label={t("filterCategory")}
                  value={categoryFilter}
                  icon={Filter}
                  active={categoryFilter !== "__all__"}
                  onValueChange={(value) => {
                    setCategoryFilter(value);
                    pagination.resetPage();
                  }}
                  options={categoryOptions}
                />
              )}
              <TableControlSelect
                label={tDataTable("sortBy")}
                value={sortBy}
                icon={ArrowUpDown}
                active={sortBy !== "manual"}
                onValueChange={(value) => {
                  setSortBy(value);
                  pagination.resetPage();
                }}
                options={[
                  { value: "manual", label: t("sortManual") },
                  { value: "nameAsc", label: t("sortNameAsc") },
                  { value: "nameDesc", label: t("sortNameDesc") },
                  { value: "upcoming", label: t("sortUpcoming") },
                  { value: "next", label: t("sortNext") },
                ]}
              />
              {(q || categoryFilter !== "__all__") && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    setQuery("");
                    setCategoryFilter("__all__");
                    pagination.resetPage();
                  }}
                >
                  <X data-icon="inline-start" aria-hidden="true" />
                  {tDataTable("clearFilters")}
                </Button>
              )}
            </>
          )}
          <Button
            className="w-full shrink-0 @md/page:w-auto"
            onClick={() => openEquipmentEditor(null)}
          >
            <Plus data-icon="inline-start" />
            {t("add")}
          </Button>
        </div>
      </PageToolbar>

      {equipment.length === 0 ? (
        <Empty variant="surface">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Box />
            </EmptyMedia>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <TableSurface>
            <Reorderable {...reordering}>
              <ul aria-label={t("title")} className="flex flex-col divide-y divide-border-subtle @5xl/page:hidden">
                {filteredRows.length === 0 ? (
                  <li className="p-4 text-sm text-muted-foreground">{t("noResults")}</li>
                ) : visibleRows.map((row) => (
                  <ReorderableItem id={row.equipment.id} key={row.equipment.id}>
                    <li className="flex min-w-0 items-center gap-2 px-3 py-3">
                      {reorderEnabled && (
                        <ReorderableHandle title={tReordering("temporaryOrder")} />
                      )}
                      <Button
                        variant="ghost"
                        size="row"
                        className="min-w-0 flex-1 items-start"
                        aria-label={`${tCommon("edit")} ${row.equipment.name}`}
                        onClick={() => openEquipmentEditor(row.equipment)}
                      >
                        <EquipmentThumbnail imageFileId={row.equipment.imageFileId} size="md" />
                        <span className="grid min-w-0 flex-1 gap-1">
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-medium">{row.equipment.name}</span>
                            <Badge
                              aria-label={`${row.upcomingCount} ${t("columns.upcoming")}`}
                              variant={row.upcomingCount > 0 ? "secondary" : "outline"}
                            >
                              {row.upcomingCount}
                            </Badge>
                          </span>
                          <span className="truncate text-xs text-muted-foreground">
                            {[row.equipment.category ?? t("none"), row.section ?? t("unassigned")]
                              .join(" · ")}
                          </span>
                          <span className="flex min-w-0 flex-wrap gap-x-3 text-xs text-muted-foreground">
                            <span>{t("columns.next")}: {fmt(row.next)}</span>
                            {row.last && <span>{t("columns.last")}: {fmt(row.last)}</span>}
                          </span>
                        </span>
                      </Button>
                      {renderEquipmentActions(row.equipment)}
                    </li>
                  </ReorderableItem>
                ))}
              </ul>
            </Reorderable>
            <div className="hidden @5xl/page:block">
            <Table reordering={reordering}>
              <TableCaption className="sr-only">
                {t("title")}
              </TableCaption>
              <TableHeader>
                <TableRow>
                  {reorderEnabled && (
                    <TableHead className="w-px"><span className="sr-only">{tReordering("column")}</span></TableHead>
                  )}
                  <TableHead>{t("columns.name")}</TableHead>
                  <TableHead numeric>{t("columns.upcoming")}</TableHead>
                  <TableHead>
                    {t("columns.next")}
                  </TableHead>
                  <TableHead>
                    {t("columns.last")}
                  </TableHead>
                  <TableHead className="w-32">
                    <span className="sr-only">{t("columns.actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRows.length === 0 && (
                  <TableEmptyRow colSpan={reorderEnabled ? 6 : 5}>{t("noResults")}</TableEmptyRow>
                )}
                {visibleRows.map((row) => (
                  <TableRow
                    key={row.equipment.id}
                    reorderId={reorderEnabled ? row.equipment.id : undefined}
                    interactive
                    onActivate={() => openEquipmentEditor(row.equipment)}
                  >
                    {reorderEnabled && (
                      <TableCell className="w-px">
                        <TableDragHandle title={tReordering("temporaryOrder")} />
                      </TableCell>
                    )}
                    <TableCell
                      interactive
                      onClick={() => openEquipmentEditor(row.equipment)}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <EquipmentThumbnail imageFileId={row.equipment.imageFileId} size="md" />
                        <div className="grid min-w-0 gap-0.5">
                          <span className="truncate font-medium">
                            {row.equipment.name}
                          </span>
                          <span className="truncate text-xs text-muted-foreground">
                            {[row.equipment.category ?? t("none"), row.section ?? t("unassigned")]
                              .join(" · ")}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell
                      numeric
                      interactive
                      onClick={() => openEquipmentEditor(row.equipment)}
                    >
                      <Badge
                        variant={row.upcomingCount > 0 ? "secondary" : "outline"}
                      >
                        {row.upcomingCount}
                      </Badge>
                    </TableCell>
                    <TableCell
                      interactive
                      onClick={() => openEquipmentEditor(row.equipment)}
                    >
                      {fmt(row.next)}
                    </TableCell>
                    <TableCell
                      interactive
                      onClick={() => openEquipmentEditor(row.equipment)}
                    >
                      {fmt(row.last)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        {renderEquipmentActions(row.equipment)}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          </TableSurface>
          <TablePagination
            totalCount={equipment.length}
            filteredCount={filteredRows.length}
            isFiltered={Boolean(q || categoryFilter !== "__all__")}
            pageIndex={pagination.pageIndex}
            pageSize={pagination.pageSize}
            pageCount={pagination.pageCount}
            onPageIndexChange={pagination.onPageIndexChange}
            onPageSizeChange={pagination.onPageSizeChange}
          />
        </>
      )}
      <EquipmentDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        equipment={editing}
        categories={categories}
      />
    </PageBody>
  );
}
