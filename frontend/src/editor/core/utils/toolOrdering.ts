import {
  SUBCATEGORY_ORDER,
  SubcategoryId,
  ToolRegistryEntry,
} from "@editor/data/toolsTaxonomy";
import { ToolId } from "@editor/types/toolId";

export const MAX_RECENT_TOOLS = 8;
export const MAX_VISIBLE_RECENT_TOOLS = 6;

/**
 * Move an item inside an array from `fromIndex` to `toIndex`, returning a new array.
 */
export function reorderList<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Merge a persisted custom subcategory order with the default taxonomy order so
 * unknown entries are dropped and any newly added subcategories stay visible.
 */
export function mergeSubcategoryOrder(
  customOrder: readonly SubcategoryId[],
  defaultOrder: readonly SubcategoryId[] = SUBCATEGORY_ORDER,
): SubcategoryId[] {
  const allowed = new Set(defaultOrder);
  const seen = new Set<SubcategoryId>();
  const merged: SubcategoryId[] = [];

  for (const id of customOrder) {
    if (allowed.has(id) && !seen.has(id)) {
      seen.add(id);
      merged.push(id);
    }
  }
  for (const id of defaultOrder) {
    if (!seen.has(id)) {
      seen.add(id);
      merged.push(id);
    }
  }
  return merged;
}

/**
 * Sort tools inside one subcategory using an optional persisted tool-ID order.
 * Tools absent from `customToolIds` preserve their default relative order at the end.
 */
export function sortToolsInSubcategory<T extends { id: ToolId }>(
  tools: readonly T[],
  customToolIds?: readonly ToolId[],
): T[] {
  if (!customToolIds || customToolIds.length === 0) {
    return [...tools];
  }
  const rank = new Map<ToolId, number>();
  customToolIds.forEach((id, idx) => {
    if (!rank.has(id)) rank.set(id, idx);
  });

  return tools
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const ra = rank.get(a.item.id);
      const rb = rank.get(b.item.id);
      if (ra !== undefined && rb !== undefined) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return a.idx - b.idx;
    })
    .map(({ item }) => item);
}

/**
 * Build ready-to-render recent tool items, excluding favorites to avoid duplication.
 */
export function buildRecentToolItems(
  recentTools: readonly ToolId[],
  toolRegistry: Partial<Record<ToolId, ToolRegistryEntry>>,
  favoriteTools: readonly ToolId[] = [],
  limit: number = MAX_VISIBLE_RECENT_TOOLS,
): Array<{ id: ToolId; tool: ToolRegistryEntry }> {
  const favoriteSet = new Set(favoriteTools);
  const items: Array<{ id: ToolId; tool: ToolRegistryEntry }> = [];

  for (const toolId of recentTools) {
    if (favoriteSet.has(toolId)) continue;
    const tool = toolRegistry[toolId];
    if (!tool) continue;
    const ready =
      Boolean(tool.component) ||
      Boolean(tool.link) ||
      toolId === "read" ||
      toolId === "multiTool";
    if (!ready) continue;
    items.push({ id: toolId, tool });
    if (items.length >= limit) break;
  }

  return items;
}

