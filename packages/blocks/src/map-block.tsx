import type { Locale } from '@marea/i18n';
import { directionsLink, phoneLink } from '@marea/schema/values';
import { Heading } from './heading.tsx';
import { translate } from './labels.ts';
import type { BlockProps } from './types.ts';

function PlaceDrawing() {
  return (
    <svg
      className="mb-place-art"
      viewBox="0 0 320 240"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="mb-place-ground" width="320" height="240" />
      <path
        className="mb-place-water"
        d="M0 188 C60 160 110 214 180 190 S290 160 320 176 V240 H0Z"
      />
      <path className="mb-place-block" d="M24 28h82v54H24zM130 28h64v54h-64zM218 28h78v54h-78z" />
      <path className="mb-place-block" d="M24 106h56v50H24zM104 106h90v50h-90z" />
      <path className="mb-place-street" d="M0 94h320M0 168h320M118 0v240M206 0v240" />
      <path className="mb-place-street" d="M0 36 L320 140" />
      <g className="mb-place-pin" transform="translate(162 62)">
        <path d="M0 52 C-22 26 -30 14 -30 -2 A30 30 0 0 1 30 -2 C30 14 22 26 0 52Z" />
        <circle cx="0" cy="-2" r="11" />
      </g>
    </svg>
  );
}

export function MapBlock({ section, site, lang }: Readonly<BlockProps<'map'> & { lang: Locale }>) {
  const { content, hide, offsets, id } = section;
  const entry = site.apps?.location;
  const place = entry?.enabled && entry.config.sectionId === id ? entry.config : null;
  const directions = place ? directionsLink(place.address) : undefined;
  const tel = place ? phoneLink(place.phone) : undefined;
  const shown = place !== null && (place.address !== '' || place.hours !== '' || tel !== undefined);
  return (
    <div className="mb-stack">
      <Heading content={content} hide={hide} offsets={offsets} />
      {place && shown && !hide.itens ? (
        <div className="mb-items mb-card mb-place" data-style={site.theme.card}>
          <div className="mb-place-info">
            <dl className="mb-place-list">
              {place.address === '' ? null : (
                <div>
                  <dt>{translate(lang, 'map.address')}</dt>
                  <dd>{place.address}</dd>
                </div>
              )}
              {place.hours === '' ? null : (
                <div>
                  <dt>{translate(lang, 'map.hours')}</dt>
                  <dd className="mb-place-hours">{place.hours}</dd>
                </div>
              )}
              {tel === undefined ? null : (
                <div>
                  <dt>{translate(lang, 'map.phone')}</dt>
                  <dd>
                    <a href={tel}>{place.phone}</a>
                  </dd>
                </div>
              )}
            </dl>
            {directions === undefined ? null : (
              <a
                className="mb-button"
                href={directions}
                target="_blank"
                rel="noopener noreferrer"
                data-style={site.theme.button}
                data-size={site.theme.buttonSize}
                data-upper={site.theme.buttonUpper}
                aria-label={translate(lang, 'map.directionsOpen')}
              >
                {translate(lang, 'map.directions')}
              </a>
            )}
          </div>
          <PlaceDrawing />
        </div>
      ) : null}
    </div>
  );
}
