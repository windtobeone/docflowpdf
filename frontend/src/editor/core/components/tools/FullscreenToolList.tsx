import { useMemo } from "react";
import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import {
  ToolRegistryEntry,
  getSubcategoryLabel,
  getSubcategoryColor,
  getSubcategoryIcon,
} from "@editor/data/toolsTaxonomy";
import { ToolId } from "@editor/types/toolId";
import { useToolSections } from "@editor/hooks/useToolSections";
import NoToolsFound from "@editor/components/tools/shared/NoToolsFound";
import { useToolWorkflow } from "@editor/contexts/ToolWorkflowContext";
import { Icon } from "@editor/ui/Icon";
import Badge from "@editor/components/shared/Badge";
import "@editor/components/tools/ToolPanel.css";
import DetailedToolItem from "@editor/components/tools/fullscreen/DetailedToolItem";
import CompactToolItem from "@editor/components/tools/fullscreen/CompactToolItem";
import { useFavoriteToolItems } from "@editor/hooks/tools/useFavoriteToolItems";
import { buildRecentToolItems } from "@editor/utils/toolOrdering";

interface FullscreenToolListProps {
  filteredTools: Array<{
    item: [ToolId, ToolRegistryEntry];
    matchedText?: string;
  }>;
  searchQuery: string;
  showDescriptions: boolean;
  selectedToolKey: string | null;
  matchedTextMap: Map<string, string>;
  onSelect: (id: ToolId) => void;
}

