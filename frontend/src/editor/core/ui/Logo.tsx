import type { CSSProperties } from "react";
import { Icon } from "@editor/ui/Icon";
import { useBrandName } from "@editor/config/brand";
// The mark takes its fills from the brand mark CSS tokens.
import "@editor/components/shared/BrandMark.css";
import "@editor/ui/Logo.css";

/** iconOnly = mark; textOnly = brand wordmark; iconAndText = both. */
export type LogoVariant = "iconOnly" | "iconAndText" | "textOnly";

interface LogoProps {
  variant?: LogoVariant;
  /** Layout for iconAndText: mark left of text, or stacked above it. */
  orientation?: "horizontal" | "vertical";
  /** Height of the mark (CSS length). */
  iconHeight?: string;
  /** Font size / height of the wordmark (CSS length). */
  textHeight?: string;
  /** Gap between mark and wordmark. */
  gap?: string;
  className?: string;
  style?: CSSProperties;
  alt?: string;
}

/**
 * Shared brand lockup used across editor + processor. The mark uses brand SVG
 * tokens while the wordmark renders the configured brand name dynamically.
 */
export function Logo({
  variant = "iconAndText",
  orientation = "horizontal",
  iconHeight = "1.75rem",
  textHeight = "1rem",
  gap = "0.5rem",
  className,
  style,
  alt,
}: LogoProps) {
  const brandName = useBrandName();
  const resolvedAlt = alt ?? brandName;
  const showIcon = variant === "iconOnly" || variant === "iconAndText";
  const showText = variant === "textOnly" || variant === "iconAndText";

  const cls = [
    "sui-logo",
    orientation === "vertical" ? "sui-logo--vertical" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  // Layout set inline so a consumer's className can't restack the lockup.
  const layoutStyle: CSSProperties = {
    display: orientation === "vertical" ? "flex" : "inline-flex",
    flexDirection: orientation === "vertical" ? "column" : "row",
    alignItems: "center",
    gap,
  };

  return (
    <span className={cls} style={{ ...layoutStyle, ...style }}>
      {showIcon && (
        <Icon
          name="stirling-mark"
          className="sui-logo__mark"
          size={iconHeight}
          title={showText ? undefined : resolvedAlt}
        />
      )}
      {showText && (
        <span
          className="sui-logo__wordmark-text"
          style={{ fontSize: textHeight }}
          aria-label={resolvedAlt}
        >
          {brandName}
        </span>
      )}
    </span>
  );
}
