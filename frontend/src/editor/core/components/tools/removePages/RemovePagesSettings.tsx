import { Stack, TextInput } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import { RemovePagesParameters } from "@editor/hooks/tools/removePages/useRemovePagesParameters";
import { getDebouncedPageNumbersError } from "@editor/utils/pageSelection";

interface RemovePagesSettingsProps {
  parameters: RemovePagesParameters;
  onParameterChange: <K extends keyof RemovePagesParameters>(
    key: K,
    value: RemovePagesParameters[K],
  ) => void;
  disabled?: boolean;
}

const RemovePagesSettings = ({
  parameters,
  onParameterChange,
  disabled = false,
}: RemovePagesSettingsProps) => {
  const { t } = useTranslation();

  const handlePageNumbersChange = (value: string) => {
    // Allow user to type naturally - don't normalize input in real-time
    onParameterChange("pageNumbers", value);
  };
  console.log("Current pageNumbers input:", parameters.pageNumbers, disabled);

  const [debouncedPageNumbers] = useDebouncedValue(
    parameters.pageNumbers || "",
    250,
  );

  const error = getDebouncedPageNumbersError(
    parameters.pageNumbers || "",
    debouncedPageNumbers,
    t,
  );

  return (
    <Stack gap="md">
      <TextInput
        label={t("removePages.pageNumbers.label", "Pages to Remove")}
        value={parameters.pageNumbers || ""}
        onChange={(event) => handlePageNumbersChange(event.currentTarget.value)}
        placeholder={t(
          "removePages.pageNumbers.placeholder",
          "e.g., 1,3,5-8,10",
        )}
        disabled={disabled}
        required
        spellCheck={false}
        autoComplete="off"
        error={error}
      />
    </Stack>
  );
};

export default RemovePagesSettings;
