import { useId } from 'react';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  shown: string;
  onChange: (value: number) => void;
  onCommit: () => void;
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  shown,
  onChange,
  onCommit,
}: Readonly<SliderProps>) {
  const id = useId();
  return (
    <div className="flex flex-col gap-[5px]">
      <div className="flex justify-between text-xs">
        <label htmlFor={id} className="text-xs font-semibold text-text-2">
          {label}
        </label>
        <span aria-hidden="true" className="text-muted tabular-nums">
          {shown}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={shown}
        onChange={(event) => {
          onChange(Number(event.target.value));
        }}
        onPointerUp={onCommit}
        onKeyUp={onCommit}
        className="m-0 w-full accent-action"
      />
    </div>
  );
}
