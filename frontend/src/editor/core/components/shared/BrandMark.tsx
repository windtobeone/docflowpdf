import { Icon } from "@editor/ui/Icon";
import { useBrandName } from "@editor/config/brand";
import "@editor/components/shared/BrandMark.css";

interface BrandMarkProps {
  /** Height of the mark (CSS length). */
  height?: string;
  className?: string;
}

/**
 * The DocFlow folded-document brand mark, rendered inline as an SVG so its
 * theme colours track CSS tokens and its hover/open states stay crisp.
 */
export function BrandMark({ height = "1.6rem", className }: BrandMarkProps) {
  const brandName = useBrandName();
  return (
    <Icon
      name="stirling-mark"
      size={height}
      className={`sui-brandmark${className ? ` ${className}` : ""}`}
      title={brandName}
    />
  );
}
