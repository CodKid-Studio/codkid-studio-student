# Deploy the student app (Cloudflare Pages)

The app is static files. It needs one value at build time: the URL of the Student API.

| Setting in Cloudflare Pages | Value |
|---|---|
| Build command | `npm ci && bash codkid/build-pages.sh` |
| Output directory | `build-pages` |
| `CODKID_API_URL` | https URL of the Student API, no path |
| `NODE_VERSION` | the version in `.nvmrc` |
| `NODE_ENV` | `development` (`npm ci` needs the build tools; the script switches to `production`) |
| `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD` | `1` |

`CODKID_API_URL` is public: it is inside the built files. Never put a secret in this app.

On the API side:

- Add the address of the app to `CORS_ORIGINS`.
- The signed file URLs must be https addresses that iPads can reach, with CORS allowed.

Login cards link to `https://<app>/?tenant=<school code>&class=<id>&student=<id>`.

Limits: 25 MiB for one file and 20,000 files. The script stops when a file is too big. A development
build (`npm run build` without `NODE_ENV=production`) is above that limit, so do not upload it.
