interface RadioInputProps<Value extends string> {
  name: string;
  value: Value;
  selected: string;
  disabled?: boolean;
  onChange: (value: Value) => void;
}

export function RadioInput<Value extends string>({
  name,
  value,
  selected,
  disabled = false,
  onChange,
}: Readonly<RadioInputProps<Value>>) {
  return (
    <input
      type="radio"
      className="sr-only"
      name={name}
      value={value}
      checked={value === selected}
      disabled={disabled}
      onChange={() => {
        onChange(value);
      }}
    />
  );
}
