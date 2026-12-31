import { describe, expect, it } from 'vitest';
import * as interfaceEntry from '../src';
import * as allCatalogs from '../src/catalogs';
import * as siteEntry from '../src/site';

describe('catalog entries', () => {
  it('exports every catalog from exactly one entry, so pages that never render a site do not ship site texts', () => {
    for (const name of Object.keys(allCatalogs)) {
      const inInterface = name in interfaceEntry;
      const inSite = name in siteEntry;
      expect(inInterface !== inSite, name).toBe(true);
    }
  });
});
