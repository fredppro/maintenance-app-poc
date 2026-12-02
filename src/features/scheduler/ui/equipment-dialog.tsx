"use client";

import { Button } from "@/components/ui/button";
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
  Field,
  FieldDescription,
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
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Spinner } from "@/components/ui/spinner";
import { Separator } from "@/components/ui/separator";
import { Plus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  addEquipment as dbAddEquipment,
  createSection as dbCreateSection,
  getEquipmentRelocations,
  getMaintenancePoints,
  relocateEquipment as dbRelocateEquipment,
  updateEquipment as dbUpdateEquipment,
} from "../server/actions";
import { useSchedulerStore } from "../store/scheduler-provider";
import type { Equipment } from "../types";
import {
  EquipmentImageField,
  uploadEquipmentImage,
  type EquipmentImageValue,
} from "./equipment-image-field";
import { getImageUploadErrorKey } from "@/features/files/client/image";
import {
  MaintenancePointConfigurator,
  maintenancePointsFromServer,
  type MaintenancePointDraft,
} from "./maintenance-point-configurator";

const NO_SECTION = "__none__";

type Relocation = Awaited<ReturnType<typeof getEquipmentRelocations>>[number];
/** Create/edit equipment: photo, details and location (site, section, history). */
export function EquipmentDialog({
  open,
  onOpenChange,
  equipment,
  categories,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  equipment: Equipment | null;
  categories: string[];
}) {
  const t = useTranslations("Grid");
  const tCommon = useTranslations("Common");
  const format = useFormatter();
  const sites = useSchedulerStore((s) => s.sites);
  const sections = useSchedulerStore((s) => s.sections);
  const timeZone = useSchedulerStore((s) => s.timeZone);
  const addEquipment = useSchedulerStore((s) => s.addEquipment);
  const updateEquipment = useSchedulerStore((s) => s.updateEquipment);
  const removeEquipment = useSchedulerStore((s) => s.removeEquipment);
  const addSection = useSchedulerStore((s) => s.addSection);
  const currentSiteId = sites.find((s) => s.current)?.id ?? "";

  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [image, setImage] = useState<EquipmentImageValue>({
    fileId: null,
    pending: null,
  });
  const [siteId, setSiteId] = useState(currentSiteId);
  const [sectionId, setSectionId] = useState(NO_SECTION);
  const [newSection, setNewSection] = useState("");
  const [addingSection, setAddingSection] = useState(false);
  const [creatingSection, setCreatingSection] = useState(false);
  const [history, setHistory] = useState<Relocation[]>([]);
  const [maintenancePoints, setMaintenancePoints] = useState<MaintenancePointDraft[]>([]);
  const [maintenancePointsChanged, setMaintenancePointsChanged] = useState(false);
  const [pointEditorOpen, setPointEditorOpen] = useState(false);
  const [pointsLoadState, setPointsLoadState] = useState<"ready" | "loading" | "failed">("ready");
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<ReturnType<typeof getImageUploadErrorKey> | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    // Form state is re-seeded each time the dialog opens or its subject changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(equipment?.name ?? "");
    setCategory(equipment?.category ?? "");
    setImage({ fileId: equipment?.imageFileId ?? null, pending: null });
    setUploadProgress(null);
    setUploadError(null);
    setSiteId(currentSiteId);
    setSectionId(equipment?.sectionId ?? NO_SECTION);
    setNewSection("");
    setCreatingSection(false);
    setHistory([]);
    setMaintenancePoints([]);
    setMaintenancePointsChanged(false);
    setPointEditorOpen(false);
    setPointsLoadState(equipment ? "loading" : "ready");
    if (equipment) {
      getEquipmentRelocations(equipment.id)
        .then((result) => {
          if (active) setHistory(result);
        })
        .catch(() => undefined);
      getMaintenancePoints(equipment.id)
        .then((points) => {
          if (!active) return;
          setMaintenancePoints(maintenancePointsFromServer(points));
          setPointsLoadState("ready");
        })
        .catch(() => {
          if (!active) return;
          setPointsLoadState("failed");
          toast.error(t("failedLoadMaintenanceHistory"));
        });
    }
    return () => {
      active = false;
    };
  }, [open, equipment, currentSiteId, t]);

  const siteSections = useMemo(
    () => sections.filter((s) => s.siteId === siteId),
    [sections, siteId],
  );
  const effectiveSectionId = siteSections.some((s) => s.id === sectionId)
    ? sectionId
    : NO_SECTION;
  const nextSectionId =
    effectiveSectionId === NO_SECTION ? null : effectiveSectionId;
  const locationChanged =
    !!equipment &&
    (siteId !== currentSiteId || nextSectionId !== equipment.sectionId);
  const siteChanged = !!equipment && siteId !== currentSiteId;

  async function handleAddSection() {
    const sectionName = newSection.trim();
    if (!sectionName || addingSection) return;
    setAddingSection(true);
    try {
      const created = await dbCreateSection(siteId, sectionName);
      addSection(created);
      setSectionId(created.id);
      setNewSection("");
      setCreatingSection(false);
    } catch {
      toast.error(t("failedAddSection"));
    } finally {
      setAddingSection(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || saving) return;
    if (pointEditorOpen) {
      toast.error(t("maintenancePointFinishEditing"));
      return;
    }
    setSaving(true);
    try {
      let imageFileId = image.fileId;
      if (image.pending) {
        setUploadError(null);
        setUploadProgress(null);
        try {
          imageFileId = await uploadEquipmentImage(image.pending, setUploadProgress);
          setImage({
            fileId: imageFileId,
            pending: null,
            fileName: image.fileName,
            fileSize: image.fileSize,
          });
        } catch (error) {
          setUploadError(getImageUploadErrorKey(error));
          return;
        } finally {
          setUploadProgress(null);
        }
      }
      const details = {
        name: name.trim(),
        category: category.trim() || null,
        imageFileId,
      };
      const pointDefinitions = maintenancePoints.map((point) => ({
        ...(equipment && point.id ? { id: point.id } : {}),
        name: point.name,
        description: point.description.trim() || null,
        checklistItems: point.checklistItems
          .map((item) => item.title.trim())
          .filter(Boolean),
      }));
      if (equipment) {
        let updated: Equipment;
        try {
          updated = await dbUpdateEquipment(equipment.id, {
            ...details,
            ...(maintenancePointsChanged
              ? { maintenancePoints: pointDefinitions }
              : {}),
          });
        } catch {
          toast.error(
            maintenancePointsChanged
              ? t("failedSaveMaintenancePoint")
              : t("failedUpdateEquipment"),
          );
          return;
        }
        updateEquipment(updated);
        setMaintenancePointsChanged(false);
        if (locationChanged) {
          const moved = await dbRelocateEquipment(equipment.id, {
            siteId,
            sectionId: nextSectionId,
          });
          if (siteChanged) {
            removeEquipment(equipment.id);
            const siteName = sites.find((s) => s.id === siteId)?.name ?? "";
            toast.success(t("equipmentMoved", { site: siteName }));
          } else {
            updateEquipment(moved);
            toast.success(t("equipmentUpdated"));
          }
        } else {
          toast.success(t("equipmentUpdated"));
        }
      } else {
        addEquipment(
          await dbAddEquipment({
            ...details,
            sectionId: nextSectionId,
            maintenancePoints: pointDefinitions,
          }),
        );
        toast.success(t("equipmentAdded"));
      }
      onOpenChange(false);
    } catch {
      toast.error(
        equipment ? t("failedUpdateEquipment") : t("failedAddEquipment"),
      );
    } finally {
      setSaving(false);
    }
  }

  function describe(site: string | null, section: string | null) {
    if (!site) return "";
    return section ? `${site} · ${section}` : site;
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" closeLabel={tCommon("close")} className="sm:max-w-md">
        <SheetHeader>
          <SheetTitle>
            {equipment ? t("editEquipment") : t("addEquipment")}
          </SheetTitle>
          <SheetDescription className="sr-only">
            {t("equipmentDialogDescription")}
          </SheetDescription>
        </SheetHeader>
        <Separator />
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <SheetBody>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="equipment-image">{t("equipmentImage")}</FieldLabel>
                <FieldDescription>{t("imageHint")}</FieldDescription>
                <EquipmentImageField
                  value={image}
                  onChange={(next) => {
                    setImage(next);
                    setUploadError(null);
                  }}
                  disabled={saving}
                  uploading={saving && image.pending !== null}
                  uploadProgress={uploadProgress}
                  uploadError={uploadError}
                  onUploadErrorClear={() => setUploadError(null)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="equipment-name">
                  {t("equipmentName")}
                </FieldLabel>
                <Input
                  id="equipment-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("equipmentNamePlaceholder")}
                  required
                  autoFocus
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="equipment-category">
                  {t("category")}
                </FieldLabel>
                <Input
                  id="equipment-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder={t("categoryPlaceholder")}
                  list="timeline-categories"
                />
                <datalist id="timeline-categories">
                  {categories.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </Field>
              <FieldSet>
                <FieldLegend variant="label">{t("location")}</FieldLegend>
                {sites.length > 1 && equipment && (
                  <Field>
                    <FieldLabel htmlFor="equipment-site">{t("site")}</FieldLabel>
                    <Select value={siteId} onValueChange={setSiteId}>
                      <SelectTrigger id="equipment-site" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {sites.map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {s.name}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldDescription>{t("moveSiteHint")}</FieldDescription>
                  </Field>
                )}
                <Field>
                  <FieldLabel htmlFor="equipment-section">
                    {t("section")}
                  </FieldLabel>
                  <SearchableSelect
                    id="equipment-section"
                    value={effectiveSectionId}
                    onChange={(v) => {
                      setSectionId(v);
                      setCreatingSection(false);
                    }}
                    options={[
                      { value: NO_SECTION, label: t("noSection") },
                      ...siteSections.map((s) => ({ value: s.id, label: s.name })),
                    ]}
                    placeholder={t("noSection")}
                    searchPlaceholder={t("searchSection")}
                    emptyText={t("noSectionsYet")}
                    action={{
                      label: t("createSection"),
                      onClick: () => setCreatingSection(true),
                    }}
                  />
                </Field>
                {creatingSection && (
                  <Field orientation="horizontal">
                    <Input
                      autoFocus
                      value={newSection}
                      onChange={(e) => setNewSection(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleAddSection();
                        } else if (e.key === "Escape") {
                          e.stopPropagation();
                          setCreatingSection(false);
                          setNewSection("");
                        }
                      }}
                      placeholder={t("newSectionPlaceholder")}
                      aria-label={t("newSection")}
                      maxLength={80}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!newSection.trim() || addingSection}
                      aria-busy={addingSection}
                      onClick={() => void handleAddSection()}
                    >
                      {addingSection ? (
                        <Spinner data-icon="inline-start" />
                      ) : (
                        <Plus data-icon="inline-start" />
                      )}
                      {t("addSection")}
                    </Button>
                  </Field>
                )}
              </FieldSet>
              {equipment && history.length > 0 && (
                <section
                  aria-labelledby="equipment-location-history-heading"
                  className="flex flex-col gap-3"
                >
                  <h3
                    id="equipment-location-history-heading"
                    className="text-sm font-medium"
                  >
                    {t("locationHistory")}
                  </h3>
                  <ol className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                    {history.slice(0, 5).map((entry) => (
                      <li
                        key={entry.id}
                        className="flex flex-wrap items-baseline justify-between gap-x-3"
                      >
                        <span className="text-foreground">
                          {entry.fromSiteName
                            ? t("historyMoved", {
                                from: describe(
                                  entry.fromSiteName,
                                  entry.fromSectionName,
                                ),
                                to: describe(
                                  entry.toSiteName,
                                  entry.toSectionName,
                                ),
                              })
                            : t("historyPlaced", {
                                to: describe(
                                  entry.toSiteName,
                                  entry.toSectionName,
                                ),
                              })}
                        </span>
                        <time dateTime={entry.movedAt.toISOString()}>
                          {format.dateTime(entry.movedAt, {
                            dateStyle: "short",
                            timeStyle: "short",
                            timeZone,
                          })}
                        </time>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              <MaintenancePointConfigurator
                value={maintenancePoints}
                onChange={(points) => {
                  setMaintenancePoints(points);
                  setMaintenancePointsChanged(true);
                }}
                onEditingChange={setPointEditorOpen}
                disabled={saving}
                loading={pointsLoadState === "loading"}
                loadFailed={pointsLoadState === "failed"}
              />
            </FieldGroup>
          </SheetBody>
          <Separator />
          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              {tCommon("cancel")}
            </Button>
            <Button
              type="submit"
              disabled={!name.trim() || saving}
              aria-busy={saving}
            >
              {saving && (
                <Spinner data-icon="inline-start" aria-label={t("saving")} />
              )}
              {equipment
                ? siteChanged
                  ? t("saveAndMove")
                  : tCommon("save")
                : t("addEquipment")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
