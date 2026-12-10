import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  SUBCATEGORY_ORDER,
  SubcategoryId,
  ToolCategoryId,
  type ToolRegistryEntry,
} from "@editor/data/toolsTaxonomy";
import { ToolId } from "@editor/types/toolId";
import {
  MAX_RECENT_TOOLS,
  buildRecentToolItems,
  mergeSubcategoryOrder,
  reorderList,
  sortToolsInSubcategory,
} from "@editor/utils/toolOrdering";
import {
  DRAG_SCROLL_THRESHOLD_PX,
  computeEdgeScrollDelta,
} from "@editor/hooks/useDragAutoScroll";
import { useToolSections } from "@editor/hooks/useToolSections";
import { useToolHistory } from "@editor/hooks/tools/useUserToolActivity";

const stubComponent = () => null;

function makeToolEntry(
  overrides: Partial<ToolRegistryEntry> = {},
): ToolRegistryEntry {
  return {
    icon: null,
    name: "Stub",
    component: stubComponent,
    description: "Stub tool",
    categoryId: ToolCategoryId.STANDARD_TOOLS,
    subcategoryId: SubcategoryId.GENERAL,
    automationSettings: null,
    ...overrides,
  };
}

describe("toolOrdering helpers", () => {
  it("reorders list items forward and backward without mutating input", () => {
    const original = ["a", "b", "c", "d"];
    expect(reorderList(original, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(reorderList(original, 3, 1)).toEqual(["a", "d", "b", "c"]);
    expect(reorderList(original, -1, 2)).toEqual(original);
    expect(reorderList(original, 1, 1)).toEqual(original);
    expect(original).toEqual(["a", "b", "c", "d"]);
  });

  it("merges custom subcategory order while keeping new defaults and dropping unknowns", () => {
    const merged = mergeSubcategoryOrder([
      SubcategoryId.GENERAL,
      "nonExistent" as SubcategoryId,
      SubcategoryId.SIGNING,
      SubcategoryId.GENERAL,
    ]);
    expect(merged[0]).toBe(SubcategoryId.GENERAL);
    expect(merged[1]).toBe(SubcategoryId.SIGNING);
    expect(merged.length).toBe(SUBCATEGORY_ORDER.length);
    expect(new Set(merged).size).toBe(SUBCATEGORY_ORDER.length);
  });

  it("sorts tools inside a subcategory and appends newly added tools", () => {
    const tools = [
      { id: "split" as ToolId },
      { id: "merge" as ToolId },
      { id: "compress" as ToolId },
      { id: "rotate" as ToolId },
    ];
    const sorted = sortToolsInSubcategory(tools, ["compress", "split"]);
    expect(sorted.map((t) => t.id)).toEqual([
      "compress",
      "split",
      "merge",
      "rotate",
    ]);
  });

  it("builds recent tool items excluding favorites and unready entries", () => {
    const registry: Partial<Record<ToolId, ToolRegistryEntry>> = {
      merge: makeToolEntry(),
      split: makeToolEntry(),
      compress: makeToolEntry({ component: null }),
      read: makeToolEntry({ component: null }),
      rotate: makeToolEntry(),
    };
    const items = buildRecentToolItems(
      ["merge", "compress", "read", "split", "rotate"],
      registry,
      ["merge"],
      2,
    );
    expect(items.map((item) => item.id)).toEqual(["read", "split"]);
  });
});

describe("useToolHistory ordering & recent activity", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("records deduplicated recent tools up to MAX_RECENT_TOOLS", () => {
    const { result } = renderHook(() => useToolHistory());
    const ids: ToolId[] = [
      "merge",
      "split",
      "compress",
      "rotate",
      "ocr",
      "crop",
      "watermark",
      "redact",
      "sign",
      "merge",
    ];
    act(() => {
      ids.forEach((id) => result.current.recordRecentTool(id));
    });
    expect(result.current.recentTools.length).toBe(MAX_RECENT_TOOLS);
    expect(result.current.recentTools[0]).toBe("merge");
    expect(
      result.current.recentTools.filter((id) => id === "merge").length,
    ).toBe(1);
  });

  it("persists favorite, subcategory, and tool reordering and resets cleanly", () => {
    const { result } = renderHook(() => useToolHistory());
    act(() => {
      result.current.toggleFavorite("merge");
      result.current.toggleFavorite("split");
      result.current.reorderFavoriteTools(1, 0);
      result.current.reorderSubcategory(
        [SubcategoryId.AI, SubcategoryId.SIGNING, SubcategoryId.GENERAL],
        2,
        0,
      );
      result.current.reorderToolInSubcategory(
        SubcategoryId.GENERAL,
        ["merge", "split", "compress"],
        2,
        0,
      );
    });

    expect(result.current.favoriteTools).toEqual(["split", "merge"]);
    expect(result.current.hasCustomOrdering).toBe(true);
    expect(result.current.subcategoryOrder[0]).toBe(SubcategoryId.GENERAL);
    expect(result.current.toolOrderBySubcategory[SubcategoryId.GENERAL]).toEqual([
      "compress",
      "merge",
      "split",
    ]);

    act(() => {
      result.current.resetToolOrdering();
    });
    expect(result.current.hasCustomOrdering).toBe(false);
    expect(result.current.subcategoryOrder).toEqual([]);
    expect(result.current.toolOrderBySubcategory).toEqual({});
  });

  it("supports pin-to-top via moving item to index 0", () => {
    const { result } = renderHook(() => useToolHistory());
    act(() => {
      result.current.reorderSubcategory(
        [
          SubcategoryId.AI,
          SubcategoryId.SIGNING,
          SubcategoryId.DOCUMENT_SECURITY,
          SubcategoryId.GENERAL,
        ],
        3,
        0,
      );
    });
    expect(result.current.subcategoryOrder[0]).toBe(SubcategoryId.GENERAL);
  });

  it("keeps Recent collapsed by default and persists toggle/visibility state", () => {
    const { result } = renderHook(() => useToolHistory());
    expect(result.current.recentExpanded).toBe(false);
    expect(result.current.showRecentTools).toBe(true);

    act(() => {
      result.current.toggleRecentExpanded();
      result.current.setShowRecentTools(false);
    });
    expect(result.current.recentExpanded).toBe(true);
    expect(result.current.showRecentTools).toBe(false);
    expect(localStorage.getItem("stirlingpdf.recentExpanded")).toBe("true");
    expect(localStorage.getItem("stirlingpdf.showRecentTools")).toBe("false");
  });
});

describe("useToolSections merges recommended tools into all subcategories", () => {
  it("places RECOMMENDED_TOOLS items into their regular subcategory under all", () => {
    const filtered = [
      {
        item: [
          "merge" as ToolId,
          makeToolEntry({
            categoryId: ToolCategoryId.RECOMMENDED_TOOLS,
            subcategoryId: SubcategoryId.GENERAL,
          }),
        ] as [ToolId, ToolRegistryEntry],
      },
      {
        item: [
          "split" as ToolId,
          makeToolEntry({
            categoryId: ToolCategoryId.STANDARD_TOOLS,
            subcategoryId: SubcategoryId.GENERAL,
          }),
        ] as [ToolId, ToolRegistryEntry],
      },
    ];

    const { result } = renderHook(() => useToolSections(filtered));
    const allSection = result.current.sections.find((s) => s.key === "all");
    const generalGroup = allSection?.subcategories.find(
      (sc) => sc.subcategoryId === SubcategoryId.GENERAL,
    );
    expect(generalGroup?.tools.map((t) => t.id)).toEqual(["merge", "split"]);
  });

  it("hides DEVELOPER_TOOLS tools from sections and searchGroups", () => {
    const filtered = [
      {
        item: [
          "showJS" as ToolId,
          makeToolEntry({
            categoryId: ToolCategoryId.ADVANCED_TOOLS,
            subcategoryId: SubcategoryId.DEVELOPER_TOOLS,
          }),
        ] as [ToolId, ToolRegistryEntry],
      },
      {
        item: [
          "devApi" as ToolId,
          makeToolEntry({
            categoryId: ToolCategoryId.ADVANCED_TOOLS,
            subcategoryId: SubcategoryId.DEVELOPER_TOOLS,
          }),
        ] as [ToolId, ToolRegistryEntry],
      },
      {
        item: [
          "split" as ToolId,
          makeToolEntry({
            categoryId: ToolCategoryId.STANDARD_TOOLS,
            subcategoryId: SubcategoryId.GENERAL,
          }),
        ] as [ToolId, ToolRegistryEntry],
      },
    ];

    const { result } = renderHook(() => useToolSections(filtered, "api"));
    const allSection = result.current.sections.find((s) => s.key === "all");
    expect(
      allSection?.subcategories.map((sc) => sc.subcategoryId),
    ).toEqual([SubcategoryId.GENERAL]);
    expect(
      result.current.searchGroups.map((sc) => sc.subcategoryId),
    ).toEqual([SubcategoryId.GENERAL]);
  });
});

describe("computeEdgeScrollDelta", () => {
  it("scrolls up near top edge, down near bottom edge, and stays idle in middle", () => {
    const top = 100;
    const bottom = 600;
    expect(computeEdgeScrollDelta(105, top, bottom)).toBeLessThan(0);
    expect(computeEdgeScrollDelta(595, top, bottom)).toBeGreaterThan(0);
    expect(
      computeEdgeScrollDelta(100 + DRAG_SCROLL_THRESHOLD_PX + 20, top, bottom),
    ).toBe(0);
    expect(computeEdgeScrollDelta(50, top, bottom)).toBe(0);
  });
});

