# Self-hosted fonts

These are served from the app rather than fetched from Google Fonts during the
build. `next/font/google` downloads at build time, so an unreachable Google
Fonts failed CI and could fail a production deploy for no reason to do with the
code.

Each file is the **latin** subset variable font, which is exactly what Google
was serving for the `subsets: ["latin"]` config these replaced. Weight ranges in
`src/app/layout.tsx` match the `@font-face` descriptors Google returned.

| File                      | Family   | Weight range | Upstream project                                        |
| ------------------------- | -------- | ------------ | ------------------------------------------------------- |
| `DMSans-Variable.woff2`   | DM Sans  | 100 to 1000  | https://github.com/googlefonts/dm-fonts                 |
| `Fraunces-Variable.woff2` | Fraunces | 100 to 900   | https://github.com/undercasetype/Fraunces               |
| `Syne-Variable.woff2`     | Syne     | 400 to 800   | https://gitlab.com/bonjour-monde/fonderie/syne-typeface |

All three are licensed under the SIL Open Font License 1.1, which permits
bundling and redistribution: https://openfontlicense.org

## Updating one

Fetch the CSS for the family with a browser user agent, take the `latin` block's
`url(...)`, and download that file:

```
curl -A "Mozilla/5.0 ... Chrome/120.0 Safari/537.36" \
  "https://fonts.googleapis.com/css2?family=Syne:wght@400..800&display=swap"
```

If the weight range changes, update the matching `localFont` call in
`src/app/layout.tsx` so the declared range still matches the file.
