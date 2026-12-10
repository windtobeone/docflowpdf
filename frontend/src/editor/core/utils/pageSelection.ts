import type { TFunction } from "i18next";

export type PageNumberValidationReason = "empty" | "fullwidth" | "syntax";

export interface PageNumberDiagnostics {
  valid: boolean;
  reason?: PageNumberValidationReason;
  invalidChars?: string[];
}

const FULLWIDTH_OR_CJK_PUNCT_REGEX =
  /[，、；：。？！（）【】「」『』《》“”‘’－—–～〜＋＊／＆｜！\u3000\uFF01-\uFF5E]/g;

/**
 * Find fullwidth digits/letters/spaces or Chinese punctuation characters that
 * commonly appear under a Chinese IME and break strict ASCII page selection.
 */
export function findFullwidthPageSelectionChars(input: string): string[] {
  const matches = input.match(FULLWIDTH_OR_CJK_PUNCT_REGEX);
  if (!matches) return [];
  return Array.from(new Set(matches));
}

/**
 * Inspect a page-selection string strictly without silently rewriting input.
 * Distinguishes empty input, Chinese/fullwidth characters, and syntax errors.
 */
export function inspectPageNumbers(pageNumbers: string): PageNumberDiagnostics {
  if (!pageNumbers.trim()) {
    return { valid: false, reason: "empty" };
  }

  const invalidChars = findFullwidthPageSelectionChars(pageNumbers);
  if (invalidChars.length > 0) {
    return { valid: false, reason: "fullwidth", invalidChars };
  }

  // Only ignore ASCII spaces around commas/tokens during syntax validation
  const normalized = pageNumbers.replace(/\s*,\s*/g, ",").replace(/\s+/g, "");
  const parts = normalized.split(",");

  // Regular expressions for different page number formats
  const allToken = /^all$/i; // Select all pages
  const singlePageRegex = /^[1-9]\d*$/; // Single page: positive integers only (no 0)
  const rangeRegex = /^[1-9]\d*-(?:[1-9]\d*)?$/; // Range: 1-5 or open range 10-
  const mathRegex = /^(?=.*n)[0-9n+\-*/() ]+$/; // Mathematical expressions with n and allowed chars

  const valid = parts.every((part) => {
    if (!part) return false;
    return (
      allToken.test(part) ||
      singlePageRegex.test(part) ||
      rangeRegex.test(part) ||
      mathRegex.test(part)
    );
  });

  return valid ? { valid: true } : { valid: false, reason: "syntax" };
}

export const validatePageNumbers = (pageNumbers: string): boolean => {
  return inspectPageNumbers(pageNumbers).valid;
};

/**
 * Build a localized, actionable error message for non-empty invalid input.
 */
export function getPageNumbersError(
  value: string,
  t: TFunction,
  syntaxErrorMessage?: string,
  options?: { checkSyntax?: boolean },
): string | undefined {
  if (!value.trim()) return undefined;

  const diag = inspectPageNumbers(value);
  if (diag.valid) return undefined;

  if (diag.reason === "fullwidth") {
    const visibleChars = (diag.invalidChars ?? [])
      .filter((ch) => ch !== "\u3000")
      .slice(0, 5);
    if (visibleChars.length > 0) {
      return t(
        "pageSelection.error.fullwidth",
        "Fullwidth or non-English characters detected ({{chars}}). Switch to English input and use halfwidth , and -.",
        { chars: visibleChars.join(" ") },
      );
    }
    return t(
      "pageSelection.error.fullwidthGeneric",
      "Fullwidth spaces or non-English characters detected. Switch to English input and use halfwidth , and -.",
    );
  }

  if (options?.checkSyntax === false) {
    return undefined;
  }

  return (
    syntaxErrorMessage ??
    t(
      "removePages.pageNumbers.error",
      "Invalid page number format. Use numbers, ranges (1-5), or mathematical expressions (2n+1)",
    )
  );
}

/**
 * Show fullwidth/Chinese punctuation errors immediately, while debouncing
 * transient syntax errors (such as a trailing comma while still typing).
 */
export function getDebouncedPageNumbersError(
  value: string,
  debouncedValue: string,
  t: TFunction,
  syntaxErrorMessage?: string,
): string | undefined {
  if (!value.trim()) return undefined;
  return (
    getPageNumbersError(value, t, syntaxErrorMessage, {
      checkSyntax: false,
    }) ??
    (debouncedValue === value
      ? getPageNumbersError(debouncedValue, t, syntaxErrorMessage)
      : undefined)
  );
}
