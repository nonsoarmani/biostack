# BioStackCompare: Start Here (Steps 1 and 2)

## Step 1: Run the site on your computer

### Install three free tools (once)
1. **VS Code**: https://code.visualstudio.com
2. **Node.js**, the "LTS" version: https://nodejs.org (it must be 22.23.4 or newer)
3. **Git** (needed in Step 4): https://git-scm.com

Restart VS Code after installing.

### Open the project
1. Unzip `biostackcompare.zip` somewhere easy, such as your Documents folder.
2. In VS Code: **File > Open Folder** and choose the `biostackcompare` folder (the one containing `package.json`).
3. **Terminal > New Terminal**. Type these one at a time, pressing Enter after each:

```bash
node -v
npm install
npm run dev
```

4. Open http://localhost:4321 in your browser. Edits you save appear immediately.
5. To stop the site, click in the terminal and press **Ctrl + C**.

Then check that the real publishing build works:

```bash
npm run build
npm run preview
```

### If something goes wrong
- **"npm is not recognized" / "command not found"**: close VS Code completely and reopen it. If it persists, reinstall Node.js.
- **Windows says "running scripts is disabled"**: in the terminal's dropdown (next to the + sign) choose **Command Prompt**, then try again.
- **npm mentions "moderate severity vulnerabilities"**: do NOT run `npm audit fix --force`. It would downgrade Astro and break the site. When I built this, the warnings were in a build tool dependency (css-what), not in code your visitors run.
- Anything else: copy the whole red error message and send it to me.

### For reference: how this project was created from scratch
You do **not** need to run these if you use the zip.

```bash
mkdir biostackcompare
cd biostackcompare
npm init -y
npm install astro @astrojs/sitemap @astrojs/mdx tailwindcss @tailwindcss/vite
npm install satori @resvg/resvg-js @fontsource/inter
```
(Tailwind 4 plugs in through `@tailwindcss/vite`; the older `npx astro add tailwind` instructions you may see online are for other setups.)

## The folders, in plain English

| Folder / file | What it is | Do you edit it? |
|---|---|---|
| `src/config.ts` | Your buy links, affiliate links, prices, email | **Often** |
| `src/content/reviews/` | One text file = one single-product review | **Often** |
| `src/content/comparisons/` | One text file = one comparison article | **Often** |
| `src/pages/` | The fixed pages (home, store, methodology, legal) | Sometimes, for wording |
| `src/pages/**/[slug].astro` | Turns each text file into a web page | No |
| `src/layouts/` | The shared page frame and article template | Rarely |
| `src/components/` | Building blocks: table, verdict box, FAQ, etc. | Rarely |
| `src/content.config.ts` | Rules every article must follow | No |
| `public/` | Files served as they are (icon, robots.txt) | Rarely |
| `node_modules/`, `dist/`, `.astro/` | Created automatically | Never |

## Step 2: What the code does, and how to use it

### Publish a new article
1. Copy a `sample-...md` file in the same folder.
2. Rename it, for example `brand-x-vs-brand-y-nmn.md`. The file name becomes the web address. **Do not start a real article with `sample-`**, or it stays hidden from Google.
3. Edit the settings between the `---` lines, then write below them.

Automatic: page address, title and description tags, canonical URL, social sharing image, cost per gram, table of contents, structured data, sitemap entry, related links (matched by `molecules`).

- `activeMgPerServing` is the **active ingredient only**, not the total capsule weight.
- `verdict.topPick` must exactly match one product `name`.
- `affiliateKey` must match a name in `AFFILIATE_LINKS` in `src/config.ts`.
- `coaStatus` is `verified`, `partial` or `not-checked`. The build **refuses** `verified` unless you also give `coaUrl`, `coaDate`, `lot` and `lab`. Also open the certificate and check it covers identity and potency.

### Turn on a buy button
Create the product on Gumroad, copy its link, paste it into `buyUrl` in `src/config.ts`. Until then the button says "Coming soon".

### Before you launch
- [ ] Delete both `sample-` files (the homepage table hides itself until you publish a real comparison).
- [ ] Read the About, Methodology, Privacy and Disclosure pages and make sure every sentence is true for you. Add your real name and background to About.
- [ ] Set up the email address shown on the Contact page (Step 4).
- [ ] Make the tracker and guide before adding their buy links, and check the feature lists match what you made.
- [ ] Consider having a lawyer check the legal pages. They are starting drafts.
