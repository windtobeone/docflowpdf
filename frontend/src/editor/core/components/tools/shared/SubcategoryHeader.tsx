import React from "react";

interface SubcategoryHeaderProps {
  label: string;
  mt?: string | number;
  mb?: string | number;
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
  className?: string;
}

/** The heading over a group of tools in a tool list, e.g. "Signing". */
export const SubcategoryHeader: React.FC<SubcategoryHeaderProps> = ({
  label,
  mt = 0,
  mb = 0,
  leftSlot,
  rightSlot,
  className,
}) => (
  <div
    className={className}
    style={{
      marginTop: mt,
      marginBottom: mb,
      padding: "0.25rem 0.25rem 0.35rem 0.5rem",
      fontSize: "0.68rem",
      fontWeight: 600,
      textTransform: "uppercase",
      letterSpacing: "0.06em",
      color: "var(--c-text-subtle)",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "0.35rem",
    }}
  >
    <span style={{ display: "flex", alignItems: "center", gap: "0.3rem", minWidth: 0 }}>
      {leftSlot}
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {label}
      </span>
    </span>
    {rightSlot}
  </div>
);

export default SubcategoryHeader;
