import { describe, expect, test } from "vitest";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  DEFAULT_BRAND_NAME,
  resolveBrandName,
  useBrandName,
} from "@editor/config/brand";
import { AppConfigProvider } from "@editor/contexts/AppConfigContext";
import { PreferencesProvider } from "@editor/contexts/PreferencesContext";
import { TestQueryProvider } from "@editor/tests/utils/TestQueryProvider";

describe("brand configuration", () => {
  test("resolveBrandName uses DEFAULT_BRAND_NAME when empty or unset", () => {
    expect(resolveBrandName(undefined)).toBe(DEFAULT_BRAND_NAME);
    expect(resolveBrandName(null)).toBe(DEFAULT_BRAND_NAME);
    expect(resolveBrandName("")).toBe(DEFAULT_BRAND_NAME);
    expect(resolveBrandName("   ")).toBe(DEFAULT_BRAND_NAME);
  });

  test("resolveBrandName returns trimmed custom appNameNavbar", () => {
    expect(resolveBrandName("  企业 PDF 平台  ")).toBe("企业 PDF 平台");
  });

  test("useBrandName reacts to AppConfigContext appNameNavbar", () => {
    const wrapperWithDefault = ({ children }: { children: ReactNode }) => (
      <TestQueryProvider>
        <PreferencesProvider>
          <AppConfigProvider
            bootstrapMode="non-blocking"
            autoFetch={false}
            initialConfig={{ enableLogin: false }}
          >
            {children}
          </AppConfigProvider>
        </PreferencesProvider>
      </TestQueryProvider>
    );

    const wrapperWithCustom = ({ children }: { children: ReactNode }) => (
      <TestQueryProvider>
        <PreferencesProvider>
          <AppConfigProvider
            bootstrapMode="non-blocking"
            autoFetch={false}
            initialConfig={{ enableLogin: false, appNameNavbar: "Acme Docs" }}
          >
            {children}
          </AppConfigProvider>
        </PreferencesProvider>
      </TestQueryProvider>
    );

    const { result: defaultRes } = renderHook(() => useBrandName(), {
      wrapper: wrapperWithDefault,
    });
    expect(defaultRes.current).toBe("DocFlow 文档流");

    const { result: customRes } = renderHook(() => useBrandName(), {
      wrapper: wrapperWithCustom,
    });
    expect(customRes.current).toBe("Acme Docs");
  });
});

