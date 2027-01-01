# Pack Composer web UI

The Angular application of Pack Composer. See [Run Pack Composer locally](../docs/guides/run-locally.md) to run it with the host and
a local Charter, and [docs/architecture.md](../docs/architecture.md) for how it is arranged.

```bash
npm ci
npm run build      # into dist/web-ui/browser, which the host serves
npm start          # development server on http://localhost:4200/, forwarding to the host on port 4310
npm test -- --watch=false
npm run test:a11y  # in a browser, light and dark: axe, the focus, narrow windows; no Charter
```

Run `npx playwright install chromium` before the first `npm run test:a11y`, and again after a Playwright update. Install
with npm 11.16.0 or newer: older versions ignore `allowScripts` in `package.json`, the list of install scripts that are
approved or denied.

## Theme

The look comes from [`@open-kitty/design`](https://github.com/open-kitty/open-kitty-design): its semantic `--ok-*`
tokens and its typefaces. `src/open-kitty-theme.css` maps the app's theme properties to those tokens in one place,
over the neutral theme in `src/neutral-theme.css`. Remove the `open-kitty-theme.css` import from `src/styles.css` and
the app uses the neutral theme. Light, Dark and System set both the `dark` class and `data-theme` on the root element,
so the tokens follow the app's choice.

