"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Separator } from "@/components/ui/separator";
import { ResponsiveTableSkeleton } from "@/components/ui/responsive-table-skeleton";
import {
  TableControlGroup,
  TableControlSelect,
  TablePagination,
  useTablePagination,
} from "@/components/ui/table-controls";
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
import { Reorderable, ReorderableHandle, ReorderableItem } from "@/components/ui/reorderable";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  PageBody,
  PageHeader,
  PageSearch,
  PageToolbar,
} from "@/components/app-shell/page-header";
import { TableRowActions } from "@/components/ui/table-row-actions";
import { mergeVisibleReorder } from "@/components/ui/reorderable";
import { AnimatePresence, motion } from "motion/react";
import { motionTransitions } from "@/lib/motion";
import {
  consumeInventory,
  createInventoryItem,
  getInventoryItems,
  getMaintenanceSuppliers,
  receiveInventory,
} from "@/features/scheduler/server/actions";
import { useSchedulerStore } from "@/features/scheduler/store/scheduler-provider";
import { summarizeMaterials } from "@/features/scheduler/utils/insights";
import { getCurrencyCode } from "@/features/scheduler/utils/currency";
import { MaterialUnit } from "../../../../../../prisma/generated/prisma/enums";
import {
  AlertCircle,
  ArrowUpDown,
  Check,
  Filter,
  Minus,
  Package,
  Plus,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type InventoryItems = Awaited<ReturnType<typeof getInventoryItems>>;
type Suppliers = Awaited<ReturnType<typeof getMaintenanceSuppliers>>;

type StockAction = {
  item: InventoryItems[number];
  kind: "receipt" | "consumption";
};

export function InventoryPageClient() {
  const t = useTranslations("InventoryPage");
  const tForm = useTranslations("Form");
  const tCommon = useTranslations("Common");
  const tReordering = useTranslations("Reordering");
  const tDataTable = useTranslations("DataTable");
  const locale = useLocale();
  const entries = useSchedulerStore((s) => s.entries);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<InventoryItems>([]);
  const [stockOrder, setStockOrder] = useState<string[]>([]);
  const [stockFilter, setStockFilter] = useState("all");
  const [stockSort, setStockSort] = useState("manual");
  const [plannedSort, setPlannedSort] = useState("nameAsc");
  const [suppliers, setSuppliers] = useState<Suppliers>([]);
  const [stockLoading, setStockLoading] = useState(true);
  const [stockLoadFailed, setStockLoadFailed] = useState(false);
  const [inventoryRequest, setInventoryRequest] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [inventoryView, setInventoryView] = useState<"stock" | "planned">("stock");
  const [stockAction, setStockAction] = useState<StockAction | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [reference, setReference] = useState("");
  const [unit, setUnit] = useState<MaterialUnit>(MaterialUnit.PC);
  const [openingStock, setOpeningStock] = useState("0");
  const [reorderPoint, setReorderPoint] = useState("0");
  const [supplierId, setSupplierId] = useState("__none__");
  const [movementQuantity, setMovementQuantity] = useState("");
  const [movementNote, setMovementNote] = useState("");
  const [taskId, setTaskId] = useState("");

  const rows = useMemo(() => summarizeMaterials(entries), [entries]);
  const lowStock = useMemo(
    () =>
      items.filter(
        (item) => Number(item.onHand) <= Number(item.reorderPoint),
      ),
    [items],
  );
  const outOfStockCount = lowStock.filter(
    (item) => Number(item.onHand) <= 0,
  ).length;
  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: getCurrencyCode(locale),
  });
  const refreshInventory = async () => {
    setItems(await getInventoryItems());
    setStockOrder([]);
  };
  const orderedItems = useMemo(() => {
    const order = new Map(stockOrder.map((id, index) => [id, index]));
    return [...items].sort(
      (a, b) =>
        (order.get(a.id) ?? Number.MAX_SAFE_INTEGER)
        - (order.get(b.id) ?? Number.MAX_SAFE_INTEGER),
    );
  }, [items, stockOrder]);
  const q = query.trim().toLowerCase();
  const filteredStockItems = useMemo(
    () =>
      orderedItems.filter(
        (item) => {
          const needsReorder =
            Number(item.onHand) <= Number(item.reorderPoint);
          const matchesQuery =
            !q ||
            item.name.toLowerCase().includes(q) ||
            item.reference?.toLowerCase().includes(q) ||
            item.vendor?.name.toLowerCase().includes(q);
          const matchesFilter =
            stockFilter === "all" ||
            (stockFilter === "needsReorder" && needsReorder) ||
            (stockFilter === "healthy" && !needsReorder);
          return matchesQuery && matchesFilter;
        },
      ),
    [orderedItems, q, stockFilter],
  );
  const collator = useMemo(
    () => new Intl.Collator(locale, { numeric: true, sensitivity: "base" }),
    [locale],
  );
  const sortedStockItems = useMemo(() => {
    if (stockSort === "manual") return filteredStockItems;
    return [...filteredStockItems].sort((a, b) => {
      if (stockSort === "nameDesc") {
        return collator.compare(b.name, a.name);
      }
      if (stockSort === "onHandAsc" || stockSort === "onHandDesc") {
        const difference = Number(a.onHand) - Number(b.onHand);
        return (stockSort === "onHandDesc" ? -difference : difference)
          || collator.compare(a.name, b.name);
      }
      if (stockSort === "reorderPointAsc") {
        return Number(a.reorderPoint) - Number(b.reorderPoint)
          || collator.compare(a.name, b.name);
      }
      return collator.compare(a.name, b.name);
    });
  }, [collator, filteredStockItems, stockSort]);
  const plannedFilteredRows = useMemo(
    () =>
      rows.filter(
        (row) =>
          !q ||
          row.name.toLowerCase().includes(q) ||
          row.reference?.toLowerCase().includes(q),
      ),
    [q, rows],
  );
  const plannedSortedRows = useMemo(() => {
    if (plannedSort === "quantityDesc") {
      return [...plannedFilteredRows].sort(
        (a, b) => b.quantity - a.quantity || collator.compare(a.name, b.name),
      );
    }
    if (plannedSort === "tasksDesc") {
      return [...plannedFilteredRows].sort(
        (a, b) => b.taskCount - a.taskCount || collator.compare(a.name, b.name),
      );
    }
    if (plannedSort === "costDesc") {
      return [...plannedFilteredRows].sort(
        (a, b) => b.cost - a.cost || collator.compare(a.name, b.name),
      );
    }
    return [...plannedFilteredRows].sort((a, b) =>
      collator.compare(a.name, b.name),
    );
  }, [collator, plannedFilteredRows, plannedSort]);
  const stockPagination = useTablePagination(sortedStockItems);
  const plannedPagination = useTablePagination(plannedSortedRows);
  const visibleItems = stockPagination.pageRows;
  const visible = plannedPagination.pageRows;
  const stockReorderEnabled = stockSort === "manual";
  const stockFiltered = Boolean(q || stockFilter !== "all");
  const plannedFiltered = Boolean(q);
  const stockReordering = useMemo<ReorderingOptions>(() => ({
    enabled: stockReorderEnabled,
    items: visibleItems.map((item) => item.id),
    getItemLabel: (id) => orderedItems.find((item) => item.id === id)?.name ?? id,
    onReorder: (visibleOrder) =>
      setStockOrder((current) =>
        mergeVisibleReorder(
          items.map((item) => item.id),
          current,
          visibleOrder,
        ),
      ),
  }), [items, orderedItems, stockReorderEnabled, visibleItems]);

  useEffect(() => {
    let active = true;
    Promise.all([getInventoryItems(), getMaintenanceSuppliers()])
      .then(([inventory, availableSuppliers]) => {
        if (!active) return;
        setItems(inventory);
        setStockOrder([]);
        setSuppliers(availableSuppliers);
      })
      .catch(() => {
        if (!active) return;
        setStockLoadFailed(true);
        toast.error(t("stockError"));
      })
      .finally(() => {
        if (active) setStockLoading(false);
      });
    return () => {
      active = false;
    };
  }, [inventoryRequest, t]);

  function resetCreateForm() {
    setName("");
    setReference("");
    setUnit(MaterialUnit.PC);
    setOpeningStock("0");
    setReorderPoint("0");
    setSupplierId("__none__");
  }

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await createInventoryItem({
        name,
        reference: reference || null,
        unit,
        openingStock: Number(openingStock),
        reorderPoint: Number(reorderPoint),
        vendorId: supplierId === "__none__" ? null : supplierId,
      });
      await refreshInventory();
      resetCreateForm();
      setCreateOpen(false);
      toast.success(t("itemSaved"));
    } catch {
      toast.error(t("itemError"));
    } finally {
      setSaving(false);
    }
  }

  function closeStockAction() {
    setStockAction(null);
    setMovementQuantity("");
    setMovementNote("");
    setTaskId("");
  }

  async function handleStockMovement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stockAction || saving) return;
    setSaving(true);
    try {
      const input = {
        quantity: Number(movementQuantity),
        note: movementNote || null,
      };
      if (stockAction.kind === "receipt") {
        await receiveInventory(stockAction.item.id, input);
      } else {
        await consumeInventory(stockAction.item.id, taskId, input);
      }
      await refreshInventory();
      closeStockAction();
      toast.success(t("stockSaved"));
    } catch {
      toast.error(t("stockError"));
    } finally {
      setSaving(false);
    }
  }

  const activeTasks = entries.filter(
    (entry) => entry.status !== "cancelled" && entry.status !== "deleted",
  );

  const renderStockActions = (item: InventoryItems[number]) => (
    <TableRowActions label={`${t("columnsActions")}: ${item.name}`}>
      <DropdownMenuGroup>
        <DropdownMenuItem
          onSelect={() => setStockAction({ item, kind: "receipt" })}
        >
          <Plus aria-hidden="true" />
          {t("receipt")}
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => setStockAction({ item, kind: "consumption" })}
        >
          <Minus aria-hidden="true" />
          {t("consume")}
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

      <Tabs
        value={inventoryView}
        onValueChange={(value) => {
          if (value === "stock" || value === "planned") {
            setInventoryView(value);
          }
        }}
        className="flex flex-col gap-section"
      >
        <TabsList aria-label={t("viewOptions")} className="w-full @md/page:w-fit">
          <TabsTrigger value="stock" aria-label={t("stockTitle")}>
            <span className="hidden @sm/page:inline">{t("stockTitle")}</span>
            <span className="@sm/page:hidden">{t("stockTitleCompact")}</span>
          </TabsTrigger>
          <TabsTrigger value="planned" aria-label={t("plannedMaterialsTitle")}>
            <span className="hidden @sm/page:inline">
              {t("plannedMaterialsTitle")}
            </span>
            <span className="@sm/page:hidden">
              {t("plannedMaterialsTitleCompact")}
            </span>
          </TabsTrigger>
        </TabsList>

        <PageToolbar className="justify-between @lg/page:flex-wrap">
          <PageSearch
            value={query}
            onValueChange={(value) => {
              setQuery(value);
              stockPagination.resetPage();
              plannedPagination.resetPage();
            }}
            label={t("search")}
            placeholder={t("search")}
          />
          <div className="flex w-full min-w-0 flex-col gap-2 @lg/page:w-auto @lg/page:flex-row @lg/page:items-center">
            <TableControlGroup>
              {inventoryView === "stock" && items.length > 0 && (
                <>
                <TableControlSelect
                  label={t("filterStock")}
                  value={stockFilter}
                  icon={Filter}
                  active={stockFilter !== "all"}
                  onValueChange={(value) => {
                    setStockFilter(value);
                    stockPagination.resetPage();
                  }}
                  options={[
                    { value: "all", label: t("allStock") },
                    { value: "needsReorder", label: t("needsReorder") },
                    { value: "healthy", label: t("healthyStock") },
                  ]}
                />
                <TableControlSelect
                  label={tDataTable("sortBy")}
                  value={stockSort}
                  icon={ArrowUpDown}
                  active={stockSort !== "manual"}
                  onValueChange={(value) => {
                    setStockSort(value);
                    stockPagination.resetPage();
                  }}
                  options={[
                    { value: "manual", label: t("sortManual") },
                    { value: "nameAsc", label: t("sortNameAsc") },
                    { value: "nameDesc", label: t("sortNameDesc") },
                    { value: "onHandAsc", label: t("sortOnHandAsc") },
                    { value: "onHandDesc", label: t("sortOnHandDesc") },
                    { value: "reorderPointAsc", label: t("sortReorderPointAsc") },
                  ]}
                />
                </>
              )}
              {inventoryView === "planned" && rows.length > 0 && (
                <TableControlSelect
                  label={tDataTable("sortBy")}
                  value={plannedSort}
                  icon={ArrowUpDown}
                  active={plannedSort !== "nameAsc"}
                  onValueChange={(value) => {
                    setPlannedSort(value);
                    plannedPagination.resetPage();
                  }}
                  options={[
                    { value: "nameAsc", label: t("sortPlannedName") },
                    { value: "quantityDesc", label: t("sortPlannedQuantity") },
                    { value: "tasksDesc", label: t("sortPlannedTasks") },
                    { value: "costDesc", label: t("sortPlannedCost") },
                  ]}
                />
              )}
              {(inventoryView === "stock" ? stockFiltered : plannedFiltered) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="w-full @lg/page:w-auto"
                  onClick={() => {
                    setQuery("");
                    setStockFilter("all");
                    stockPagination.resetPage();
                    plannedPagination.resetPage();
                  }}
                >
                  <X data-icon="inline-start" aria-hidden="true" />
                  {tDataTable("clearFilters")}
                </Button>
              )}
            </TableControlGroup>
            {inventoryView === "stock" && (
              <Button
                onClick={() => setCreateOpen(true)}
                className="w-full shrink-0 @md/page:w-auto @md/page:self-end @lg/page:self-auto"
              >
                <Plus data-icon="inline-start" />
                {t("addInventoryItem")}
              </Button>
            )}
          </div>
        </PageToolbar>

        <AnimatePresence mode="wait" initial={false}>
          {inventoryView === "stock" ? (
            <motion.div
              key="stock"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2, transition: motionTransitions.exit }}
              transition={motionTransitions.enter}
              className="min-w-0 flex-1"
            >
              <TabsContent
                value="stock"
                forceMount
                aria-hidden={inventoryView !== "stock"}
                inert={inventoryView !== "stock"}
                tabIndex={inventoryView === "stock" ? 0 : -1}
                className="flex flex-col gap-4"
              >
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-foreground text-balance">
          {t("stockTitle")}
        </h2>
        {stockLoading ? (
          <ResponsiveTableSkeleton label={t("loadingStock")} columns={5} />
        ) : stockLoadFailed ? (
          <Alert variant="destructive">
            <AlertTitle>{t("stockLoadFailureTitle")}</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>{t("stockLoadFailure")}</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setStockLoadFailed(false);
                  setStockLoading(true);
                  setInventoryRequest((request) => request + 1);
                }}
              >
                {t("retry")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <>
            {items.length > 0 && (
              <section
                role="region"
                aria-labelledby="purchase-reminders-heading"
                className="grid gap-3"
              >
                <h3
                  id="purchase-reminders-heading"
                  className="text-sm font-semibold tracking-tight"
                >
                  {t("lowStockTitle")}
                </h3>
                <Alert
                  role={outOfStockCount > 0 ? "alert" : "status"}
                  variant={
                    lowStock.length === 0
                      ? "success"
                      : outOfStockCount > 0
                        ? "danger"
                        : "warning"
                  }
                >
                  {lowStock.length === 0 ? (
                    <Check aria-hidden="true" />
                  ) : (
                    <AlertCircle aria-hidden="true" />
                  )}
                  <AlertTitle
                    role="heading"
                    aria-level={4}
                    className="line-clamp-none break-words"
                  >
                    {lowStock.length === 0
                      ? t("allStockHealthy")
                      : t("reorderCount", { count: lowStock.length })}
                  </AlertTitle>
                  <AlertDescription className="min-w-0 gap-3 [&_p]:m-0">
                    <p>
                      {lowStock.length === 0
                        ? t("allStockHealthyDescription", {
                            count: items.length,
                          })
                        : outOfStockCount > 0
                          ? t("urgentReorderDescription")
                          : t("reorderNeededDescription")}
                    </p>
                    {lowStock.length > 0 && (
                      <Button
                        type="button"
                        variant={
                          outOfStockCount > 0
                            ? "destructive-outline"
                            : "outline"
                        }
                        size="sm"
                        onClick={() => {
                          setInventoryView("stock");
                          setStockFilter("needsReorder");
                          setQuery("");
                          stockPagination.resetPage();
                        }}
                      >
                        {t("viewAllReorders")}
                      </Button>
                    )}
                  </AlertDescription>
                </Alert>
              </section>
            )}
            {items.length === 0 && !q && stockFilter === "all" ? (
              <Empty variant="inline">
                <EmptyMedia variant="icon">
                  <Package />
                </EmptyMedia>
                <EmptyTitle>
                  {t("noStockItems")}
                </EmptyTitle>
              </Empty>
            ) : filteredStockItems.length === 0 ? (
              <>
                <Empty variant="inline">
                  <EmptyTitle>{t("noResults")}</EmptyTitle>
                </Empty>
                <TablePagination
                  totalCount={items.length}
                  filteredCount={0}
                  isFiltered={stockFiltered}
                  pageIndex={stockPagination.pageIndex}
                  pageSize={stockPagination.pageSize}
                  pageCount={stockPagination.pageCount}
                  onPageIndexChange={stockPagination.onPageIndexChange}
                  onPageSizeChange={stockPagination.onPageSizeChange}
                />
              </>
            ) : (
              <>
                <TableSurface>
                  <Reorderable {...stockReordering}>
                    <ul aria-label={t("stockTitle")} className="flex flex-col divide-y divide-border-subtle @5xl/page:hidden">
                      {visibleItems.map((item) => {
                        const needsReorder =
                          Number(item.onHand) <= Number(item.reorderPoint);
                        const outOfStock = Number(item.onHand) <= 0;
                        return (
                          <ReorderableItem id={item.id} key={item.id}>
                            <li className="flex min-w-0 items-center gap-2 px-3 py-3">
                              {stockReorderEnabled && (
                                <ReorderableHandle title={tReordering("temporaryOrder")} />
                              )}
                              <div className="grid min-w-0 flex-1 gap-3">
                                <div className="flex min-w-0 items-start justify-between gap-3">
                                  <div className="grid min-w-0 gap-0.5">
                                    <span className="truncate font-medium">{item.name}</span>
                                    {item.reference && (
                                      <span className="truncate text-xs text-muted-foreground">{item.reference}</span>
                                    )}
                                  </div>
                                  {needsReorder && (
                                    <Badge variant={outOfStock ? "danger" : "warning"}>
                                      {t(outOfStock ? "outOfStock" : "belowReorderPoint")}
                                    </Badge>
                                  )}
                                </div>
                                <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
                                  <div className="grid gap-0.5">
                                    <dt className="text-xs text-muted-foreground">{t("columnsStock")}</dt>
                                    <dd className="tabular-nums">
                                      {Number(item.onHand).toLocaleString(locale)} {tForm(`materialUnits.${item.unit}`)}
                                    </dd>
                                  </div>
                                  <div className="grid gap-0.5">
                                    <dt className="text-xs text-muted-foreground">{t("columnsReorder")}</dt>
                                    <dd className="tabular-nums">{Number(item.reorderPoint).toLocaleString(locale)}</dd>
                                  </div>
                                  <div className="col-span-2 grid gap-0.5">
                                    <dt className="text-xs text-muted-foreground">{t("columnsSupplier")}</dt>
                                    <dd className="truncate">{item.vendor?.name ?? t("none")}</dd>
                                  </div>
                                </dl>
                              </div>
                              {renderStockActions(item)}
                            </li>
                          </ReorderableItem>
                        );
                      })}
                    </ul>
                  </Reorderable>
                  <div className="hidden @5xl/page:block">
                    <Table reordering={stockReorderEnabled ? stockReordering : undefined}>
                      <TableCaption className="sr-only">{t("stockTitle")}</TableCaption>
                      <TableHeader>
                        <TableRow>
                          {stockReorderEnabled && (
                            <TableHead className="w-px"><span className="sr-only">{tReordering("column")}</span></TableHead>
                          )}
                          <TableHead>{t("columns.name")}</TableHead>
                          <TableHead numeric>{t("columnsStock")}</TableHead>
                          <TableHead numeric>{t("columnsReorder")}</TableHead>
                          <TableHead className="text-right">{t("columnsActions")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {visibleItems.map((item) => {
                          const needsReorder =
                            Number(item.onHand) <= Number(item.reorderPoint);
                          const outOfStock = Number(item.onHand) <= 0;
                          return (
                            <TableRow
                              key={item.id}
                              reorderId={stockReorderEnabled ? item.id : undefined}
                            >
                              {stockReorderEnabled && (
                                <TableCell className="w-px">
                                  <TableDragHandle title={tReordering("temporaryOrder")} />
                                </TableCell>
                              )}
                              <TableCell>
                                <div className="grid min-w-0 gap-0.5">
                                  <span className="flex min-w-0 items-center gap-2">
                                    <span className="truncate font-medium">{item.name}</span>
                                    {needsReorder && (
                                      <Badge variant={outOfStock ? "danger" : "warning"}>
                                        {t(outOfStock ? "outOfStock" : "belowReorderPoint")}
                                      </Badge>
                                    )}
                                  </span>
                                  <span className="truncate text-xs text-muted-foreground">
                                    {[item.reference, `${t("columnsSupplier")}: ${item.vendor?.name ?? t("none")}`]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell numeric>
                                {Number(item.onHand).toLocaleString(locale)}{" "}
                                {tForm(`materialUnits.${item.unit}`)}
                              </TableCell>
                              <TableCell numeric>{Number(item.reorderPoint).toLocaleString(locale)}</TableCell>
                              <TableCell className="text-right">
                                {renderStockActions(item)}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </TableSurface>
                <TablePagination
                  totalCount={items.length}
                  filteredCount={filteredStockItems.length}
                  isFiltered={stockFiltered}
                  pageIndex={stockPagination.pageIndex}
                  pageSize={stockPagination.pageSize}
                  pageCount={stockPagination.pageCount}
                  onPageIndexChange={stockPagination.onPageIndexChange}
                  onPageSizeChange={stockPagination.onPageSizeChange}
                />
              </>
            )}
          </>
        )}
      </section>

              </TabsContent>
            </motion.div>
          ) : (
            <motion.div
              key="planned"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2, transition: motionTransitions.exit }}
              transition={motionTransitions.enter}
              className="min-w-0 flex-1"
            >
              <TabsContent
                value="planned"
                forceMount
                aria-hidden={inventoryView !== "planned"}
                inert={inventoryView !== "planned"}
                tabIndex={inventoryView === "planned" ? 0 : -1}
                className="flex flex-col gap-4"
              >
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-foreground text-balance">
          {t("plannedMaterialsTitle")}
        </h2>
        {rows.length === 0 && !q ? (
          <Empty variant="surface">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Package />
              </EmptyMedia>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <TableSurface>
              <ul aria-label={t("plannedMaterialsTitle")} className="flex flex-col divide-y divide-border-subtle @5xl/page:hidden">
                {plannedFilteredRows.length === 0 ? (
                  <li className="p-4 text-sm text-muted-foreground">{t("noResults")}</li>
                ) : visible.map((row) => (
                  <li
                    key={row.key}
                    className="flex min-w-0 items-center justify-between gap-3 px-3 py-3"
                  >
                    <div className="grid min-w-0 flex-1 gap-1">
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="grid min-w-0 gap-0.5">
                          <span className="truncate font-medium">{row.name}</span>
                          {row.reference && (
                            <span className="truncate text-xs text-muted-foreground">{row.reference}</span>
                          )}
                        </div>
                        <span className="shrink-0 text-right font-medium tabular-nums">
                          {row.quantity.toLocaleString(locale)} {tForm(`materialUnits.${row.unit}`)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>{t("columns.tasks")}: <span className="tabular-nums">{row.taskCount}</span></span>
                        <span>{t("columns.cost")}: {row.cost > 0 ? money.format(row.cost) : t("none")}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="hidden @5xl/page:block">
              <Table>
                <TableCaption className="sr-only">
                  {t("plannedMaterialsTitle")}
                </TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("columns.name")}</TableHead>
                    <TableHead numeric className="min-w-36">
                      {t("columns.quantity")}
                    </TableHead>
                    <TableHead numeric className="min-w-24">
                      {t("columns.tasks")}
                    </TableHead>
                    <TableHead numeric className="min-w-36">
                      {t("columns.cost")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plannedFilteredRows.length === 0 && (
                    <TableEmptyRow colSpan={4}>{t("noResults")}</TableEmptyRow>
                  )}
                  {visible.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell>
                        <div className="grid min-w-0 gap-0.5">
                          <span className="truncate font-medium">{row.name}</span>
                          <span className="truncate text-xs text-muted-foreground">
                            {row.reference ?? t("none")}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell numeric className="min-w-36">
                        {row.quantity.toLocaleString(locale)}{" "}
                        <span className="text-muted-foreground">
                          {tForm(`materialUnits.${row.unit}`)}
                        </span>
                      </TableCell>
                      <TableCell numeric className="min-w-24">
                        {row.taskCount}
                      </TableCell>
                      <TableCell numeric className="min-w-36">
                        {row.cost > 0 ? money.format(row.cost) : t("none")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
            </TableSurface>
            <TablePagination
              totalCount={rows.length}
              filteredCount={plannedFilteredRows.length}
              isFiltered={plannedFiltered}
              pageIndex={plannedPagination.pageIndex}
              pageSize={plannedPagination.pageSize}
              pageCount={plannedPagination.pageCount}
              onPageIndexChange={plannedPagination.onPageIndexChange}
              onPageSizeChange={plannedPagination.onPageSizeChange}
            />
          </>
        )}
      </section>
              </TabsContent>
            </motion.div>
          )}
        </AnimatePresence>
      </Tabs>

      <Sheet open={createOpen} onOpenChange={setCreateOpen}>
        <SheetContent side="right" closeLabel={tCommon("close")} className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{t("addInventoryItem")}</SheetTitle>
            <SheetDescription>{t("dialogDescription")}</SheetDescription>
          </SheetHeader>
          <Separator />
          <form onSubmit={handleCreate} className="flex min-h-0 flex-1 flex-col">
            <SheetBody>
              <FieldGroup>
                <FieldSet className="gap-3">
                  <FieldLegend
                    variant="label"
                    className="mb-0 font-semibold text-foreground"
                  >
                    {t("itemDetails")}
                  </FieldLegend>
                  <FieldGroup className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <Field>
                        <FieldLabel htmlFor="inventory-name">
                          {t("name")}
                        </FieldLabel>
                        <Input
                          id="inventory-name"
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                          required
                          maxLength={160}
                        />
                      </Field>
                    </div>
                    <Field>
                      <FieldLabel htmlFor="inventory-reference">
                        {t("referenceInput")}
                      </FieldLabel>
                      <Input
                        id="inventory-reference"
                        value={reference}
                        onChange={(event) => setReference(event.target.value)}
                        maxLength={120}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="inventory-unit">
                        {t("unitInput")}
                      </FieldLabel>
                      <Select
                        value={unit}
                        onValueChange={(value) => setUnit(value as MaterialUnit)}
                      >
                        <SelectTrigger id="inventory-unit">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {Object.values(MaterialUnit).map((value) => (
                              <SelectItem key={value} value={value}>
                                {tForm(`materialUnits.${value}`)}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </Field>
                  </FieldGroup>
                </FieldSet>
                <FieldSet className="gap-3">
                  <FieldLegend
                    variant="label"
                    className="mb-0 font-semibold text-foreground"
                  >
                    {t("stockSettings")}
                  </FieldLegend>
                  <FieldGroup className="grid gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="inventory-opening">
                        {t("openingStock")}
                      </FieldLabel>
                      <Input
                        id="inventory-opening"
                        type="number"
                        min="0"
                        step="0.01"
                        value={openingStock}
                        onChange={(event) => setOpeningStock(event.target.value)}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="inventory-reorder">
                        {t("reorderPoint")}
                      </FieldLabel>
                      <Input
                        id="inventory-reorder"
                        type="number"
                        min="0"
                        step="0.01"
                        value={reorderPoint}
                        onChange={(event) => setReorderPoint(event.target.value)}
                      />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field>
                        <FieldLabel htmlFor="inventory-supplier">
                          {t("supplier")}
                        </FieldLabel>
                        <Select value={supplierId} onValueChange={setSupplierId}>
                          <SelectTrigger id="inventory-supplier">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="__none__">
                                {t("noSupplier")}
                              </SelectItem>
                              {suppliers.map((supplier) => (
                                <SelectItem key={supplier.id} value={supplier.id}>
                                  {supplier.name}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </Field>
                    </div>
                  </FieldGroup>
                </FieldSet>
              </FieldGroup>
            </SheetBody>
            <Separator />
            <SheetFooter>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setCreateOpen(false)}
              >
                {tForm("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={!name.trim() || saving}
                aria-busy={saving}
              >
                {saving && <Spinner data-icon="inline-start" />}
                {saving ? tForm("saving") : t("saveItem")}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet
        open={stockAction !== null}
        onOpenChange={(open) => {
          if (!open) closeStockAction();
        }}
      >
        <SheetContent side="right" closeLabel={tCommon("close")} className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>
              {stockAction?.kind === "receipt" ? t("receipt") : t("consume")}
            </SheetTitle>
            <SheetDescription>
              {stockAction?.item.name} ·{" "}
              {Number(stockAction?.item.onHand ?? 0).toLocaleString(locale)}{" "}
              {tForm(`materialUnits.${stockAction?.item.unit ?? MaterialUnit.PC}`)}
            </SheetDescription>
          </SheetHeader>
          <Separator />
          <form
            onSubmit={handleStockMovement}
            className="flex min-h-0 flex-1 flex-col"
          >
            <SheetBody>
              <FieldGroup>
                {stockAction?.kind === "consumption" && (
                  <Field>
                    <FieldLabel htmlFor="inventory-task">{t("task")}</FieldLabel>
                    <Select value={taskId} onValueChange={setTaskId}>
                      <SelectTrigger id="inventory-task">
                        <SelectValue placeholder={t("selectTask")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {activeTasks.map((task) => (
                            <SelectItem key={task.id} value={task.id}>
                              {task.title}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                )}
                <Field>
                  <FieldLabel htmlFor="inventory-quantity">
                    {t("quantityInput")}
                  </FieldLabel>
                  <Input
                    id="inventory-quantity"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={movementQuantity}
                    onChange={(event) =>
                      setMovementQuantity(event.target.value)
                    }
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="inventory-note">{t("note")}</FieldLabel>
                  <Input
                    id="inventory-note"
                    value={movementNote}
                    onChange={(event) => setMovementNote(event.target.value)}
                    maxLength={1000}
                  />
                </Field>
              </FieldGroup>
            </SheetBody>
            <Separator />
            <SheetFooter>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={closeStockAction}
              >
                {tForm("cancel")}
              </Button>
              <Button
                type="submit"
                aria-busy={saving}
                disabled={
                  !movementQuantity ||
                  !Number.isFinite(Number(movementQuantity)) ||
                  (stockAction?.kind === "consumption" && !taskId) ||
                  saving
                }
              >
                {saving && <Spinner data-icon="inline-start" />}
                {saving
                  ? tForm("saving")
                  : stockAction?.kind === "receipt"
                    ? t("recordReceipt")
                    : t("recordConsumption")}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </PageBody>
  );
}
