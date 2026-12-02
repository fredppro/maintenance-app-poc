"use client";

import {
  Alert,
  AlertDescription,
} from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  PageBody,
  PageHeader,
  PageSearch,
  PageToolbar,
} from "@/components/app-shell/page-header";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
  type ReorderingOptions,
} from "@/components/ui/table";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { TableRowActions } from "@/components/ui/table-row-actions";
import { mergeVisibleReorder, Reorderable, ReorderableHandle, ReorderableItem } from "@/components/ui/reorderable";
import { ResponsiveTableSkeleton } from "@/components/ui/responsive-table-skeleton";
import {
  TableControlGroup,
  TableControlSelect,
  TablePagination,
  useTablePagination,
} from "@/components/ui/table-controls";
import { deleteWorker, getWorkers } from "../server/actions";
import type { Worker as WorkerEntity } from "../types";
import {
  ArrowUpDown,
  Filter,
  Pencil,
  Plus,
  Trash2,
  UsersRound,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import CreateUpdateWorker from "./CreateUpdateUser";
import { toast } from "sonner";

type WorkerRow = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  type: string;
  createdAt: string;
};

type WorkerManagementPageProps = {
  onBack?: () => void;
  onWorkersChange: (workers: WorkerEntity[]) => void;
  locale?: string;
  timeZone?: string;
};

function WorkerActions({
  label,
  editLabel,
  removeLabel,
  onEdit,
  onDelete,
}: {
  label: string;
  editLabel: string;
  removeLabel: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <TableRowActions label={label}>
      <DropdownMenuGroup>
        <DropdownMenuItem
          onSelect={onEdit}
        >
          <Pencil aria-hidden="true" />
          {editLabel}
        </DropdownMenuItem>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuItem
          variant="destructive"
          onSelect={onDelete}
        >
          <Trash2 aria-hidden="true" />
          {removeLabel}
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </TableRowActions>
  );
}

