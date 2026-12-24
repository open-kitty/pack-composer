# Pack Composer web UI

The Angular application of Pack Composer. See the [repository README](../README.md) to run it with the host and a
local Charter, and [docs/architecture.md](../docs/architecture.md) for how it is arranged.

```bash
npm ci
npm run build      # into dist/web-ui/browser, which the host serves
npm start          # development server on http://localhost:4200/, forwarding to the host on port 4310
npm test -- --watch=false
```
