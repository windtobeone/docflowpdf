import { useState, useEffect, useCallback } from "react";
import { SubcategoryId } from "@editor/data/toolsTaxonomy";
import { ToolId } from "@editor/types/toolId";
import {
  MAX_RECENT_TOOLS,
  mergeSubcategoryOrder,
  reorderList,
} from "@editor/utils/toolOrdering";

const RECENT_TOOLS_KEY = "stirlingpdf.recentTools";
const RECENT_EXPANDED_KEY = "stirlingpdf.recentExpanded";
const SHOW_RECENT_TOOLS_KEY = "stirlingpdf.showRecentTools";
const FAVORITE_TOOLS_KEY = "stirlingpdf.favoriteTools";
const SUBCATEGORY_ORDER_KEY = "stirlingpdf.subcategoryOrder";
const TOOL_ORDER_BY_SUBCATEGORY_KEY = "stirlingpdf.toolOrderBySubcategory";

export type ToolOrderBySubcategory = Partial<Record<SubcategoryId, ToolId[]>>;

function readJsonStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") {
    return fallback;
  }
  const raw = window.localStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key: string, value: unknown): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function useToolHistory() {
  const [recentTools, setRecentTools] = useState<ToolId[]>([]);
  const [recentExpanded, setRecentExpanded] = useState<boolean>(false);
  const [showRecentTools, setShowRecentToolsState] = useState<boolean>(true);
  const [favoriteTools, setFavoriteTools] = useState<ToolId[]>([]);
  const [subcategoryOrder, setSubcategoryOrder] = useState<SubcategoryId[]>([]);
  const [toolOrderBySubcategory, setToolOrderBySubcategory] =
    useState<ToolOrderBySubcategory>({});

  // Load persisted activity & custom ordering on mount
  useEffect(() => {
    const recent = readJsonStorage<ToolId[]>(RECENT_TOOLS_KEY, []);
    if (Array.isArray(recent)) setRecentTools(recent);

    const expanded = readJsonStorage<boolean>(RECENT_EXPANDED_KEY, false);
    if (typeof expanded === "boolean") setRecentExpanded(expanded);

    const showRecent = readJsonStorage<boolean>(SHOW_RECENT_TOOLS_KEY, true);
    if (typeof showRecent === "boolean") setShowRecentToolsState(showRecent);

    const favorites = readJsonStorage<ToolId[]>(FAVORITE_TOOLS_KEY, []);
    if (Array.isArray(favorites)) setFavoriteTools(favorites);

    const subOrder = readJsonStorage<SubcategoryId[]>(SUBCATEGORY_ORDER_KEY, []);
    if (Array.isArray(subOrder)) setSubcategoryOrder(subOrder);

    const toolOrders = readJsonStorage<ToolOrderBySubcategory>(
      TOOL_ORDER_BY_SUBCATEGORY_KEY,
      {},
    );
    if (toolOrders && typeof toolOrders === "object") {
      setToolOrderBySubcategory(toolOrders);
    }
  }, []);

  const toggleRecentExpanded = useCallback(() => {
    setRecentExpanded((prev) => {
      const next = !prev;
      writeJsonStorage(RECENT_EXPANDED_KEY, next);
      return next;
    });
  }, []);

  const setShowRecentTools = useCallback((show: boolean) => {
    setShowRecentToolsState(show);
    writeJsonStorage(SHOW_RECENT_TOOLS_KEY, show);
  }, []);

  // Record a recently used tool at the front (deduplicated, capped)
  const recordRecentTool = useCallback((toolId: ToolId) => {
    if (typeof window === "undefined") return;
    setRecentTools((prev) => {
      const updated = [
        toolId,
        ...prev.filter((id) => id !== toolId),
      ].slice(0, MAX_RECENT_TOOLS);
      writeJsonStorage(RECENT_TOOLS_KEY, updated);
      return updated;
    });
  }, []);

  // Toggle favorite status
  const toggleFavorite = useCallback((toolId: ToolId) => {
    if (typeof window === "undefined") {
      return;
    }

    setFavoriteTools((prev) => {
      const isFav = prev.includes(toolId);
      const updated = isFav
        ? prev.filter((id) => id !== toolId)
        : [...prev, toolId];
      writeJsonStorage(FAVORITE_TOOLS_KEY, updated);
      return updated;
    });
  }, []);

  // Reorder favorite tools
  const reorderFavoriteTools = useCallback(
    (fromIndex: number, toIndex: number) => {
      setFavoriteTools((prev) => {
        const updated = reorderList(prev, fromIndex, toIndex);
        writeJsonStorage(FAVORITE_TOOLS_KEY, updated);
        return updated;
      });
    },
    [],
  );

  // Reorder subcategories using the currently displayed order as the baseline
  const reorderSubcategory = useCallback(
    (
      currentSubcategories: readonly SubcategoryId[],
      fromIndex: number,
      toIndex: number,
    ) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= currentSubcategories.length ||
        toIndex >= currentSubcategories.length
      ) {
        return;
      }
      const movedId = currentSubcategories[fromIndex];
      const targetId = currentSubcategories[toIndex];
      setSubcategoryOrder((prev) => {
        const fullOrder = mergeSubcategoryOrder(prev);
        const fullFrom = fullOrder.indexOf(movedId);
        const fullTo = fullOrder.indexOf(targetId);
        if (fullFrom === -1 || fullTo === -1) return prev;
        const updated = reorderList(fullOrder, fullFrom, fullTo);
        writeJsonStorage(SUBCATEGORY_ORDER_KEY, updated);
        return updated;
      });
    },
    [],
  );

  // Reorder tools inside one subcategory using its current visible tool list as baseline
  const reorderToolInSubcategory = useCallback(
    (
      subcategoryId: SubcategoryId,
      currentToolIds: readonly ToolId[],
      fromIndex: number,
      toIndex: number,
    ) => {
      const reordered = reorderList(currentToolIds, fromIndex, toIndex);
      setToolOrderBySubcategory((prev) => {
        const updated: ToolOrderBySubcategory = {
          ...prev,
          [subcategoryId]: reordered,
        };
        writeJsonStorage(TOOL_ORDER_BY_SUBCATEGORY_KEY, updated);
        return updated;
      });
    },
    [],
  );

  // Restore default subcategory and per-subcategory tool order
  const resetToolOrdering = useCallback(() => {
    setSubcategoryOrder([]);
    setToolOrderBySubcategory({});
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(SUBCATEGORY_ORDER_KEY);
      window.localStorage.removeItem(TOOL_ORDER_BY_SUBCATEGORY_KEY);
    }
  }, []);

  // Check if a tool is favorited
  const isFavorite = useCallback(
    (toolId: ToolId): boolean => {
      return favoriteTools.includes(toolId);
    },
    [favoriteTools],
  );

  const hasCustomOrdering =
    subcategoryOrder.length > 0 ||
    Object.keys(toolOrderBySubcategory).length > 0;

  return {
    recentTools,
    recentExpanded,
    showRecentTools,
    favoriteTools,
    subcategoryOrder,
    toolOrderBySubcategory,
    hasCustomOrdering,
    recordRecentTool,
    toggleRecentExpanded,
    setShowRecentTools,
    toggleFavorite,
    reorderFavoriteTools,
    reorderSubcategory,
    reorderToolInSubcategory,
    resetToolOrdering,
    isFavorite,
  };
}
