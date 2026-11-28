"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Variants,
} from "motion/react";
import {
  CheckCircle2,
  ChevronRight,
  Pin,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Reorderable, ReorderableHandle, ReorderableItem } from "@/components/ui/reorderable";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import type { ChecklistDefinitionDraft } from "./checklist-template-editor";
import { ChecklistTemplateEditor } from "./checklist-template-editor";

export type MaintenancePointDraft = {
  clientKey: string;
  id: string | null;
  name: string;
  description: string;
  checklistItems: ChecklistDefinitionDraft[];
};

type PointEditor = MaintenancePointDraft;
const checklistEase = [0.04, 0.62, 0.23, 0.98] as const;

export function maintenancePointsFromServer(
  points: {
    id: string;
    name: string;
    description: string | null;
    checklistItems: { id: string; title: string }[];
  }[],
): MaintenancePointDraft[] {
  return points.map((point) => ({
    clientKey: point.id,
    id: point.id,
    name: point.name,
    description: point.description ?? "",
    checklistItems: point.checklistItems.map((item) => ({
      id: item.id,
      title: item.title,
    })),
  }));
}

export function MaintenancePointConfigurator({
  value,
  onChange,
  onEditingChange,
  disabled = false,
  loading = false,
  loadFailed = false,
}: {
  value: MaintenancePointDraft[];
  onChange: (points: MaintenancePointDraft[]) => void;
  onEditingChange: (editing: boolean) => void;
  disabled?: boolean;
  loading?: boolean;
  loadFailed?: boolean;
}) {
  const t = useTranslations("Grid");
  const tCommon = useTranslations("Common");
  const ids = useId();
  const nextPointId = useRef(0);
  const [editor, setEditor] = useState<PointEditor | null>(null);
  const [nameError, setNameError] = useState<"required" | "duplicate" | null>(null);

  const beginNewPoint = () => {
    const clientKey = `draft-point-${nextPointId.current++}`;
    setNameError(null);
    setEditor({
      clientKey,
      id: null,
      name: "",
      description: "",
      checklistItems: [],
    });
    onEditingChange(true);
  };

  const beginEditPoint = (point: MaintenancePointDraft) => {
    setNameError(null);
    setEditor({
      ...point,
      checklistItems: point.checklistItems.map((item) => ({ ...item })),
    });
    onEditingChange(true);
  };

  const cancelEdit = () => {
    setEditor(null);
    setNameError(null);
    onEditingChange(false);
  };

  const savePointDraft = () => {
    if (!editor) return;
    const name = editor.name.trim();
    if (!name) {
      setNameError("required");
      return;
    }
    if (value.some((point) =>
      point.clientKey !== editor.clientKey &&
      point.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase()
    )) {
      setNameError("duplicate");
      return;
    }

    const saved = {
      ...editor,
      name,
      description: editor.description.trim(),
      checklistItems: editor.checklistItems
        .map((item) => ({ ...item, title: item.title.trim() }))
        .filter((item) => item.title.length > 0),
    };
    const exists = value.some((point) => point.clientKey === saved.clientKey);
    onChange(
      exists
        ? value.map((point) => point.clientKey === saved.clientKey ? saved : point)
        : [...value, saved],
    );
    setEditor(null);
    setNameError(null);
    onEditingChange(false);
  };

  const removePoint = (point: MaintenancePointDraft) => {
    onChange(value.filter((current) => current.clientKey !== point.clientKey));
    if (editor?.clientKey === point.clientKey) cancelEdit();
  };

  const reorderPoints = (keys: string[]) => {
    const pointsByKey = new Map(value.map((point) => [point.clientKey, point]));
    onChange(keys.flatMap((key) => {
      const point = pointsByKey.get(key);
      return point ? [point] : [];
    }));
  };

  return (
    <FieldSet>
      <FieldLegend variant="label" className="flex w-full items-center justify-between gap-3">
        <span>{t("maintenancePoints")}</span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || loading || loadFailed || editor !== null || value.length >= 100}
          onClick={beginNewPoint}
        >
          <Plus data-icon="inline-start" />
          {t("addMaintenancePoint")}
        </Button>
      </FieldLegend>
      <FieldDescription>{t("maintenancePointSaveWithEquipment")}</FieldDescription>

      {loading ? (
        <div className="flex flex-col gap-2" aria-label={t("maintenancePointsLoading")}>
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : loadFailed ? (
        <Alert variant="destructive">
          <AlertDescription>{t("failedLoadMaintenanceHistory")}</AlertDescription>
        </Alert>
      ) : value.length > 0 ? (
        <Reorderable
          enabled
          items={value.map((point) => point.clientKey)}
          getItemLabel={(key) =>
            value.find((point) => point.clientKey === key)?.name ?? key
          }
          onReorder={reorderPoints}
        >
          <ul aria-label={t("maintenancePoints")} className="flex flex-col gap-2">
            {value.map((point) => (
              <MaintenancePointCard
                key={point.clientKey}
                point={point}
                canReorder={value.length > 1}
                disabled={disabled}
                actionsDisabled={disabled || editor !== null}
                onEdit={() => beginEditPoint(point)}
                onRemove={() => removePoint(point)}
              />
            ))}
          </ul>
        </Reorderable>
      ) : (
        <p className="text-sm text-muted-foreground">{t("noMaintenancePoints")}</p>
      )}

      {editor && (
        <FieldSet className="gap-3 rounded-md border border-border p-3">
          <FieldLegend variant="label">
            {editor.id ? t("editMaintenancePoint") : t("newMaintenancePoint")}
          </FieldLegend>
          <FieldGroup className="gap-3">
            <Field data-invalid={nameError !== null}>
              <FieldLabel htmlFor={`${ids}-point-name`}>
                {t("maintenancePointName")}
              </FieldLabel>
              <Input
                id={`${ids}-point-name`}
                autoFocus
                value={editor.name}
                onChange={(event) => {
                  setEditor({ ...editor, name: event.target.value });
                  setNameError(null);
                }}
                aria-invalid={nameError !== null}
                maxLength={120}
                disabled={disabled}
              />
              {nameError && (
                <FieldDescription className="text-destructive" role="alert">
                  {nameError === "required"
                    ? t("maintenancePointNameRequired")
                    : t("maintenancePointNameDuplicate")}
                </FieldDescription>
              )}
            </Field>
            <Field>
              <FieldLabel htmlFor={`${ids}-point-description`}>
                {t("maintenancePointDescription")}
              </FieldLabel>
              <Textarea
                id={`${ids}-point-description`}
                value={editor.description}
                onChange={(event) =>
                  setEditor({ ...editor, description: event.target.value })
                }
                maxLength={1000}
                disabled={disabled}
              />
            </Field>
            <Field aria-labelledby={`${ids}-checklist-title`}>
              <FieldTitle id={`${ids}-checklist-title`}>{t("pointChecklist")}</FieldTitle>
              <ChecklistTemplateEditor
                value={editor.checklistItems}
                onChange={(checklistItems) => setEditor({ ...editor, checklistItems })}
                canAdd={Boolean(editor.name.trim()) && !disabled}
              />
              {!editor.name.trim() && (
                <FieldDescription>{t("checklistRequiresPointName")}</FieldDescription>
              )}
            </Field>
          </FieldGroup>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={disabled} onClick={cancelEdit}>
              {tCommon("cancel")}
            </Button>
            <Button type="button" disabled={disabled} onClick={savePointDraft}>
              {t("finishMaintenancePointEdit")}
            </Button>
          </div>
        </FieldSet>
      )}
    </FieldSet>
  );
}

