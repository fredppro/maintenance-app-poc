"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Reorderable,
  ReorderableHandle,
  ReorderableItem,
} from "@/components/ui/reorderable";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { ChecklistItemSurface } from "./checklist-item-surface";

const MAX_CHECKLIST_ITEMS = 100;

export type ChecklistDefinitionDraft = {
  id: string;
  title: string;
};

export function ChecklistTemplateEditor({
  value,
  onChange,
  canAdd = true,
}: {
  value: ChecklistDefinitionDraft[];
  onChange: (items: ChecklistDefinitionDraft[]) => void;
  canAdd?: boolean;
}) {
  const t = useTranslations("Grid");
  const reduceMotion = useReducedMotion();
  const inputRefs = useRef(new Map<string, HTMLInputElement>());
  const focusId = useRef<string | null>(null);
  const nextId = useRef(0);

  useEffect(() => {
    if (!focusId.current) return;
    inputRefs.current.get(focusId.current)?.focus();
    focusId.current = null;
  }, [value]);

  const addItem = (index = value.length - 1) => {
    if (value.length >= MAX_CHECKLIST_ITEMS) return;
    const nextIndex = index + 1;
    const nextItems = [...value];
    const id = `checklist-draft-${nextId.current++}`;
    nextItems.splice(nextIndex, 0, { id, title: "" });
    focusId.current = id;
    onChange(nextItems);
  };

  const updateItem = (id: string, title: string) => {
    onChange(value.map((item) => (item.id === id ? { ...item, title } : item)));
  };

  const removeItem = (id: string) => {
    const index = value.findIndex((item) => item.id === id);
    const nextItems = value.filter((item) => item.id !== id);
    focusId.current = nextItems[Math.min(index, nextItems.length - 1)]?.id ?? null;
    inputRefs.current.delete(id);
    onChange(nextItems);
  };

  const reorderItems = (ids: string[]) => {
    const byId = new Map(value.map((item) => [item.id, item]));
    onChange(ids.flatMap((id) => {
      const item = byId.get(id);
      return item ? [item] : [];
    }));
  };

  return (
    <div className="flex flex-col gap-3">
      {value.length > 0 ? (
        <Reorderable
          enabled={value.length > 1}
          items={value.map((item) => item.id)}
          getItemLabel={(id) => {
            const index = value.findIndex((item) => item.id === id);
            return t("checklistItemLabel", { number: index + 1 });
          }}
          onReorder={reorderItems}
        >
          <ul aria-label={t("pointChecklist")} className="flex flex-col gap-2">
            <AnimatePresence initial={false}>
              {value.map((item, index) => (
                <ReorderableItem key={item.id} id={item.id}>
                  <li className="overflow-hidden">
                    <motion.div
                      layout={!reduceMotion}
                      initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      transition={{ duration: reduceMotion ? 0.1 : 0.18, ease: "easeOut" }}
                      className="overflow-hidden"
                    >
                      <ChecklistItemSurface>
                        <ReorderableHandle
                          aria-label={t("reorderChecklistItem", { number: index + 1 })}
                        />
                        <Input
                          ref={(element) => {
                            if (element) inputRefs.current.set(item.id, element);
                            else inputRefs.current.delete(item.id);
                          }}
                          value={item.title}
                          onChange={(event) => updateItem(item.id, event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              if (canAdd && item.title.trim()) addItem(index);
                            }
                          }}
                          placeholder={t("checklistItemPlaceholder")}
                          aria-label={t("checklistItemLabel", { number: index + 1 })}
                          maxLength={300}
                          controlSize="sm"
                          variant="inline"
                          className="bg-muted/40 hover:bg-muted/60 focus-visible:bg-background active:bg-background"
                        />
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          aria-label={t("removeChecklistItem", { number: index + 1 })}
                          onClick={() => removeItem(item.id)}
                        >
                          <Trash2 />
                        </Button>
                      </ChecklistItemSurface>
                    </motion.div>
                  </li>
                </ReorderableItem>
              ))}
            </AnimatePresence>
          </ul>
        </Reorderable>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t("checklistEditorHint")}
        </p>
      )}
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="self-start"
        disabled={!canAdd || value.length >= MAX_CHECKLIST_ITEMS}
        onClick={() => addItem()}
      >
        <Plus data-icon="inline-start" />
        {t("addChecklistItem")}
      </Button>
    </div>
  );
}
