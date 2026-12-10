/**
 * Normalize fullwidth/Chinese IME punctuation and fullwidth digits into their
 * ASCII equivalents without altering cursor length or mid-typing spaces.
 */
export function normalizePageSelectionPunctuation(input: string): string {
  return input
    .replace(/[，、；]/g, ",")
    .replace(/[－—–～~]/g, "-")
    .replace(/＋/g, "+")
    .replace(/[０-９]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0xff10 + 0x30),
    );
}

/**
 * Fully normalize a page-selection string before validation or API submission:
 * converts fullwidth punctuation/digits and removes spaces around separators.
 */
export function normalizePageSelectionInput(input: string): string {
  return normalizePageSelectionPunctuation(input)
    .replace(/\s*,\s*/g, ",")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, "");
}

export const validatePageNumbers = (pageNumbers: string): boolean => {
  if (!pageNumbers.trim()) return false;

  const normalized = normalizePageSelectionInput(pageNumbers);
  const parts = normalized.split(",");

  // Regular expressions for different page number formats
  const allToken = /^all$/i; // Select all pages
  const singlePageRegex = /^[1-9]\d*$/; // Single page: positive integers only (no 0)
  const rangeRegex = /^[1-9]\d*-(?:[1-9]\d*)?$/; // Range: 1-5 or open range 10-
  const mathRegex = /^(?=.*n)[0-9n+\-*/() ]+$/; // Mathematical expressions with n and allowed chars

  return parts.every((part) => {
    if (!part) return false;
    return (
      allToken.test(part) ||
      singlePageRegex.test(part) ||
      rangeRegex.test(part) ||
      mathRegex.test(part)
    );
  });
};
