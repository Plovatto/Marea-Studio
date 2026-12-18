# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Fixed

- The editor no longer scrolls sideways: the page grid stays as wide as the window instead of growing to the preview frame; the side panels keep their chosen width while the canvas has room for the whole preview frame and a scrollbar, and otherwise give way (the left panel keeps its width first, down to their minimums) so the canvas keeps at least 426 px; the panel width separators report, step and drag from the drawn width; the preview frame stays reachable from its left edge when it is wider than the canvas; the settings tab strip has the mockup's thin scrollbar; and option groups in the Appearance tab no longer cut off their chip rows or long font pair names.
- Long site names, section names and e-mail addresses wrap instead of widening the site list and the section list.
- Published pages no longer scroll sideways when the top menu is wider than the screen: menus that fit look as before; otherwise the links row scrolls inside its own box (thin scrollbar on wide screens) while the logo, button and social icons stay visible, in the centred layout the logo stays centred, link focus rings are no longer cut by that row, and on phones a text brand shrinks with an ellipsis (image logos keep their size). Anything still wider than the menu is clipped at its edge as a last resort.
- The daily cap of 90 sign-in e-mails now resets at 00:00 UTC instead of rolling over 24 hours, so at most 90 leave per UTC day.
- Published pages migrate the stored document before rendering and inline the validated copy; unknown schema versions answer the error page.
- Publishing refuses an oversized body by its declared length before reading it.
- Site ids in editor, draft and publish routes are validated and unknown ones answer 404.
- A draft or publication can no longer reference an image stored under another site.

### Added

