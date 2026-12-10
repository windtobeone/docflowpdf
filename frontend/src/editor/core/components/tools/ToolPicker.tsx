import React, { useEffect, useMemo, useRef, useState } from "react";
import { Box, Stack } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Button } from "@editor/ui/Button";
import { Icon } from "@editor/ui/Icon";
import {
  SubcategoryId,
  ToolRegistryEntry,
  getSubcategoryLabel,
} from "@editor/data/toolsTaxonomy";
import "@editor/components/tools/toolPicker/ToolPicker.css";
import { useToolSections } from "@editor/hooks/useToolSections";
import type { SubcategoryGroup } from "@editor/hooks/useToolSections";
import { useFavoriteToolItems } from "@editor/hooks/tools/useFavoriteToolItems";
import { useDragAutoScroll } from "@editor/hooks/useDragAutoScroll";
import { buildRecentToolItems } from "@editor/utils/toolOrdering";
import NoToolsFound from "@editor/components/tools/shared/NoToolsFound";
import { renderToolButtons } from "@editor/components/tools/shared/renderToolButtons";
import SubcategoryHeader from "@editor/components/tools/shared/SubcategoryHeader";
import ToolButton from "@editor/components/tools/toolPicker/ToolButton";
import { LazyToolSection } from "@editor/components/tools/toolPicker/LazyToolSection";
import {
  ReorderArrows,
  ReorderableListRow,
  createSubcategoryDragHandlers,
} from "@editor/components/tools/toolPicker/ReorderableListRow";
import {
  useToolWorkflowActions,
  useToolWorkflowData,
} from "@editor/contexts/ToolWorkflowContext";
import { useIsScrolled } from "@editor/hooks/useIsScrolled";
import { ToolId } from "@editor/types/toolId";
import { ToolPickerFooterExtensions } from "@editor/components/tools/toolPicker/ToolPickerFooterExtensions";

interface ToolPickerProps {
  selectedToolKey: string | null;
  onSelect: (id: string) => void;
  filteredTools: Array<{
    item: [ToolId, ToolRegistryEntry];
    matchedText?: string;
  }>;
  isSearching?: boolean;
  /** Compact "resting" view: favourites + recommended only, with a button to expand. */
  compact?: boolean;
  /** Called when the user clicks "View all tools" in compact mode. */
  onShowAllTools?: () => void;
  /** Pinned above the list; gains a rule once rows scroll beneath it. */
  header?: React.ReactNode;
  /** Enables interactive drag-and-drop and arrow reordering of groups and tools. */
  reorderMode?: boolean;
  /** Callback to close reorder mode. */
  onExitReorder?: () => void;
}

const EMPTY_FILTERED_TOOLS: ToolPickerProps["filteredTools"] = [];
const SCROLLABLE_STYLE: React.CSSProperties = {
  flex: 1,
  overflowY: "auto",
  overflowX: "hidden",
  minHeight: 0,
  height: "100%",
  marginTop: -2,
};
const CONTAINER_STYLE: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  background: "var(--c-surface)",
};
const toTitleCase = (s: string) =>
  s.replace(
    /\w\S*/g,
    (txt) => txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase(),
  );

