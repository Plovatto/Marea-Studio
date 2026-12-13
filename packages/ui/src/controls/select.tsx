import { inputStyle, Labeled } from './labeled.tsx';

interface SelectProps<Value extends string> {
  label: string;
  options: readonly { readonly value: Value; readonly label: string }[];
  value: NoInfer<Value>;
  onChange: (value: Value) => void;
}

export function Select<Value extends string>({
  label,
  options,
  value,
  onChange,
}: Readonly<SelectProps<Value>>) {
  return (
    <Labeled label={label}>
      {(control) => (
        <select
          {...control}
          className={inputStyle}
          value={value}
          onChange={(event) => {
            const chosen = options.find((option) => option.value === event.target.value);
            if (chosen) onChange(chosen.value);
          }}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Labeled>
  );
}
