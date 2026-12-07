# Fiesoli Capital — Website

Marketing website for **Fiesoli Capital LLC** — business working capital from $5,000 to $4,000,000 through a network of funding providers.

Static site: plain HTML, CSS and JavaScript. No build step, no dependencies.

## Structure

```
index.html              Homepage
assets/css/styles.css   All styles (brand tokens at the top)
assets/js/config.js     Phone, email and form endpoint  ← edit this
assets/js/main.js       Mobile menu, qualify tool, forms
assets/img/             Web-optimized logos (WebP), favicons, social share image
brand/                  Original logo files (transparent PNG)
client/                 Private client files, git-ignored (proposal PDF)
robots.txt, sitemap.xml SEO
```

## Run locally

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8080
# http://localhost:8080
```

## Configure

Edit `assets/js/config.js`:

| Setting | What it does |
|---|---|
| `phone` | Shown in the header and apply section; sets the click-to-call link |
| `whatsapp` | Digits only, e.g. `14752186555`; WhatsApp buttons and the no-endpoint form fallback |
| `email` | Shown in the apply section; sets the mailto link |
| `formEndpoint` | URL that receives the application and newsletter forms as JSON (POST). Works with Formspree, Make/Zapier, n8n or a CRM webhook. Empty = the application opens in WhatsApp pre-filled, sent to the `whatsapp` number |

The application payload includes every form field plus the answers from the "Check if you qualify" tool.

## Brand

| Token | Hex |
|---|---|
| Deep olive | `#17210A` |
| Olive | `#3D5A1A` |
| Glow olive | `#8DB33A` |
| Gold | `#C99A2C` |
| Glow gold | `#F2C14E` |
| White | `#FFFFFF` |
| Olive mist | `#F4F6EC` |

Fonts (Google Fonts): **Cinzel** for headlines, **Manrope** for body text.

## Before launch

- [x] Phone / WhatsApp and email in `config.js`
- [ ] Business address
- [ ] Confirm the funding programs and their ranges (cards show `[RANGE]`)
- [ ] Confirm minimum time in business (6+ vs 3+ months)
- [ ] Replace the 3 review placeholders with verified client reviews
- [ ] Consent text (`[LEGAL CONSENT TEXT]`) and state licensing / disclosures (`[STATE LICENSING & DISCLOSURES]`)
- [ ] Privacy policy and terms pages
- [ ] Set `formEndpoint` (CRM) and test a submission end to end — until then applications arrive on WhatsApp

## Deploy

Hosted on **GitHub Pages** from the `main` branch (root). Every push to `main` redeploys.

Domain `fiesolicapital.com` is registered at Squarespace Domains; DNS there points `www` (CNAME → `alfonsolog.github.io`) and the apex (GitHub Pages A records) to this site. Google Workspace email records (MX, SPF, DKIM) must stay untouched.

The repository is public because GitHub Pages on the free plan requires it: never commit secrets, API keys or private client documents.
