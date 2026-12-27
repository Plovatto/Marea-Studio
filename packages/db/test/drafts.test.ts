import { sectionSchema, siteSchema } from '@marea/schema';
import { migrate } from '@marea/schema/migrations';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readDraft, saveDraft, saveValidDraft } from '../src/index.ts';
import { ana, bia, exec, site, useSite } from './setup.ts';

const current = useSite('loja');

const edited = (brand: string) => ({ ...site, nav: { ...site.nav, brand } });

describe('draft save', () => {
  it('saves with the current rev and reads it back', async () => {
    await expect(saveDraft(ana(), current.id, edited('Nova'), 1)).resolves.toEqual({ rev: 2 });
    await expect(readDraft(ana(), current.id)).resolves.toMatchObject({
      rev: 2,
      site: { nav: { brand: 'Nova' } },
    });
  });

  it('rejects a stale rev with the current one', async () => {
    await saveDraft(ana(), current.id, edited('Nova'), 1);
    await expect(saveDraft(ana(), current.id, edited('Outra'), 1)).rejects.toMatchObject({
      code: 'CONFLICT',
      currentRev: 2,
    });
  });

  it('succeeds once when the same save is retried', async () => {
    const results = await Promise.all([
      saveDraft(ana(), current.id, edited('Nova'), 1),
      saveDraft(ana(), current.id, edited('Nova'), 1),
    ]);
    expect(results).toEqual([{ rev: 2 }, { rev: 2 }]);
  });

  it.each([0, 1.5])('rejects rev %s', async (rev) => {
    await expect(saveDraft(ana(), current.id, site, rev)).rejects.toThrow();
  });

  it('rejects an invalid site', async () => {
    await expect(saveDraft(ana(), current.id, edited(''), 1)).rejects.toMatchObject({
      code: 'INVALID',
    });
  });

  const imageOf = (siteId: string) => `sites/${siteId}/img/abcdefghij12.webp`;
  const imageLogo = (siteId: string) => ({
    ...site.nav.logo,
    icon: undefined,
    type: 'imagem' as const,
    imageKey: imageOf(siteId),
  });
  const imageSections = (siteId: string) =>
    site.sections.map((section, index) =>
      index === 0
        ? {
            ...section,
            background: {
              type: 'imagem' as const,
              imageKey: imageOf(siteId),
              effect: 'parada' as const,
              overlay: 45 as const,
            },
          }
        : section,
    );
  const testimonialSections = (siteId: string) => [
    ...site.sections,
    sectionSchema.parse({
      id: 'photosec01',
      type: 'testimonials',
      name: 'Testimonials',
      hidden: false,
      showOn: 'todos',
      variant: 'cards',
      padding: 'm',
      align: 'center',
      divider: 'none',
      content: {},
      items: [{ id: 'testimon01', text: 'Great', author: 'Ana', photo: imageOf(siteId) }],
      hide: {},
      offsets: {},
      partStyles: {},
      background: { type: 'tema' },
      animation: {},
      free: [],
    }),
  ];
  const freeImageSections = (siteId: string) =>
    site.sections.map((section, index) =>
      index === 0
        ? {
            ...section,
            free: [
              {
                id: 'freeimg001',
                kind: 'imagem' as const,
                x: 0,
                y: 0,
                w: 260,
                rot: 0,
                z: 1,
                opacity: 100 as const,
                image: { key: imageOf(siteId), alt: '' },
                corners: 'suave' as const,
                frame: 'nenhuma' as const,
              },
            ],
          }
        : section,
    );
  const withImages = (siteId: string) => ({
    ...site,
    meta: { ...site.meta, ogImage: imageOf(siteId), favicon: imageOf(siteId) },
    nav: {
      ...site.nav,
      logo: imageLogo(siteId),
    },
    sections: imageSections(siteId),
  });

  it('keeps the images that belong to the same site', async () => {
    await expect(saveDraft(ana(), current.id, withImages(current.id), 1)).resolves.toEqual({
      rev: 2,
    });
    await expect(
      saveDraft(ana(), current.id, { ...site, sections: freeImageSections(current.id) }, 2),
    ).resolves.toEqual({ rev: 3 });
    await expect(
      saveDraft(ana(), current.id, { ...site, sections: testimonialSections(current.id) }, 3),
    ).resolves.toEqual({ rev: 4 });
  });

  it('refuses an image key under another site prefix', async () => {
    const foreign = '0190b1c2-d3e4-7f50-8a6b-7c8d9e0f1a2b';

    for (const changed of [
      { ...site, meta: { ...site.meta, ogImage: imageOf(foreign) } },
      { ...site, meta: { ...site.meta, favicon: imageOf(foreign) } },
      { ...site, nav: { ...site.nav, logo: imageLogo(foreign) } },
      { ...site, sections: imageSections(foreign) },
      { ...site, sections: freeImageSections(foreign) },
      { ...site, sections: testimonialSections(foreign) },
    ]) {
      await expect(saveDraft(ana(), current.id, changed, 1)).rejects.toMatchObject({
        code: 'FOREIGN_IMAGE',
      });
    }
    await expect(readDraft(ana(), current.id)).resolves.toMatchObject({ rev: 1 });
  });

  it('does not save the draft of another owner', async () => {
    await expect(saveDraft(bia(), current.id, site, 1)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(readDraft(ana(), current.id)).resolves.toMatchObject({ rev: 1 });
  });

  it('rejects oversize or broken JSON in the database', async () => {
    const huge = JSON.stringify({ text: 'é'.repeat(131072) });
    await expect(exec('update site_drafts set json = ?', huge)).rejects.toThrow(/CHECK/);
    await expect(exec("update site_drafts set json = '{'")).rejects.toThrow(/CHECK|JSON/i);
  });

  describe('validation work', () => {
    const foreignImage = '0190b1c2-d3e4-7f50-8a6b-7c8d9e0f1a2b';
    const foreignKey = `sites/${foreignImage}/img/abcdefghij12.webp`;

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('validates once when it saves an unvalidated site', async () => {
      const parsing = vi.spyOn(siteSchema, 'safeParse');

      await saveDraft(ana(), current.id, edited('Nova'), 1);

      expect(parsing).toHaveBeenCalledTimes(1);
    });

    it('does not validate again a site that migrate already validated', async () => {
      const valid = migrate(edited('Nova'));
      const parsing = vi.spyOn(siteSchema, 'safeParse');

      await expect(saveValidDraft(ana(), current.id, valid, 1)).resolves.toEqual({ rev: 2 });

      expect(parsing).not.toHaveBeenCalled();
      await expect(readDraft(ana(), current.id)).resolves.toMatchObject({
        site: { nav: { brand: 'Nova' } },
      });
    });

    it('still refuses an image of another site on a validated site', async () => {
      const valid = migrate({ ...site, meta: { ...site.meta, ogImage: foreignKey } });

      await expect(saveValidDraft(ana(), current.id, valid, 1)).rejects.toMatchObject({
        code: 'FOREIGN_IMAGE',
      });
      await expect(readDraft(ana(), current.id)).resolves.toMatchObject({ rev: 1 });
    });

    it('still refuses a stale rev, a bad rev and the draft of another owner', async () => {
      const valid = migrate(edited('Nova'));
      await saveValidDraft(ana(), current.id, valid, 1);

      await expect(saveValidDraft(ana(), current.id, valid, 1)).resolves.toEqual({ rev: 2 });
      await expect(
        saveValidDraft(ana(), current.id, migrate(edited('Outra')), 1),
      ).rejects.toMatchObject({ code: 'CONFLICT', currentRev: 2 });
      await expect(saveValidDraft(ana(), current.id, valid, 0)).rejects.toThrow();
      await expect(saveValidDraft(bia(), current.id, valid, 2)).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
    });
  });
});
