import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BackgroundPreview, ImageRoot } from '../src/index.ts';
import { site } from './fixtures.ts';

const theme = { ...site.theme, pageBg: '#FFFFFF', accent: '#0E6E78', accent2: '#FF7A3D' };
const draw = (background: Parameters<typeof BackgroundPreview>[0]['background'], framed = true) =>
  renderToStaticMarkup(<BackgroundPreview background={background} theme={theme} framed={framed} />);

describe('background preview', () => {
  it('shows the page colour for the theme background', () => {
    expect(draw({ type: 'tema' })).toContain('background:#FFFFFF');
  });

  it('shows the picked colour and the gradient with the site colours', () => {
    expect(draw({ type: 'cor', color: '#0E6E78' })).toContain('background:#0E6E78');
    expect(draw({ type: 'degrade', from: '#0E6E78', to: '#FF7A3D', angle: 135 })).toContain(
      'linear-gradient(135deg,#0E6E78,',
    );
  });

  it('draws each effect in the accent colour over the page colour', () => {
    expect(draw({ type: 'efeito', pattern: 'pontos' })).toContain(
      'radial-gradient(#0E6E78FF 1.2px,transparent 1.4px) 0 0/7px 7px,#FFFFFF',
    );
    expect(draw({ type: 'efeito', pattern: 'holofote' })).toContain('#0E6E7888');
  });

  it('shows the uploaded image under its overlay from the image root', () => {
    const photo = {
      type: 'imagem' as const,
      imageKey: 'sites/a/img/photo12345.webp',
      effect: 'zoom' as const,
      overlay: 45 as const,
    };
    expect(draw(photo)).toContain(
      'linear-gradient(rgba(0,0,0,0.45),rgba(0,0,0,0.45)),url(&quot;/_img/photo12345.webp&quot;) center/cover no-repeat,#1B1A1F',
    );
    const editor = renderToStaticMarkup(
      <ImageRoot value="/editar/s1/imagens/">
        <BackgroundPreview background={photo} theme={theme} />
      </ImageRoot>,
    );
    expect(editor).toContain('/editar/s1/imagens/photo12345.webp');
  });

  it('measures like the mockup tiles', () => {
    expect(draw({ type: 'tema' })).toContain('height:34px;border-radius:7px;border:1px solid');
    const flat = draw({ type: 'efeito', pattern: 'grade' }, false);
    expect(flat).toContain('height:30px;border-radius:7px');
    expect(flat).not.toContain('border:');
  });
});
