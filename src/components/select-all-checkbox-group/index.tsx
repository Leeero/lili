import { StageIcon } from "@/ui/stage/icons";

interface SelectAllCheckboxGroupProps {
  groupName: string;
  groupKeys: string[];
  selectedKeys: string[];
  onSelectionChange: (keys: string[]) => void;
  disabled?: boolean;
  items: Array<{ value: string; label: string }>;
}

const SelectAllCheckboxGroup = ({
  groupName,
  groupKeys,
  selectedKeys,
  onSelectionChange,
  disabled = false,
  items,
}: SelectAllCheckboxGroupProps) => {
  const all = groupKeys.length > 0 && selectedKeys.length === groupKeys.length;
  const inert = disabled || !groupKeys.length;

  const toggle = (value: string, checked: boolean) => {
    onSelectionChange(checked ? [...selectedKeys, value] : selectedKeys.filter(key => key !== value));
  };

  const row = (key: string, label: string, checked: boolean, onChange: (next: boolean) => void) => (
    <button
      key={key}
      type="button"
      className="fav-item"
      role="checkbox"
      aria-checked={checked}
      disabled={inert}
      onClick={() => onChange(!checked)}
    >
      <span className="box">
        <StageIcon name="check" size={12} />
      </span>
      <span className="n">{label}</span>
    </button>
  );

  return (
    <div className="check-list" role="group" aria-label={`${groupName}显示项`}>
      {row("select-all", "全选", all, next => onSelectionChange(next ? groupKeys : []))}
      {items.map(item =>
        row(item.value, item.label, selectedKeys.includes(item.value), next => toggle(item.value, next)),
      )}
    </div>
  );
};

export default SelectAllCheckboxGroup;
