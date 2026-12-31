const stylePartSources = import.meta.glob<string>('../src/styles/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export const orderedPaths = Object.keys(stylePartSources).sort((left, right) =>
  left.localeCompare(right),
);

export const orderedPartTexts = orderedPaths.map((path) => stylePartSources[path]);

export const styles = orderedPartTexts.join('\n');

export const stylePart = (name: string) =>
  orderedPaths
    .filter((path) => path.includes(name))
    .map((path) => stylePartSources[path])
    .join('\n');
