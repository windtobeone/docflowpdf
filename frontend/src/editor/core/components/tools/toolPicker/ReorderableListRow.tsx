import React, { useState } from "react";
import { ActionIcon } from "@editor/ui/ActionIcon";
import { Icon } from "@editor/ui/Icon";

// Tracks the active drag across dragenter/dragover where browsers hide dataTransfer payloads.
let activeDrag: { dragType: string; index: number } | null = null;

interface ReorderArrowsProps {
  index: number;
  total: number;
  onMove: (fromIndex: number, toIndex: number) => void;
  moveUpLabel: string;
  moveDownLabel: string;
  pinToTopLabel: string;
}

export const ReorderArrows: React.FC<ReorderArrowsProps> = ({
  index,
  total,
  onMove,
  moveUpLabel,
  moveDownLabel,
  pinToTopLabel,
}) => (
  <span
    className="tool-reorder-arrows"
    onClick={(e) => {
      e.preventDefault();
      e.stopPropagation();
    }}
  >
    <ActionIcon
      variant="quiet"
      accent="neutral"
      size="sm"
      disabled={index <= 0}
      aria-label={pinToTopLabel}
      title={pinToTopLabel}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (index > 0) onMove(index, 0);
      }}
    >
      <Icon name="pin" size="0.8rem" />
    </ActionIcon>
    <ActionIcon
      variant="quiet"
      accent="neutral"
      size="sm"
      disabled={index <= 0}
      aria-label={moveUpLabel}
      title={moveUpLabel}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (index > 0) onMove(index, index - 1);
      }}
    >
      <Icon name="chevron-up" size="0.85rem" />
    </ActionIcon>
    <ActionIcon
      variant="quiet"
      accent="neutral"
      size="sm"
      disabled={index >= total - 1}
      aria-label={moveDownLabel}
      title={moveDownLabel}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (index < total - 1) onMove(index, index + 1);
      }}
    >
      <Icon name="chevron-down" size="0.85rem" />
    </ActionIcon>
  </span>
);

interface ReorderableListRowProps {
  enabled: boolean;
  dragType: string;
  index: number;
  total: number;
  onReorder: (fromIndex: number, toIndex: number) => void;
  moveUpLabel: string;
  moveDownLabel: string;
  pinToTopLabel: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Wraps a tool row or group item with HTML5 drag-and-drop and up/down/pin
 * controls when reorder mode is active.
 */
export const ReorderableListRow: React.FC<ReorderableListRowProps> = ({
  enabled,
  dragType,
  index,
  total,
  onReorder,
  moveUpLabel,
  moveDownLabel,
  pinToTopLabel,
  className,
  children,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);

  if (!enabled) {
    return <>{children}</>;
  }

  return (
    <div
      draggable
      className={["tool-reorder-row", isDragOver ? "tool-reorder-row--over" : "", className]
        .filter(Boolean)
        .join(" ")}
      onDragStart={(e) => {
        e.stopPropagation();
        activeDrag = { dragType, index };
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData(
          "text/plain",
          JSON.stringify({ dragType, index }),
        );
      }}
      onDragOver={(e) => {
        if (!activeDrag || activeDrag.dragType !== dragType) return;
        e.preventDefault();
        // Let dragover bubble to the scroll container for edge auto-scroll.
        e.dataTransfer.dropEffect = "move";
        if (activeDrag.index !== index && !isDragOver) {
          setIsDragOver(true);
        }
      }}
      onDragLeave={() => {
        if (isDragOver) setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragOver(false);
        const drag = activeDrag;
        activeDrag = null;
        if (drag && drag.dragType === dragType && drag.index !== index) {
          onReorder(drag.index, index);
        }
      }}
      onDragEnd={() => {
        activeDrag = null;
        setIsDragOver(false);
      }}
    >
      <span className="tool-reorder-grip" aria-hidden>
        <Icon name="grip-vertical" size="0.85rem" />
      </span>
      <div
        className="tool-reorder-content"
        onClickCapture={(e) => {
          // In reorder mode, prevent accidental navigation into a tool view.
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        {children}
      </div>
      <ReorderArrows
        index={index}
        total={total}
        onMove={onReorder}
        moveUpLabel={moveUpLabel}
        moveDownLabel={moveDownLabel}
        pinToTopLabel={pinToTopLabel}
      />
    </div>
  );
};

export function createSubcategoryDragHandlers(
  dragType: string,
  index: number,
  onReorder: (fromIndex: number, toIndex: number) => void,
  setDragOverIndex: (idx: number | null) => void,
) {
  return {
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.stopPropagation();
      activeDrag = { dragType, index };
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", JSON.stringify({ dragType, index }));
    },
    onDragOver: (e: React.DragEvent) => {
      if (!activeDrag || activeDrag.dragType !== dragType) return;
      e.preventDefault();
      // Let dragover bubble to the scroll container for edge auto-scroll.
      e.dataTransfer.dropEffect = "move";
      if (activeDrag.index !== index) {
        setDragOverIndex(index);
      }
    },
    onDragLeave: () => {
      setDragOverIndex(null);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOverIndex(null);
      const drag = activeDrag;
      activeDrag = null;
      if (drag && drag.dragType === dragType && drag.index !== index) {
        onReorder(drag.index, index);
      }
    },
    onDragEnd: () => {
      activeDrag = null;
      setDragOverIndex(null);
    },
  };
}