const ToolPicker = ({
  selectedToolKey,
  onSelect,
  filteredTools,
  isSearching = false,
  compact = false,
  onShowAllTools,
  header,
  reorderMode = false,
  onExitReorder,
}: ToolPickerProps) => {
  const { t } = useTranslation();

  const { scrolled, scrollRef } = useIsScrolled();
  // The lazy sections observe against the scroller itself, so they need a
  // stable ref alongside the callback ref that drives the header divider.
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [dragOverSubcategoryIndex, setDragOverSubcategoryIndex] = useState<
    number | null
  >(null);
  const [expandedSubcategories, setExpandedSubcategories] = useState<
    Set<SubcategoryId>
  >(() => new Set());

  // Always start reorder mode with all groups collapsed for quick whole-group dragging.
  useEffect(() => {
    if (!reorderMode) {
      setExpandedSubcategories(new Set());
    }
  }, [reorderMode]);

  const toggleReorderGroupExpanded = (subcategoryId: SubcategoryId) => {
    setExpandedSubcategories((prev) => {
      const next = new Set(prev);
      if (next.has(subcategoryId)) next.delete(subcategoryId);
      else next.add(subcategoryId);
      return next;
    });
  };

  const dragAutoScroll = useDragAutoScroll(
    scrollerRef,
    reorderMode && !isSearching,
  );

  const { sections: visibleSections } = useToolSections(filteredTools);
  const {
    recentTools,
    recentExpanded,
    showRecentTools,
    favoriteTools,
    toolRegistry,
    hasCustomOrdering,
  } = useToolWorkflowData();
  const {
    toggleRecentExpanded,
    setShowRecentTools,
    reorderFavoriteTools,
    reorderSubcategory,
    reorderToolInSubcategory,
    resetToolOrdering,
  } = useToolWorkflowActions();

  const favoriteToolItems = useFavoriteToolItems(favoriteTools, toolRegistry);
  const recentToolItems = useMemo(
    () => buildRecentToolItems(recentTools, toolRegistry, favoriteTools),
    [recentTools, toolRegistry, favoriteTools],
  );

  const allSection = useMemo(
    () => visibleSections.find((s) => s.key === "all"),
    [visibleSections],
  );
  const compactItems = useMemo(() => {
    const items: Array<{ id: ToolId; tool: ToolRegistryEntry }> = [];
    allSection?.subcategories.forEach((sc: SubcategoryGroup) =>
      sc.tools.forEach((toolEntry) => items.push(toolEntry)),
    );
    return items;
  }, [allSection]);
  const orderedSubcategoryIds = useMemo(
    () => allSection?.subcategories.map((sc) => sc.subcategoryId) ?? [],
    [allSection],
  );
  const moveUpLabel = t("toolPanel.reorderMoveUp", "Move up");
  const moveDownLabel = t("toolPanel.reorderMoveDown", "Move down");
  const pinToTopLabel = t("toolPanel.reorderPinTop", "Pin to top");
  const expandGroupLabel = t("toolPanel.reorderExpandGroup", "Expand group");
  const collapseGroupLabel = t(
    "toolPanel.reorderCollapseGroup",
    "Collapse group",
  );
  const showRecentLabel = t("toolPanel.showRecentTools", "Show Recent");
  const hideRecentLabel = t("toolPanel.hideRecentTools", "Hide Recent");

  // Build flat list by subcategory for search mode
  const effectiveFilteredForSearch: ToolPickerProps["filteredTools"] =
    isSearching ? filteredTools : EMPTY_FILTERED_TOOLS;
  const { searchGroups } = useToolSections(effectiveFilteredForSearch);

  return (
    <Box h="100%" style={CONTAINER_STYLE}>
      {header && (
        <div
          className="tool-picker__header"
          data-scrolled={scrolled || undefined}
        >
          {header}
        </div>
      )}
      {reorderMode && !isSearching && (
        <div className="tool-reorder-banner" data-testid="tool-reorder-banner">
          <span>
            {t("toolPanel.reorderHint", "Drag or use arrows to reorder")}
          </span>
          <div className="tool-reorder-banner__actions">
            <Button
              variant="tertiary"
              accent="neutral"
              size="sm"
              onClick={() => setShowRecentTools(!showRecentTools)}
              leftSection={
                <Icon
                  name={showRecentTools ? "eye-off" : "clock"}
                  size="0.75rem"
                />
              }
              data-testid="tool-reorder-toggle-recent"
            >
              {showRecentTools ? hideRecentLabel : showRecentLabel}
            </Button>
            {hasCustomOrdering && (
              <Button
                variant="tertiary"
                accent="neutral"
                size="sm"
                onClick={resetToolOrdering}
                leftSection={<Icon name="rotate-ccw" size="0.75rem" />}
                data-testid="tool-reorder-reset"
              >
                {t("toolPanel.reorderReset", "Reset")}
              </Button>
            )}
            {onExitReorder && (
              <Button
                variant="secondary"
                accent="default"
                size="sm"
                onClick={onExitReorder}
                leftSection={<Icon name="check" size="0.75rem" />}
                data-testid="tool-reorder-done"
              >
                {t("toolPanel.reorderDone", "Done")}
              </Button>
            )}
          </div>
        </div>
      )}
      <Box
        ref={(el: HTMLDivElement | null) => {
          scrollerRef.current = el;
          return scrollRef(el);
        }}
        style={SCROLLABLE_STYLE}
        className="tool-picker-scrollable"
        onDragOver={dragAutoScroll.onDragOver}
        onDragLeave={dragAutoScroll.onDragLeave}
        onDrop={dragAutoScroll.onDrop}
      >
        {isSearching ? (
          <Stack p="sm" gap="xs">
            {searchGroups.length === 0 ? (
              <NoToolsFound />
            ) : (
              searchGroups.map((group) =>
                renderToolButtons(
                  t,
                  group,
                  selectedToolKey,
                  onSelect,
                  true,
                  false,
                  filteredTools,
                  true,
                ),
              )
            )}
          </Stack>
        ) : compact && !reorderMode ? (
          /* Resting state: flat list of pinned + optional recent + top tools. */
          <Box className="tool-picker__compact">
            <SubcategoryHeader
              label={t("toolPanel.toolsHeader", "PDF Tools")}
            />
            {favoriteToolItems.length === 0 &&
            (!showRecentTools || recentToolItems.length === 0) &&
            compactItems.length === 0 ? (
              <NoToolsFound />
            ) : (
              <div className="tool-picker__compact-list">
                {favoriteToolItems.map(({ id, tool }) => (
                  <ToolButton
                    key={`fav-${id}`}
                    id={id}
                    tool={tool}
                    isSelected={selectedToolKey === id}
                    onSelect={onSelect}
                    hasStars
                    showDescription
                  />
                ))}
                {showRecentTools &&
                  recentExpanded &&
                  recentToolItems.map(({ id, tool }) => (
                    <ToolButton
                      key={`recent-${id}`}
                      id={id}
                      tool={tool}
                      isSelected={selectedToolKey === id}
                      onSelect={onSelect}
                      hasStars
                      showDescription
                    />
                  ))}
                {compactItems
                  .filter(
                    ({ id }) =>
                      !favoriteToolItems.some((fav) => fav.id === id) &&
                      !(
                        showRecentTools &&
                        recentExpanded &&
                        recentToolItems.some((rec) => rec.id === id)
                      ),
                  )
                  .slice(0, 8)
                  .map(({ id, tool }) => (
                    <ToolButton
                      key={`compact-${id}`}
                      id={id}
                      tool={tool}
                      isSelected={selectedToolKey === id}
                      onSelect={onSelect}
                      hasStars
                      showDescription
                    />
                  ))}
              </div>
            )}
            {onShowAllTools && (
              <Button
                variant="tertiary"
                size="sm"
                fullWidth
                onClick={onShowAllTools}
                className="tool-picker__view-all"
                aria-label={t("toolPanel.viewAllTools", "View all tools")}
              >
                {t("toolPanel.viewAllTools", "View all tools")}
              </Button>
            )}
          </Box>
        ) : (
          <>
            {/* All-tools view: favourites + recent + recommended + all subcategories. */}
            <Stack px="sm" pb="sm" pt={4} gap="xs">
              {favoriteToolItems.length > 0 && (
                <Box w="100%">
                  <SubcategoryHeader
                    label={t("toolPanel.fullscreen.favorites", "Favourites")}
                  />
                  <div>
                    {favoriteToolItems.map(({ id, tool }, favIndex) => (
                      <ReorderableListRow
                        key={`fav-${id}`}
                        enabled={reorderMode}
                        dragType="favorite"
                        index={favIndex}
                        total={favoriteToolItems.length}
                        onReorder={reorderFavoriteTools}
                        moveUpLabel={moveUpLabel}
                        moveDownLabel={moveDownLabel}
                        pinToTopLabel={pinToTopLabel}
                      >
                        <ToolButton
                          id={id}
                          tool={tool}
                          isSelected={selectedToolKey === id}
                          onSelect={onSelect}
                          hasStars={!reorderMode}
                        />
                      </ReorderableListRow>
                    ))}
                  </div>
                </Box>
              )}
              {!reorderMode && showRecentTools && recentToolItems.length > 0 && (
                <Box w="100%" data-testid="tool-picker-recent">
                  <SubcategoryHeader
                    label={t("toolPanel.fullscreen.recent", "Recent")}
                    leftSlot={
                      <button
                        type="button"
                        className="tool-recent-header-btn"
                        aria-expanded={recentExpanded}
                        aria-label={
                          recentExpanded ? collapseGroupLabel : expandGroupLabel
                        }
                        title={
                          recentExpanded ? collapseGroupLabel : expandGroupLabel
                        }
                        onClick={toggleRecentExpanded}
                        data-testid="tool-picker-recent-toggle"
                      >
                        <Icon
                          name={
                            recentExpanded ? "chevron-down" : "chevron-right"
                          }
                          size="0.85rem"
                        />
                        <span className="tool-reorder-count">
                          ({recentToolItems.length})
                        </span>
                      </button>
                    }
                    rightSlot={
                      <button
                        type="button"
                        className="tool-recent-header-btn"
                        aria-label={hideRecentLabel}
                        title={hideRecentLabel}
                        onClick={() => setShowRecentTools(false)}
                        data-testid="tool-picker-recent-hide"
                      >
                        <Icon name="eye-off" size="0.8rem" />
                      </button>
                    }
                  />
                  {recentExpanded && (
                    <div>
                      {recentToolItems.map(({ id, tool }) => (
                        <ToolButton
                          key={`recent-${id}`}
                          id={id}
                          tool={tool}
                          isSelected={selectedToolKey === id}
                          onSelect={onSelect}
                          hasStars
                        />
                      ))}
                    </div>
                  )}
                </Box>
              )}
              {allSection &&
                allSection.subcategories.map(
                  (sc: SubcategoryGroup, scIndex: number) => {
                    const label = toTitleCase(
                      getSubcategoryLabel(t, sc.subcategoryId),
                    );
                    if (reorderMode) {
                      const currentToolIds = sc.tools.map((item) => item.id);
                      const dragHandlers = createSubcategoryDragHandlers(
                        "subcategory",
                        scIndex,
                        (fromIdx, toIdx) =>
                          reorderSubcategory(
                            orderedSubcategoryIds,
                            fromIdx,
                            toIdx,
                          ),
                        setDragOverSubcategoryIndex,
                      );
                      const isExpanded = expandedSubcategories.has(
                        sc.subcategoryId,
                      );
                      return (
                        <Box
                          key={sc.subcategoryId}
                          w="100%"
                          className={[
                            "tool-reorder-section",
                            dragOverSubcategoryIndex === scIndex
                              ? "tool-reorder-section--over"
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          {...dragHandlers}
                        >
                          <SubcategoryHeader
                            label={label}
                            leftSlot={
                              <>
                                <span className="tool-reorder-grip" aria-hidden>
                                  <Icon name="grip-vertical" size="0.8rem" />
                                </span>
                                <button
                                  type="button"
                                  className="tool-reorder-expand-btn"
                                  aria-expanded={isExpanded}
                                  aria-label={
                                    isExpanded
                                      ? collapseGroupLabel
                                      : expandGroupLabel
                                  }
                                  title={
                                    isExpanded
                                      ? collapseGroupLabel
                                      : expandGroupLabel
                                  }
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    toggleReorderGroupExpanded(
                                      sc.subcategoryId,
                                    );
                                  }}
                                >
                                  <Icon
                                    name={
                                      isExpanded
                                        ? "chevron-down"
                                        : "chevron-right"
                                    }
                                    size="0.85rem"
                                  />
                                </button>
                                <span className="tool-reorder-count">
                                  ({sc.tools.length})
                                </span>
                              </>
                            }
                            rightSlot={
                              <ReorderArrows
                                index={scIndex}
                                total={orderedSubcategoryIds.length}
                                onMove={(fromIdx, toIdx) =>
                                  reorderSubcategory(
                                    orderedSubcategoryIds,
                                    fromIdx,
                                    toIdx,
                                  )
                                }
                                moveUpLabel={moveUpLabel}
                                moveDownLabel={moveDownLabel}
                                pinToTopLabel={pinToTopLabel}
                              />
                            }
                          />
                          {isExpanded && (
                            <div>
                              {sc.tools.map(({ id, tool }, toolIdx) => (
                                <ReorderableListRow
                                  key={id}
                                  enabled={true}
                                  dragType={`tool:${sc.subcategoryId}`}
                                  index={toolIdx}
                                  total={sc.tools.length}
                                  onReorder={(fromIdx, toIdx) =>
                                    reorderToolInSubcategory(
                                      sc.subcategoryId,
                                      currentToolIds,
                                      fromIdx,
                                      toIdx,
                                    )
                                  }
                                  moveUpLabel={moveUpLabel}
                                  moveDownLabel={moveDownLabel}
                                  pinToTopLabel={pinToTopLabel}
                                >
                                  <ToolButton
                                    id={id}
                                    tool={tool}
                                    isSelected={selectedToolKey === id}
                                    onSelect={onSelect}
                                    hasStars={false}
                                  />
                                </ReorderableListRow>
                              ))}
                            </div>
                          )}
                        </Box>
                      );
                    }

                    return (
                      <LazyToolSection
                        key={sc.subcategoryId}
                        estimatedHeight={32 + sc.tools.length * 44}
                        scrollRoot={scrollerRef}
                        label={label}
                      >
                        <Box w="100%">
                          <SubcategoryHeader label={label} />
                          {renderToolButtons(
                            t,
                            sc,
                            selectedToolKey,
                            onSelect,
                            false,
                            false,
                            undefined,
                            true,
                          )}
                        </Box>
                      </LazyToolSection>
                    );
                  },
                )}
            </Stack>

            {!allSection && <NoToolsFound />}

            <div aria-hidden style={{ height: 200 }} />
          </>
        )}
      </Box>
      <ToolPickerFooterExtensions />
    </Box>
  );
};

export default ToolPicker;