function MaintenancePointCard({
  point,
  canReorder,
  disabled,
  actionsDisabled,
  onEdit,
  onRemove,
}: {
  point: MaintenancePointDraft;
  canReorder: boolean;
  disabled: boolean;
  actionsDisabled: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const t = useTranslations("Grid");
  const tReordering = useTranslations("Reordering");
  const reducedMotion = useReducedMotion() ?? false;
  const [open, setOpen] = useState(false);
  const checklistCount = point.checklistItems.length;
  const rowStagger = reducedMotion
    ? 0
    : Math.min(0.04, 0.16 / Math.max(checklistCount, 1));
  const contentVariants: Variants = {
    closed: {
      height: 0,
      opacity: 0,
      transition: {
        duration: reducedMotion ? 0.08 : 0.2,
        ease: "easeInOut",
      },
    },
    open: {
      height: "auto",
      opacity: 1,
      transition: reducedMotion
        ? { duration: 0.08 }
        : { duration: 0.3, ease: checklistEase },
    },
  };
  const listVariants: Variants = {
    closed: {},
    open: {
      transition: {
        staggerChildren: rowStagger,
        delayChildren: reducedMotion ? 0 : 0.04,
      },
    },
  };
  const rowVariants: Variants = {
    closed: {
      opacity: 0,
      y: reducedMotion ? 0 : -6,
      transition: { duration: reducedMotion ? 0.08 : 0.12, ease: "easeOut" },
    },
    open: {
      opacity: 1,
      y: 0,
      transition: { duration: reducedMotion ? 0.08 : 0.2, ease: "easeOut" },
    },
  };

  return (
    <ReorderableItem id={point.clientKey}>
      <li>
        <Collapsible
          open={open}
          onOpenChange={setOpen}
          disabled={disabled || checklistCount === 0}
        >
          <Card className="overflow-hidden gap-0 p-0">
              <div className="grid grid-cols-[16px_minmax(0,1fr)] items-start gap-x-3 gap-y-2 p-3 sm:grid-cols-[16px_minmax(0,1fr)_max-content]">
                <Pin
                  aria-hidden="true"
                  className="mt-1 size-4 shrink-0 text-muted-foreground"
                />
                <div className="grid min-w-0 gap-1">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <CardTitle className="min-w-0 break-words">
                      {point.name}
                    </CardTitle>
                    {checklistCount > 0 && (
                      <Badge variant="secondary">
                        {t("pointChecklistCount", { count: checklistCount })}
                      </Badge>
                    )}
                  </div>
                  {point.description && (
                    <CardDescription className="break-words leading-5">
                      {point.description}
                    </CardDescription>
                  )}
                </div>
                <div className="col-start-2 row-start-2 flex shrink-0 items-center justify-self-end gap-0.5 sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:self-start">
                  {checklistCount > 0 && (
                    <CollapsibleTrigger asChild>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label={t("togglePointChecklist", { name: point.name })}
                        title={t("togglePointChecklist", { name: point.name })}
                        disabled={disabled}
                      >
                        <motion.span
                          aria-hidden="true"
                          animate={{ rotate: open ? 90 : 0 }}
                          transition={{
                            duration: reducedMotion ? 0.08 : 0.25,
                            ease: "easeInOut",
                          }}
                          className="inline-flex"
                        >
                          <ChevronRight className="size-4 text-muted-foreground" />
                        </motion.span>
                      </Button>
                    </CollapsibleTrigger>
                  )}
                  {canReorder && !actionsDisabled && (
                    <ReorderableHandle
                      aria-label={tReordering("handle", { name: point.name })}
                      title={tReordering("handle", { name: point.name })}
                    />
                  )}
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={t("editMaintenancePointNamed", { name: point.name })}
                    disabled={actionsDisabled}
                    onClick={onEdit}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={t("removeMaintenancePointNamed", { name: point.name })}
                    disabled={actionsDisabled}
                    onClick={onRemove}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
              {checklistCount > 0 && (
                <CollapsibleContent
                  forceMount
                  hidden={false}
                  aria-hidden={!open}
                  className="overflow-hidden"
                >
                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.div
                        key="checklist-content"
                        initial="closed"
                        animate="open"
                        exit="closed"
                        variants={contentVariants}
                        className="overflow-hidden"
                      >
                        <CardContent className="p-0">
                          <motion.div
                            variants={{
                              closed: { opacity: 0 },
                              open: { opacity: 1 },
                            }}
                          >
                            <Separator />
                          </motion.div>
                          <motion.ul
                            aria-label={t("pointChecklist")}
                            variants={listVariants}
                            className="flex flex-col divide-y divide-border"
                          >
                            {point.checklistItems.map((item) => (
                              <motion.li
                                key={item.id}
                                variants={rowVariants}
                                className="flex items-start gap-2.5 px-3 py-2.5"
                              >
                                <CheckCircle2
                                  aria-hidden="true"
                                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                                />
                                <span className="min-w-0 break-words text-sm leading-5">
                                  {item.title}
                                </span>
                              </motion.li>
                            ))}
                          </motion.ul>
                        </CardContent>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </CollapsibleContent>
              )}
          </Card>
        </Collapsible>
      </li>
    </ReorderableItem>
  );
}
