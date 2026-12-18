import { useState, type KeyboardEvent } from "react";

import { formatElectronAcceleratorForDisplay, mapKeyToElectronAccelerator } from "@/common/utils/shortcut";
import { StageIcon } from "@/ui/stage/icons";

interface ShortcutRecorderProps {
  value: string;
  isDisabled?: boolean;
  isInvalid?: boolean;
  errorMessage?: string;
  onChange: (value: string) => void;
}

const ShortcutKeyInput = ({ value, onChange, isDisabled, isInvalid, errorMessage }: ShortcutRecorderProps) => {
  const [focused, setFocused] = useState(false);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    event.preventDefault();
    if (event.key === "Backspace" || event.key === "Delete") {
      onChange("");
      return;
    }
    if (event.key === "Escape") {
      event.currentTarget.blur();
      return;
    }
    const shortcut = mapKeyToElectronAccelerator(event);
    if (shortcut) onChange(shortcut);
  };

  return (
    <div>
      <div
        className={`field shortcut-recorder ${focused ? "is-focused" : ""} ${isInvalid ? "is-invalid" : ""} ${
          isDisabled ? "is-disabled" : ""
        }`}
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        aria-label="录制快捷键"
        onClick={event => event.currentTarget.focus()}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={handleKeyDown}
      >
        <span>{formatElectronAcceleratorForDisplay(value) || "未设置"}</span>
        {!isDisabled && value && (
          <button
            type="button"
            aria-label="清除快捷键"
            onClick={event => {
              event.stopPropagation();
              onChange("");
            }}
          >
            <StageIcon name="close" size={14} />
          </button>
        )}
      </div>
      {isInvalid && errorMessage && <span className="field-error">{errorMessage}</span>}
    </div>
  );
};

export default ShortcutKeyInput;
