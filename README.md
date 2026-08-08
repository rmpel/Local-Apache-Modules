# Apache Modules for Local

## Disclaimer first

This addon is coded with great assistance of Claude Fable 5; if you don't like
using AI Generated/Assisted software, don't complain, just don't use it.

This works on my machine, so maybe it won't on yours, and if it doesn't, it would
be very much appreciated if you could write up an issue, or perhaps even supply a
pull-request with the fix.

## And now for the main event

Per-site Apache module management for [Local](https://localwp.com): a
**Tools → Apache Modules** panel showing which modules are loaded and which
are available in the site's Apache lightning service (~100 of them), with
one-click enable/disable and a restart button to apply.

Born from `lbl.sh`'s hardcoded `mod_headers` fix — stock Local doesn't load
`mod_headers`, so `Header` directives in .htaccess silently fail. Now any
module (deflate, expires, ssl, brotli, …) is a checkbox away.

- This addon is coded with great assistance of Claude Fable 5; if you don't
  like using AI Generated/Assisted software, don't complain, just don't use it.

## How it works

Toggles edit the site's own `conf/apache/modules.conf.hbs` — the Handlebars
template Local recompiles into the real config on every site start:

- **Enable**: uncomment an existing `# LoadModule …` line, or insert
  `LoadModule <name>_module "{{ modules }}/mod_<name>.so"` after the last
  top-level LoadModule line.
- **Disable**: comment the line out. Nothing is ever deleted, so re-enabling
  restores the file byte-for-byte.
- Lines inside Handlebars conditionals (`{{#if shouldUseFcgid}}`,
  `{{#unless os.windows}}`) are **template-managed** and never touched.
- Modules Local's generated configuration depends on (proxy_fcgi, rewrite,
  dir, mime, unixd, …) are marked **required by Local** and can't be
  disabled. MPM modules are excluded entirely.
- The menu item only appears for Apache sites; nginx sites are untouched.

After a toggle, a bar offers **Restart site now** (changes only apply on
restart, since Local recompiles the config at start).

## Install

```bash
./scripts/install.sh   # symlinks into Local's addons dir + npm install
```

Restart Local, enable **Apache Modules** under *Add-ons → Installed*,
relaunch.

## Develop

```bash
npm install
npm run build      # tsc → lib/
npm run watch
./scripts/build.sh # distributable zip in dist/
```

## License

GPL-3.0-or-later
