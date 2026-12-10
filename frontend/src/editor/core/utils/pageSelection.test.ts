import { describe, expect, test } from "vitest";
import type { TFunction } from "i18next";
import {
  findFullwidthPageSelectionChars,
  getDebouncedPageNumbersError,
  getPageNumbersError,
  inspectPageNumbers,
  validatePageNumbers,
} from "@editor/utils/pageSelection";

const mockT = ((
  key: string,
  defaultValueOrOptions?: string | Record<string, unknown>,
  options?: Record<string, unknown>,
) => {
  const defaultValue =
    typeof defaultValueOrOptions === "string" ? defaultValueOrOptions : key;
  const vars =
    typeof defaultValueOrOptions === "object" && defaultValueOrOptions !== null
      ? defaultValueOrOptions
      : options;
  if (!vars) return defaultValue;
  return defaultValue.replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? ""));
}) as unknown as TFunction;

describe("findFullwidthPageSelectionChars", () => {
  test("extracts unique fullwidth and Chinese punctuation characters", () => {
    expect(findFullwidthPageSelectionChars("1，3，5－8")).toEqual(["，", "－"]);
    expect(findFullwidthPageSelectionChars("１、２；３～４＋")).toEqual([
      "１",
      "、",
      "２",
      "；",
      "３",
      "～",
      "４",
      "＋",
    ]);
    expect(findFullwidthPageSelectionChars("1,　3")).toEqual(["\u3000"]);
    expect(findFullwidthPageSelectionChars("1, 3, 5-8, all, 2n+1")).toEqual([]);
  });
});

describe("inspectPageNumbers & validatePageNumbers", () => {
  test("diagnoses empty, fullwidth, syntax, and valid inputs", () => {
    expect(inspectPageNumbers("")).toEqual({ valid: false, reason: "empty" });
    expect(inspectPageNumbers("   ")).toEqual({ valid: false, reason: "empty" });

    expect(inspectPageNumbers("1，3，5－8")).toEqual({
      valid: false,
      reason: "fullwidth",
      invalidChars: ["，", "－"],
    });
    expect(inspectPageNumbers("１,2")).toEqual({
      valid: false,
      reason: "fullwidth",
      invalidChars: ["１"],
    });
    expect(inspectPageNumbers("1～4")).toEqual({
      valid: false,
      reason: "fullwidth",
      invalidChars: ["～"],
    });

    expect(inspectPageNumbers("1,")).toEqual({
      valid: false,
      reason: "syntax",
    });
    expect(inspectPageNumbers(",2")).toEqual({
      valid: false,
      reason: "syntax",
    });
    expect(inspectPageNumbers("1--3")).toEqual({
      valid: false,
      reason: "syntax",
    });
    expect(inspectPageNumbers("abc")).toEqual({
      valid: false,
      reason: "syntax",
    });

    expect(inspectPageNumbers("all")).toEqual({ valid: true });
    expect(inspectPageNumbers("1, 3, 5-8")).toEqual({ valid: true });
    expect(inspectPageNumbers("10-")).toEqual({ valid: true });
    expect(inspectPageNumbers("2n+1")).toEqual({ valid: true });
  });

  test("validatePageNumbers rejects Chinese punctuation strictly", () => {
    expect(validatePageNumbers("1,3,5-8")).toBe(true);
    expect(validatePageNumbers("1，3，5－8")).toBe(false);
    expect(validatePageNumbers("１、２；３")).toBe(false);
    expect(validatePageNumbers("1 ～ 4")).toBe(false);
    expect(validatePageNumbers("2n＋1")).toBe(false);
  });
});

describe("getPageNumbersError & getDebouncedPageNumbersError", () => {
  test("reports detected fullwidth characters explicitly", () => {
    const err = getPageNumbersError("1，3－5", mockT);
    expect(err).toContain("， －");
  });

  test("uses generic message when only fullwidth spaces exist", () => {
    const err = getPageNumbersError("1,\u30003", mockT);
    expect(err).toContain("Fullwidth spaces");
  });

  test("supports checkSyntax: false for boolean bulk selection expressions", () => {
    expect(
      getPageNumbersError("1-10 & even", mockT, undefined, {
        checkSyntax: false,
      }),
    ).toBeUndefined();
    expect(
      getPageNumbersError("1-10 & 2，4", mockT, undefined, {
        checkSyntax: false,
      }),
    ).toContain("，");
  });

  test("shows fullwidth immediately and debounces transient syntax errors", () => {
    // Fullwidth punctuation warns immediately even before debounce catches up
    expect(getDebouncedPageNumbersError("1，", "1", mockT)).toContain("，");

    // Transient trailing comma does not flash while debouncedValue differs
    expect(getDebouncedPageNumbersError("1,", "1", mockT)).toBeUndefined();

    // Once debouncedValue matches, syntax error is displayed
    expect(getDebouncedPageNumbersError("1,", "1,", mockT)).toContain(
      "Invalid page number format",
    );

    // Clearing input clears error immediately even if debouncedValue is stale
    expect(getDebouncedPageNumbersError("", "1,", mockT)).toBeUndefined();
  });
});
