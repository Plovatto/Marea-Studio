const HIDDEN = /[^\P{Cf}\p{Join_Control}]/gu;

export const modelText = (label: string, value: string) => ({
  text: `${label}: ${value.replaceAll(HIDDEN, '')}`,
});
