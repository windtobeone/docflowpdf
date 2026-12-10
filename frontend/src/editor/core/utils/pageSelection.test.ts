import { describe, expect, test } from "vitest";
import {
  normalizePageSelectionInput,
  normalizePageSelectionPunctuation,
  validatePageNumbers,
} from "@editor/utils/pageSelection";
import { parseSelection } from "@editor/utils/bulkselection/parseSelection";

describe("normalizePageSelectionPunctuation", () => {
  test("converts Chinese fullwidth separators, dashes, plus, and digits to ASCII", () => {
    expect(normalizePageSelectionPunctuation("1，3，5－8")).toBe("1,3,5-8");
    expect(normalizePageSelectionPunctuation("１、２；３")).toBe("1,2,3");
    expect(normalizePageSelectionPunctuation("1～4")).toBe("1-4");
    expect(normalizePageSelectionPunctuation("2n＋1")).toBe("2n+1");
    expect(normalizePageSelectionPunctuation("1—3–5")).toBe("1-3-5");
  });

  test("preserves spaces while normalizing punctuation", () => {
    expect(normalizePageSelectionPunctuation("１， ３")).toBe("1, 3");
  });
});

describe("normalizePageSelectionInput", () => {
  test("normalizes punctuation and strips whitespace", () => {
    expect(normalizePageSelectionInput(" １， ３， ５－６ ")).toBe("1,3,5-6");
    expect(normalizePageSelectionInput(" 2n ＋ 1 ")).toBe("2n+1");
  });
});

describe("validatePageNumbers", () => {
  test("accepts standard and fullwidth Chinese punctuation inputs", () => {
    expect(validatePageNumbers("all")).toBe(true);
    expect(validatePageNumbers("1,3,5-8")).toBe(true);
    expect(validatePageNumbers("1，3，5－8")).toBe(true);
    expect(validatePageNumbers("１、２；３")).toBe(true);
    expect(validatePageNumbers("1 ～ 4")).toBe(true);
    expect(validatePageNumbers("2n＋1")).toBe(true);
  });

  test("rejects empty, malformed ranges, or invalid tokens", () => {
    expect(validatePageNumbers("")).toBe(false);
    expect(validatePageNumbers("   ")).toBe(false);
    expect(validatePageNumbers("1,")).toBe(false);
    expect(validatePageNumbers(",2")).toBe(false);
    expect(validatePageNumbers("1--3")).toBe(false);
    expect(validatePageNumbers("abc")).toBe(false);
  });
});

describe("parseSelection with fullwidth Chinese punctuation", () => {
  test("parses pages and ranges typed with Chinese IME characters", () => {
    expect(parseSelection("１，３－５", 10)).toEqual([1, 3, 4, 5]);
    expect(parseSelection("2、4；6 ～ 7", 10)).toEqual([2, 4, 6, 7]);
  });
});