export default function WorkerManagementPage({
  onBack,
  onWorkersChange,
  locale = "en",
  timeZone,
}: WorkerManagementPageProps) {
  const t = useTranslations("Workers");
  const tCommon = useTranslations("Common");
  const tDataTable = useTranslations("DataTable");
  const createdAtFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
        ...(timeZone ? { timeZone } : {}),
      }),
    [locale, timeZone],
  );

  const [workers, setWorkers] = useState<WorkerRow[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [workerTypeFilter, setWorkerTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("manual");
  const [loading, setLoading] = useState(true);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [selectedWorker, setSelectedWorker] = useState<WorkerRow | undefined>(
    undefined,
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingDeleteWorker, setPendingDeleteWorker] = useState<
    WorkerRow | undefined
  >(undefined);
  const fetchWorkers = useCallback(async () => {
    setLoading(true);
    setFetchFailed(false);
    try {
      const data = await getWorkers();
      const normalized = (data || []).map((worker) => ({
        ...worker,
        createdAt:
          worker.createdAt instanceof Date
            ? worker.createdAt.toISOString()
            : worker.createdAt,
      }));
      setWorkers(normalized);
      onWorkersChange(data);
    } catch (err) {
      console.error(err);
      setFetchFailed(true);
    } finally {
      setLoading(false);
    }
  }, [onWorkersChange]);

  useEffect(() => {
    fetchWorkers();
  }, [fetchWorkers]);

  const handleOpenDrawer = (worker?: WorkerRow) => {
    setSelectedWorker(worker);
    setDrawerOpen(true);
  };

  const handleRequestDelete = (worker: WorkerRow) => {
    setPendingDeleteWorker(worker);
    setConfirmOpen(true);
  };

  const handleDelete = async () => {
    if (!pendingDeleteWorker) return;
    try {
      await deleteWorker(pendingDeleteWorker.id);
      setConfirmOpen(false);
      setPendingDeleteWorker(undefined);
      await fetchWorkers();
    } catch (err) {
      console.error(err);
      toast.error(t("failedDelete"));
    }
  };

  const handleSaved = async () => {
    setDrawerOpen(false);
    setSelectedWorker(undefined);
    await fetchWorkers();
  };

  const normalizedQuery = searchQuery.trim().toLocaleLowerCase(locale);
  const filteredWorkers = useMemo(
    () =>
      workers.filter((worker) =>
        (workerTypeFilter === "all" || worker.type === workerTypeFilter) &&
        [
          worker.name,
          worker.email,
          worker.phone ?? "",
          worker.type,
          t(worker.type.toLowerCase()),
        ].some((value) => value.toLocaleLowerCase(locale).includes(normalizedQuery)),
      ),
    [locale, normalizedQuery, t, workerTypeFilter, workers],
  );
  const collator = useMemo(
    () => new Intl.Collator(locale, { numeric: true, sensitivity: "base" }),
    [locale],
  );
  const sortedWorkers = useMemo(() => {
    if (sortBy === "manual") return filteredWorkers;
    return [...filteredWorkers].sort((a, b) => {
      if (sortBy === "nameDesc") return collator.compare(b.name, a.name);
      if (sortBy === "createdNewest" || sortBy === "createdOldest") {
        const difference =
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        return (sortBy === "createdNewest" ? -difference : difference)
          || collator.compare(a.name, b.name);
      }
      if (sortBy === "type") {
        return collator.compare(
          t(a.type.toLowerCase()),
          t(b.type.toLowerCase()),
        ) || collator.compare(a.name, b.name);
      }
      return collator.compare(a.name, b.name);
    });
  }, [collator, filteredWorkers, sortBy, t]);
  const pagination = useTablePagination(sortedWorkers);
  const visibleWorkers = pagination.pageRows;
  const reorderEnabled = sortBy === "manual";
  const isFiltered = Boolean(
    normalizedQuery || workerTypeFilter !== "all",
  );

  const reordering = useMemo<ReorderingOptions>(() => ({
    enabled: reorderEnabled,
    items: visibleWorkers.map((worker) => worker.id),
    getItemLabel: (id) => workers.find((worker) => worker.id === id)?.name ?? id,
    onReorder: (ids) => {
      setWorkers((current) => {
        const byId = new Map(current.map((worker) => [worker.id, worker]));
        return mergeVisibleReorder(
          current.map((worker) => worker.id),
          current.map((worker) => worker.id),
          ids,
        ).map((id) => {
          const worker = byId.get(id);
          if (!worker) throw new Error("Cannot reorder a worker that is no longer in the list.");
          return worker;
        });
      });
    },
  }), [reorderEnabled, visibleWorkers, workers]);

  return (
    <PageBody>
      <PageHeader
        title={t("title")}
        description={t("description")}
      />
      <PageToolbar className={workers.length > 0 ? "justify-between @lg/page:flex-wrap" : "justify-end"}>
        {workers.length > 0 && (
          <PageSearch
            value={searchQuery}
            onValueChange={(value) => {
              setSearchQuery(value);
              pagination.resetPage();
            }}
            label={t("searchLabel")}
            placeholder={t("searchPlaceholder")}
          />
        )}
        <div className="flex w-full min-w-0 flex-col gap-2 @lg/page:w-auto @lg/page:flex-row @lg/page:items-center">
          {workers.length > 0 && (
            <TableControlGroup>
                <TableControlSelect
                  label={t("filterWorkerType")}
                  value={workerTypeFilter}
                  icon={Filter}
                  active={workerTypeFilter !== "all"}
                  onValueChange={(value) => {
                    setWorkerTypeFilter(value);
                    pagination.resetPage();
                  }}
                  options={[
                    { value: "all", label: t("allWorkerTypes") },
                    { value: "INTERNAL", label: t("internal") },
                    { value: "EXTERNAL", label: t("external") },
                  ]}
                />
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
                    { value: "createdNewest", label: t("sortCreatedNewest") },
                    { value: "createdOldest", label: t("sortCreatedOldest") },
                    { value: "type", label: t("sortType") },
                  ]}
                />
                {isFiltered && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="w-full @lg/page:w-auto"
                    onClick={() => {
                      setSearchQuery("");
                      setWorkerTypeFilter("all");
                      pagination.resetPage();
                    }}
                  >
                    <X data-icon="inline-start" aria-hidden="true" />
                    {tDataTable("clearFilters")}
                  </Button>
                )}
            </TableControlGroup>
          )}
          <div className="flex w-full min-w-0 flex-col gap-2 @md/page:w-auto @md/page:flex-row @md/page:self-end @lg/page:self-auto">
            {onBack && (
              <Button
                variant="secondary"
                className="w-full @lg/page:w-auto"
                onClick={onBack}
              >
                {t("backToSchedule")}
              </Button>
            )}
            <Button
              className="w-full @lg/page:w-auto"
              onClick={() => handleOpenDrawer(undefined)}
            >
              <Plus data-icon="inline-start" />
              {t("createWorker")}
            </Button>
          </div>
        </div>
      </PageToolbar>

      {loading ? (
        <ResponsiveTableSkeleton label={t("loading")} columns={6} />
      ) : fetchFailed ? (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{t("failedLoad")}</span>
            <Button variant="outline" size="sm" onClick={fetchWorkers}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : workers.length === 0 ? (
        <Empty variant="surface">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UsersRound />
            </EmptyMedia>
            <EmptyTitle>{t("noWorkers")}</EmptyTitle>
            <EmptyDescription>{t("noWorkersDescription")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={() => handleOpenDrawer(undefined)}>
              <Plus data-icon="inline-start" />
              {t("createWorker")}
            </Button>
          </EmptyContent>
        </Empty>
      ) : filteredWorkers.length === 0 ? (
        <Empty variant="inline">
          <EmptyTitle>{t("noFilteredResults")}</EmptyTitle>
          <EmptyDescription>{t("adjustSearch")}</EmptyDescription>
        </Empty>
      ) : (
        <TableSurface>
          <Reorderable {...reordering}>
            <ul aria-label={t("title")} className="flex flex-col divide-y divide-border-subtle @5xl/page:hidden">
              {visibleWorkers.map((worker) => {
                const label = t("openActions", { name: worker.name });
                return (
                  <ReorderableItem id={worker.id} key={worker.id}>
                    <li className="flex min-w-0 items-center gap-2 px-3 py-3">
                      {reorderEnabled && (
                        <ReorderableHandle title={t("temporaryOrder")} />
                      )}
                      <Button
                        variant="ghost"
                        size="row"
                        className="min-w-0 flex-1"
                        onClick={() => handleOpenDrawer(worker)}
                      >
                        <Avatar className="size-9 shrink-0">
                          <AvatarFallback>
                            {worker.name
                              .split(/\s+/)
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((part) => part[0]?.toUpperCase())
                              .join("")}
                          </AvatarFallback>
                        </Avatar>
                        <span className="grid min-w-0 flex-1 gap-0.5">
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-medium">
                              {worker.name}
                            </span>
                            <Badge variant="outline">
                              {t(worker.type.toLowerCase())}
                            </Badge>
                          </span>
                          <span className="truncate text-sm text-muted-foreground">
                            {worker.email}
                          </span>
                          {worker.phone && (
                            <span className="text-xs text-muted-foreground">
                              {worker.phone}
                            </span>
                          )}
                        </span>
                      </Button>
                      <WorkerActions
                        label={label}
                        editLabel={tCommon("edit")}
                        removeLabel={tCommon("remove")}
                        onEdit={() => handleOpenDrawer(worker)}
                        onDelete={() => handleRequestDelete(worker)}
                      />
                    </li>
                  </ReorderableItem>
                );
              })}
            </ul>
          </Reorderable>
          <div className="hidden overflow-x-auto @5xl/page:block">
            <Table reordering={reorderEnabled ? reordering : undefined}>
              <TableCaption className="sr-only">{t("title")}</TableCaption>
              <TableHeader className="sticky top-0 z-10">
                <TableRow>
                  {reorderEnabled && (
                    <TableHead className="w-px">
                      <span className="sr-only">{t("columnReorder")}</span>
                    </TableHead>
                  )}
                  <TableHead>{t("columnName")}</TableHead>
                  <TableHead>{t("columnPhone")}</TableHead>
                  <TableHead>{t("columnType")}</TableHead>
                  <TableHead>{t("columnCreated")}</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">{t("columnActions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleWorkers.map((worker) => (
                  <TableRow
                    key={worker.id}
                    reorderId={reorderEnabled ? worker.id : undefined}
                  >
                    {reorderEnabled && (
                      <TableCell className="w-px">
                        <TableDragHandle title={t("temporaryOrder")} />
                      </TableCell>
                    )}
                    <TableCell>
                      <Button
                        type="button"
                        variant="ghost"
                        size="row"
                        className="w-full min-w-0 justify-start"
                        aria-label={`${tCommon("edit")} ${worker.name}`}
                        onClick={() => handleOpenDrawer(worker)}
                      >
                        <Avatar className="size-8 shrink-0">
                          <AvatarFallback>
                            {worker.name
                              .split(" ")
                              .map((part) => part[0])
                              .slice(0, 2)
                              .join("")}
                          </AvatarFallback>
                        </Avatar>
                        <span className="grid min-w-0 gap-0.5">
                          <span className="truncate font-medium">
                            {worker.name}
                          </span>
                          <span className="truncate text-sm text-muted-foreground">
                            {worker.email}
                          </span>
                        </span>
                      </Button>
                    </TableCell>
                    <TableCell>
                      {worker.phone ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {t(worker.type.toLowerCase())}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <time
                        dateTime={new Date(worker.createdAt).toISOString()}
                        className="whitespace-nowrap text-muted-foreground"
                      >
                        {createdAtFormatter.format(new Date(worker.createdAt))}
                      </time>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end">
                        <WorkerActions
                          label={t("openActions", { name: worker.name })}
                          editLabel={tCommon("edit")}
                          removeLabel={tCommon("remove")}
                          onEdit={() => handleOpenDrawer(worker)}
                          onDelete={() => handleRequestDelete(worker)}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TableSurface>
      )}
      {!loading && !fetchFailed && workers.length > 0 && (
        <TablePagination
          totalCount={workers.length}
          filteredCount={filteredWorkers.length}
          isFiltered={isFiltered}
          pageIndex={pagination.pageIndex}
          pageSize={pagination.pageSize}
          pageCount={pagination.pageCount}
          onPageIndexChange={pagination.onPageIndexChange}
          onPageSizeChange={pagination.onPageSizeChange}
        />
      )}

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          side="right"
          closeLabel={tCommon("close")}
          className="sm:max-w-md"
        >
          <SheetHeader>
            <SheetTitle>
              {selectedWorker ? t("editWorker") : t("createWorker")}
            </SheetTitle>
            <SheetDescription>{t("drawerDescription")}</SheetDescription>
          </SheetHeader>

          <SheetBody>
            <CreateUpdateWorker
              initialData={selectedWorker}
              onSaved={handleSaved}
            />
          </SheetBody>

          <SheetFooter>
            <Button
              variant="ghost"
              onClick={() => setDrawerOpen(false)}
              type="button"
            >
              {tCommon("cancel")}
            </Button>
            <Button type="submit" form="worker-form">
              {selectedWorker ? tCommon("save") : t("createWorker")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteWorker")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteConfirmation", {
                name: pendingDeleteWorker?.name ?? t("thisWorker"),
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex gap-2 justify-end">
            <AlertDialogCancel>{tCommon("cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleDelete}>
              {t("delete")}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </PageBody>
  );
}
