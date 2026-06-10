# BetterThanSimply

Accuracy-first Chrome extension for verified job application autofill.

The product promise is **zero silent mistakes**:

- deterministic field matching first;
- per-field confidence and provenance;
- sensitive questions are never guessed;
- no auto-submit;
- local-first encrypted profile vault;
- verification pass after fill.

## Development

```bash
npm install
npm run build
npm test
```

Load `dist/` as an unpacked extension in Chrome.

## Real-page smoke probes

These probes use public application pages for Greenhouse, Lever, and Ashby. They do not click submit.

```bash
npm run smoke:real
npm run smoke:real:fill
```

The fill variant uses a dummy sample profile and only fills selected safe fields.

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the product principles, permission model, site-policy registry, sensitivity classes, and next build phases.
