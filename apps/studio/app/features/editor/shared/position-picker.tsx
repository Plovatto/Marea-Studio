import { Segmented } from '@marea/ui';

interface PositionPickerProps<Position extends string, Config extends { position: Position }> {
  label: string;
  config: Config;
  positions: readonly Position[];
  labelOf: (position: Position) => string;
  onConfig: (config: Config) => void;
}

export function PositionPicker<Position extends string, Config extends { position: Position }>({
  label,
  config,
  positions,
  labelOf,
  onConfig,
}: Readonly<PositionPickerProps<Position, Config>>) {
  return (
    <Segmented
      label={label}
      showLabel
      value={config.position}
      options={positions.map((value) => ({ value, label: labelOf(value) }))}
      onChange={(position) => {
        onConfig({ ...config, position });
      }}
    />
  );
}