const FullscreenToolList = ({
  filteredTools,
  searchQuery,
  showDescriptions,
  selectedToolKey,
  matchedTextMap: _matchedTextMap,
  onSelect,
}: FullscreenToolListProps) => {
  const { t } = useTranslation();
  const {
    toolRegistry,
    favoriteTools,
    recentTools,
    recentExpanded,
    showRecentTools,
    toggleRecentExpanded,
  } = useToolWorkflow();

  const { sections, searchGroups } = useToolSections(
    filteredTools,
    searchQuery,
  );

  const tooltipPortalTarget =
    typeof document !== "undefined" ? document.body : undefined;

  const favoriteToolItems = useFavoriteToolItems(favoriteTools, toolRegistry);
  const recentToolItems = useMemo(
    () => buildRecentToolItems(recentTools, toolRegistry, favoriteTools),
    [recentTools, toolRegistry, favoriteTools],
  );

  // Show favorites / recent section only when not searching
  const showRecentFavorites =
    searchQuery.trim().length === 0 &&
    (favoriteToolItems.length > 0 ||
      (showRecentTools && recentToolItems.length > 0));

  const subcategoryGroups = useMemo(() => {
    if (searchQuery.trim().length > 0) {
      return searchGroups;
    }
    const allSection = sections.find((section) => section.key === "all");
    return allSection ? allSection.subcategories : [];
  }, [searchGroups, sections, searchQuery]);

  if (subcategoryGroups.length === 0 && !showRecentFavorites) {
    return (
      <div className="tool-panel__fullscreen-empty">
        <NoToolsFound />
        <Text size="sm" c="dimmed">
          {t(
            "toolPanel.fullscreen.noResults",
            "Try adjusting your search or toggle descriptions to find what you need.",
          )}
        </Text>
      </div>
    );
  }

  const containerClass = showDescriptions
    ? "tool-panel__fullscreen-groups tool-panel__fullscreen-groups--detailed"
    : "tool-panel__fullscreen-groups tool-panel__fullscreen-groups--compact";

  // Helper function to render a tool item
  const renderToolItem = (id: ToolId, tool: ToolRegistryEntry) => {
    const isSelected = selectedToolKey === id;

    const handleClick = () => {
      if (!tool.component && !tool.link && id !== "read" && id !== "multiTool")
        return;
      if (tool.link) {
        window.open(tool.link, "_blank", "noopener,noreferrer");
        return;
      }
      onSelect(id);
    };

    if (showDescriptions) {
      return (
        <DetailedToolItem
          key={id}
          id={id}
          tool={tool}
          isSelected={isSelected}
          onClick={handleClick}
        />
      );
    }

    return (
      <CompactToolItem
        key={id}
        id={id}
        tool={tool}
        isSelected={isSelected}
        onClick={handleClick}
        tooltipPortalTarget={tooltipPortalTarget}
      />
    );
  };

  return (
    <div className={containerClass}>
      {showRecentFavorites && (
        <>
          {favoriteToolItems.length > 0 && (
            <section
              className="tool-panel__fullscreen-group tool-panel__fullscreen-group--special"
              style={{
                borderColor: "var(--fullscreen-border-favorites)",
              }}
            >
              <header className="tool-panel__fullscreen-section-header">
                <div className="tool-panel__fullscreen-section-title">
                  <span
                    className="tool-panel__fullscreen-section-icon"
                    style={{
                      color: "var(--special-color-favorites)",
                    }}
                    aria-hidden
                  >
                    <Icon name="star" filled />
                  </span>
                  <Text size="sm" fw={600} tt="uppercase" lts={0.5} c="dimmed">
                    {t("toolPanel.fullscreen.favorites", "Favourites")}
                  </Text>
                </div>
                <Badge
                  size="sm"
                  variant="colored"
                  color="var(--special-color-favorites)"
                >
                  {favoriteToolItems.length}
                </Badge>
              </header>
              {showDescriptions ? (
                <div className="tool-panel__fullscreen-grid tool-panel__fullscreen-grid--detailed">
                  {favoriteToolItems.map(
                    (item) => item && renderToolItem(item.id, item.tool),
                  )}
                </div>
              ) : (
                <div className="tool-panel__fullscreen-list">
                  {favoriteToolItems.map(
                    (item) => item && renderToolItem(item.id, item.tool),
                  )}
                </div>
              )}
            </section>
          )}

          {showRecentTools && recentToolItems.length > 0 && (
            <section
              className="tool-panel__fullscreen-group tool-panel__fullscreen-group--special"
              style={{
                borderColor: "var(--c-border-subtle)",
              }}
            >
              <header
                className="tool-panel__fullscreen-section-header"
                style={{ cursor: "pointer" }}
                onClick={toggleRecentExpanded}
              >
                <div className="tool-panel__fullscreen-section-title">
                  <span
                    className="tool-panel__fullscreen-section-icon"
                    style={{
                      color: "var(--c-text-muted)",
                    }}
                    aria-hidden
                  >
                    <Icon
                      name={recentExpanded ? "chevron-down" : "chevron-right"}
                    />
                  </span>
                  <Text size="sm" fw={600} tt="uppercase" lts={0.5} c="dimmed">
                    {t("toolPanel.fullscreen.recent", "Recent")}
                  </Text>
                </div>
                <Badge size="sm" variant="default">
                  {recentToolItems.length}
                </Badge>
              </header>
              {recentExpanded &&
                (showDescriptions ? (
                  <div className="tool-panel__fullscreen-grid tool-panel__fullscreen-grid--detailed">
                    {recentToolItems.map(
                      (item) => item && renderToolItem(item.id, item.tool),
                    )}
                  </div>
                ) : (
                  <div className="tool-panel__fullscreen-list">
                    {recentToolItems.map(
                      (item) => item && renderToolItem(item.id, item.tool),
                    )}
                  </div>
                ))}
            </section>
          )}
        </>
      )}

      {subcategoryGroups.map(({ subcategoryId, tools }) => {
        const categoryColor = getSubcategoryColor(subcategoryId);

        return (
          <section
            key={subcategoryId}
            className={`tool-panel__fullscreen-group ${showDescriptions ? "tool-panel__fullscreen-group--detailed" : "tool-panel__fullscreen-group--compact"}`}
            style={{
              borderColor: `color-mix(in srgb, ${categoryColor} 25%, var(--fullscreen-border-subtle-65))`,
            }}
          >
            <header className="tool-panel__fullscreen-section-header">
              <div className="tool-panel__fullscreen-section-title">
                <span
                  className="tool-panel__fullscreen-section-icon"
                  style={{
                    color: categoryColor,
                  }}
                  aria-hidden
                >
                  {getSubcategoryIcon(subcategoryId)}
                </span>
                <Text
                  size="sm"
                  fw={600}
                  tt="uppercase"
                  lts={0.5}
                  style={{
                    color: categoryColor,
                  }}
                >
                  {getSubcategoryLabel(t, subcategoryId)}
                </Text>
              </div>
              <Badge size="sm" variant="colored" color={categoryColor}>
                {tools.length}
              </Badge>
            </header>

            {showDescriptions ? (
              <div className="tool-panel__fullscreen-grid tool-panel__fullscreen-grid--detailed">
                {tools.map(({ id, tool }) => renderToolItem(id, tool))}
              </div>
            ) : (
              <div className="tool-panel__fullscreen-list">
                {tools.map(({ id, tool }) => renderToolItem(id, tool))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
};

export default FullscreenToolList;
