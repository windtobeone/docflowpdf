import React from "react";
import { useBrandName } from "@editor/config/brand";

interface WordmarkProps extends React.HTMLAttributes<HTMLSpanElement> {
  alt?: string;
  muted?: boolean;
}

export function Wordmark({
  alt,
  muted = false,
  className,
  style,
  ...props
}: WordmarkProps) {
  const brandName = useBrandName();

  return (
    <span
      className={className}
      aria-label={alt || brandName}
      style={{
        display: "inline-flex",
        alignItems: "center",
        fontWeight: 700,
        fontSize: "1.125rem",
        letterSpacing: "-0.02em",
        lineHeight: 1.1,
        whiteSpace: "nowrap",
        color: muted ? "var(--c-text-muted)" : "var(--c-text)",
        userSelect: "none",
        ...style,
      }}
      {...props}
    >
      {brandName}
    </span>
  );
}