- Animated (Maré) section background, as in the mockup: 19 ready looks, 10 kinds of motion, the brand colors, 4 speeds, 4 mouse reactions and, under "More options", drawing size, intensity, distortion, shine, grain texture and 3D depth sliders, splash on click, follow the scroll and a new drawing, plus the darkening overlay. Every option is a closed control that stores validated values; nothing accepts code. Published pages draw it with `@plovatto/marea-animations` (WebGL), loaded only on pages that use it; visitors who ask for less motion get a still frame, and without WebGL the section keeps its plain color. Text is checked at 4.5:1 against the base color, every color of the look and white (the library's highlights), all under the overlay: when the picked overlay is too light, the page darkens to the next level that passes (at most 65 %) and the editor says so. A site can have up to 3 animated sections, since browsers keep only a limited number of WebGL drawings; the editor turns the tile off with the reason at the limit.
- Animations per part, as in the mockup: a section's Animation tab (also reached with Animate in the floating bar of a part) picks how the title, texts, items, buttons or image enter (14 entrances), the speed, what happens after they appear (7 loops), the hover effect of items, buttons and image, the easing, duration, wait and item sequence, five ready combinations for the whole section, replay and "use in all sections". Appearance > Corners and rhythm sets the animation rhythm (Calm, Normal, Lively). Animations are stored as values from closed lists, drawn with CSS only (the tilt and magnetic hovers follow the pointer through two CSS variables), start when the section scrolls into view, move only transform, opacity, filter and clip-path, and stop entirely under reduced motion. New sections start with the mockup's default entrances; sites saved before keep no animation.
- Image uploads: section backgrounds can use an uploaded photo (still, slow zoom or fixed on scroll, with a darkening overlay of none, a little, medium or a lot) and the top menu can show an image logo, with the brand name as its text alternative. The browser shrinks the image (1920 px for backgrounds, 512 px for logos) and re-encodes it as WebP, JPEG or PNG before sending; the server checks the real format from the bytes (PNG, JPEG or WebP only), at most 1 MB and 2048 px per side, stores it under the site with an unguessable name, and allows 40 images and 20 MB per site, 30 accepted uploads per hour and 100 per day per account. Images used neither by the draft nor by the published page are deleted after a day when a site is full. Published pages load images from their own address (`/_img/<name>`) with a long browser and edge cache.
- Owners can change a site's address from the site list, once every 30 days. The old address leads visitors to the new one for 30 days (a temporary redirect that expires with the reservation) and then becomes free; taking back the previous address does not count as a change. Needs a sign-in under 15 minutes old; each change uses 2 of the daily address writes and an account can make at most 5 address changes per UTC day; a refused change spends neither. A failed host write answers a retryable error and a repeat finishes it, rewriting only what is still wrong, without counting as a change. An hourly job repairs the host mapping of every address still on hold, so an old address always ends with an expiry. Deleting a site also removes the redirect of its old address.
- Click-to-edit in the editor canvas, as in the mockup: clicking a part of a section selects it (dashed outline) and opens its tab in the side panel. Title, text and label edit in place (double click, a second click, Enter or F2) as plain text, with the same rules as the side panel, one undo step per field, Esc to cancel, blur to commit, and no action while an input method is composing. A floating bar offers Edit (or Texts for buttons) and Remove from page, which shows a notice and can be undone or reversed with the Show buttons in the Texts tab. Keyboard and screen reader operation (Alt+F10 reaches the bar), announcements and hints in 12 languages.
- Parts taken off a section can be brought back from the Texts tab ("Parts removed from this section").
- The editor canvas redraws only the sections that changed while typing.
- Owners can delete a site from the editor by typing its name or address: the draft, versions, published copy, stored images and host mapping are removed in a safe, retryable order, and the address stays reserved for 15 days (unpublishing keeps it). Needs a sign-in under 15 minutes old; at most 20 deletions per account per day.
- Section settings open in tabs (texts, items, background) with the same header as the top menu panel. The Background tab picks a plain, colour, gradient or effect background from tiles drawn with the site's own colours; the effect is one of five drawings (dots, grid, stripes, grain, spotlight) that need no image and no script, and every text on it keeps 4.5:1 against the page colour blended with the strongest ink of the drawing.
- `ChoiceGrid` gains a `fill` look, a reselect callback and an option suffix, used to turn a picked background back into the plain one.
- Selecting "Menu do topo" in the editor opens a settings panel that edits the whole top menu from five tabs (texts, links, look, logo and notice bar): brand, button and link texts and targets chosen from the existing sections, link order within the limit, layout, style, height, link style, phone mode, sticky bar, social profile links, logo type, icon, size and font, and the notice bar with its colour, marquee and closable options. Every field is validated, undoable as one step and announced for screen readers.
- The published page and the editor canvas draw the top menu like the mockup, over the first section: brand or logo, links to sections, button, social links, layouts, styles, sizes, link styles, sticky bar, a pausable marquee, closable announcement bar and a mobile menu, all without script. The first section clears the menu and the menu colours follow the first section of each device, the logo size is independent of the menu size, and closing the announcement frees its space also without `:has()` support.
- Editor layout as in the mockup: tool rail with a closable left panel, resizable left and settings panels (drag, keyboard, double click to reset), a light and dark interface theme that applies to the whole app, and a Desktop, Tablet and Phone preview that keeps each device width and scales it to fit, panel subtitles and a tool hint, all in 12 languages.
- The Appearance tab follows the mockup: collapsible groups (ready styles, colors, letters, buttons, cards, corners) that remember what was open, tiles and segmented controls with the measured sizes, color swatches with a live preview and free-color tiles, the font catalog as a grid with category chips and ready-made font pairs, and real title size, weight and capitals controls that change the page and undo one step at a time.
- Editor layout as in the mockup: tool rail with a closable left panel, resizable left and settings panels (drag, keyboard, double click to reset), a light and dark interface theme that applies to the whole app, and a Desktop, Tablet and Phone preview that keeps each device width and scales it to fit, panel subtitles and a tool hint, all in 12 languages.
- The Appearance tab follows the mockup: collapsible groups (ready styles, colors, letters, buttons, cards, corners) that remember what was open, tiles and segmented controls with the measured sizes, color swatches with a live preview and free-color tiles, the font catalog as a grid with category chips and ready-made font pairs, and real title size, weight and capitals controls that change the page and undo one step at a time.
- Owners can unpublish a site from the editor after confirming: it goes back to draft, the public address answers the translated 404 and stays reserved, and publishing again brings it back. Needs a sign-in under 15 minutes old.
- The published page and the editor canvas draw the top menu like the mockup, over the first section: brand or logo, links to sections, button, social links, layouts, styles, sizes, link styles, sticky bar, a pausable marquee, closable announcement bar and a mobile menu, all without script. The first section clears the menu and the menu colours follow the first section of each device, the logo size is independent of the menu size, and closing the announcement frees its space also without `:has()` support.
- A site can be renamed from the site list with a keyboard-friendly inline form; only the name changes, never the address or the page content.
- Nine ready styles in the Appearance tab change colors, fonts, heading weight, button, card and corners in one click and one undo step.
- Button style, card style and corners are picked from visual catalogs in the Appearance tab, each option drawn with the site's own colors and fonts.
- End-to-end test in CI (`pnpm e2e`, Playwright): sign in with an e-mail code, create a site, edit a title, change and undo a color, publish and open the site at `<slug>.localhost`; deploys wait for it.
- Published sites open at `<slug>.plovatto.dev`: head tags and content in one response, strict headers, a translated 404 for unknown or unpublished addresses, and republications visible within a minute.
- Publishing from the editor: saves first, keeps a version in R2 and overwrites the published copy without writing KV, once every 30 s and 30 times a day per site, with at least one visible section.
- A new site maps its address to its id in KV, under a daily cap for the whole account (`KV_DAILY_WRITE_LIMIT`, default 800).
- A Worker with a bad configuration now says which variables are wrong, without their values.
- Deployment from CI on every merge to `main`: D1 migrations, then both Workers on their `plovatto.dev` routes (the studio at `marea-studio.plovatto.dev`), then a smoke test with automatic rollback.
- Monorepo with pnpm workspaces and Turborepo.
- Site list on the studio home: create a site from a name and an address, with live availability, default texts in the owner's language and a limit of 3 sites per account.
- Appearance tab in the editor: page, accent and second colors, heading and text fonts, button style, size, capitals and arrow, and corners, with undo, redo and autosave.
- Font catalog with 103 self-hosted fonts (OFL-1.1 and Apache-2.0): search, category filter, keyboard navigation, previews loaded on demand, and a warning and publish block for fonts that lack the letters of a Polish or Turkish site.
- Self-hosted fonts, loaded on demand; `blocks` builds the CSS of only the two a site uses and names the file to preload.
- `blocks` package: every text on a site reaches 4.5:1, deriving darker or lighter shades of the chosen colors when needed.
- Editor side panel to edit the texts, plans and questions of the selected section, and to add, remove and reorder items.
- Site editor with live preview: add, reorder (buttons, Alt+Arrow or drag), hide, rename and remove sections, undo and redo, and autosave that stops instead of overwriting another tab.
- Strict TypeScript base config, ESLint (type-aware, SonarJS) and Prettier.
- CI on GitHub Actions: format, lint, typecheck, test and build.
- Code health checks in CI: dead code (`knip`), copied code (`jscpd`) and architecture rules (`dependency-cruiser`).
- `studio` and `sites` Workers with React Router, D1, R2 and KV bindings, validated env and a `/_health` route.
- `worker-kit` package with the Worker code shared by both apps and the CPU budget test helper.
- `schema` package: site JSON v1 with strict validation, the version check runner and an example site.
- `db` package: sites, slugs, drafts and versions on D1 with owner-scoped repositories, slug change rules and the first migration.
- `section.offsets` stores the position of each movable part as integer pixels from -2000 to 2000.
- `i18n` package: typed UI catalogs with per-catalog locales, a translator that falls back to pt-BR, the first published-site text in 6 locales and `i18n:check` in CI.
- A test that keeps the visual editor out of the published sites bundle.
- An architecture rule that lets only the studio editor adapter import Puck.
- Interface languages: the 12 locales in every catalog and in the site language list, detection from the browser, a selector on the sign-in and home pages, the choice saved in `user.locale`, `<html lang>` and CJK system font fallbacks.
- Errors are stable codes translated by the interface in the visitor's language; sign-in and code errors use them.
- Sign in with Google or a 6-digit e-mail code, with 30-day sessions, route access guards, send limits behind Cloudflare Turnstile and security headers on every response.
- `http` package: the single outbound client with a host allow-list.
- `email` package: Resend sender, local dev sender and the login code e-mail in 6 locales.
- `blocks` package: renders the hero and final call sections of a site with its theme, button and card styles, backgrounds and dividers.
- `blocks` package: renders the benefits and how it works sections with their variants.
- `blocks` package: renders the pricing section, with prices formatted in the reader's locale, and the FAQ section.
- `ui` package: Marea brand tokens with a dark theme that follows the system, self-hosted Fraunces and Figtree, logo, favicon and the button, field, select and color controls, applied to the `studio` sign-in and home pages.

### Fixed

- The `studio` pages now load their JavaScript in the browser, and client code type-checks against the DOM.
- Published sites render again under `pnpm dev`; they stayed blank because the React refresh preamble was missing.
- The sign-in check (Turnstile) no longer disappears when its script loads before the page is interactive.
- The sign-in and home pages show their texts in the visitor's language instead of always pt-BR.
