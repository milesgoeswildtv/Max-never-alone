# For Max — You Are Not Alone

Christmas card with animated stars, original ambient audio, a live signature wall, written notes, and optional recorded or uploaded voice messages.

## Cloudflare Workers build

- Worker name: `max-never-alone`
- Production branch: `main`
- Root: repository root
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Node.js: 22.13+ (22 LTS recommended)

The Vite build creates `dist/`; Wrangler publishes it as Worker Static Assets. The browser talks to same-origin `/api/signatures` and `/api/voice`.

## Existing live signatures

The initial Cloudflare deployment uses the same live API as the original shared card. This is intentional: nobody loses existing messages while both links remain usable. No personal signatures or recordings are committed to GitHub. The site's interface, audio effects, and code are hosted from this repository, not from the original site.

The Worker includes the native D1 and R2 handlers as well. Once the existing database and audio objects are migrated, configure bindings `DB` and `BUCKET`, apply `migrations/` in order, and remove the `BACKEND_ORIGIN` variable. **Do not switch to an empty database** while the card is receiving messages; a coordinated migration must preserve message IDs, edit tokens, and voice object keys. R2 must be enabled on the Cloudflare account before native mode can be switched on.

## Development

```sh
npm install
npm run check
npm run build
npm run preview
```

The connected API writes to the shared live card. Do not submit test signatures when using the production backend.

## From Us to You

The gift reveal supports one recipient-chosen, public Solana receiving address. A private single-use setup link authorizes the first publication; the public card cannot change it. In native mode, set the secret `GIFT_SETUP_HASH` to the SHA-256 hash of a high-entropy setup token, and apply the gift migration. No wallet connection, payment handling, private keys, or seed phrases are required. Keep the private recipient link private.
