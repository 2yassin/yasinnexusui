# NexusUI – QA Notes (2026-12-11)

## Changes in this maintenance pass
- Removed stale canonical and Open Graph URL values pointing to another GitHub Pages owner.
- Preserved custom-item metadata in JSON basket exports, including Iconify and isolation fields.
- Hardened imported HTML URL-attribute filtering and CSS sanitization.
- Added defensive checks for optional editor controls and invalid editor inputs.
- Delayed Blob URL revocation to reduce interrupted downloads.
- Escaped generated standalone document titles and comments; constrained accent colors.

## Validation
- JavaScript syntax checks were run with Node.js after editing.
- Browser interaction, accessibility, and cross-device behavior still require real-browser testing.

## Remaining manual verification
1. Test at 360px, 390px, 768px, 1024px, and 1440px.
2. Test import/export round trips with built-in, custom, SVG, Font Awesome, and Iconify items.
3. Test nested overlays and Escape behavior.
4. Test offline behavior and CDN failure states.
5. Check keyboard focus, labels, reduced motion, and screen-reader behavior.
6. Add the real canonical/social URL after deployment to its final domain.
