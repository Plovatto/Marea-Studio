type FormTextKey = 'permissionLegend' | 'showName' | 'hideName';

export const testimonialFormTextFrom = (read: (key: FormTextKey) => string): string =>
  [read('permissionLegend'), read('showName'), read('hideName')].join('\n');
