import { useAppConfig } from "@editor/contexts/AppConfigContext";

export const DEFAULT_BRAND_NAME = "DocFlow 文档流";
export const DEFAULT_BRAND_SHORT_NAME = "DocFlow";
export const DEFAULT_BRAND_DESCRIPTION =
  "DocFlow 文档流 — 私有部署、安全高效的 PDF 文档处理工作台。";

/**
 * Resolve runtime `ui.appNameNavbar` if non-empty, otherwise fall back to `DEFAULT_BRAND_NAME`.
 */
export function resolveBrandName(
  configured?: string | null,
  fallback: string = DEFAULT_BRAND_NAME,
): string {
  if (configured == null) return fallback;
  const trimmed = configured.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

/**
 * Return the active brand name from `AppConfigContext` (overridable via `ui.appNameNavbar`).
 */
export function useBrandName(fallback: string = DEFAULT_BRAND_NAME): string {
  const { config } = useAppConfig();
  return resolveBrandName(config?.appNameNavbar, fallback);
}

