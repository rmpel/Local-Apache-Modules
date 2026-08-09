# Changelog

## 0.1.1 — 2026-08-09

- New icon: official Apache feather with module on/off toggles, on a light tile color matching the first-party add-on style (`bgColor` in package.json).
- Removed the `slug` field from package.json: clicking the add-on tile made Local open its marketplace detail page, which crashes ("Cannot read properties of undefined (reading 'toString')") for add-ons not published in the marketplace. Without `slug` the tile is inert, like first-party unlisted add-ons.

## 0.1.0 — 2026-08-08

Initial release: per-site Tools panel listing loaded + available Apache
modules, comment/uncomment toggles on conf/apache/modules.conf.hbs with
required/template-managed locks, MPM exclusion, filter box, and a
restart-to-apply bar.
