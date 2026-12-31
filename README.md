# Gaby's Arcade

**A playground for imagination!** A free collection of HTML5 games and apps with no logins, no ads and no microtransactions.

Live site: <https://www.gabysarcade.com/>

It's a static site with no framework and no build step. Edit a file, push, and the change goes live.

## Contents

- [Folder structure](#folder-structure)
- [How the site works](#how-the-site-works)
- [Preview locally](#preview-locally)
- [Publish to GitHub Pages](#publish-to-github-pages)
- [Add a new game](#add-a-new-game)
- [Update a game's title, description, categories or tags](#update-a-games-title-description-categories-or-tags)
- [Add or update a thumbnail](#add-or-update-a-thumbnail)
- [Add a new app](#add-a-new-app)
- [Coming Soon games](#coming-soon-games)
- [Favorites](#favorites)
- [Contact forms](#contact-forms)
- [Visitor stats](#visitor-stats)
- [Install button on phones](#install-button-on-phones)
- [Replace the About portrait and biography](#replace-the-about-portrait-and-biography)
- [Branding, colors and metadata](#branding-colors-and-metadata)
- [Troubleshooting](#troubleshooting)

## Folder structure

```text
GabysArcade/
├── index.html            Home: hero, favorites, library, Coming Soon
├── games.html            All public games
├── apps.html             All apps
├── contact.html          Contact forms
├── about.html            About page (your text lives here)
├── 404.html              "Page not found" page
├── sitemap.xml           Page list for search engines
├── manifest.json         Name, icon and colors of the installed app
├── .nojekyll             Tells GitHub Pages to serve files exactly as they are
├── data/
│   ├── catalog.js        ★ Every game and app. This is the file you'll edit most
│   └── site-config.js    ★ Contact form address and Coming Soon PIN hash
├── assets/
│   ├── css/site.css      All styling. Brand colors are at the top
│   ├── css/404.css       Falling-emoji effect for the 404 page
│   ├── fonts/            Oxanium and Sora, with their licenses
│   └── js/
│       ├── core.js                Loads the catalog, reads game titles, stores favorites
│       ├── layout.js              Header, navigation, footer and disclaimer
│       ├── arcade.js              Cards, search, filters, sorting, PIN dialog
│       ├── install.js             Install button in the Home and Games headers, on phones
│       ├── contact.js             Contact form validation and sending
│       ├── coming-soon-guard.js   Blocks direct links to Coming Soon games
│       ├── stats.js               Counts visits with GoatCounter
│       └── 404.js                 Falling-emoji effect for the 404 page
├── .github/workflows/
│   └── publish.yml        Publishes the site on every push to `main`
├── tools/
│   ├── check-catalog.mjs  Finds catalog mistakes and checks the site size before you publish
│   ├── prepare-site.mjs   Picks which files go on the website
│   └── hash-pin.mjs       Generates a new PIN hash
├── icon/                 Site logo and favicons
├── images/               Site images, including the About portrait and 404 art
├── games/<game>/         Each game: index.html plus icon/icon-256.png
└── apps/<app>/           Each app: index.html plus icon/icon-256.png
```

## How the site works

- **The catalog is the single list of games and apps.** `data/catalog.js` holds the metadata, and cards are generated from it. No card is written by hand in the HTML.
- **Each game's `<title>` sets its name and status.** When a page loads, the site reads the `<title>` from every game's `index.html`. If the title starts with `Coming Soon`, the game goes in the Coming Soon section. Otherwise it's public.
- **Every folder still needs a catalog entry.** A browser can't list the folders on GitHub Pages, so a new folder won't appear on its own. `node tools/check-catalog.mjs` warns you if you forget one.
- **All paths are relative**, so the site works at its own domain, at `/GabysArcade/` on github.io, or on your own computer.

## Preview locally

With [Node.js](https://nodejs.org) installed, open a terminal in the repository root and start a static server:

```bash
npx.cmd serve .
```

On a Mac or Linux, use `npx serve .` instead. The first time, type `y` to install it. Then open <http://localhost:3000/>, or the address it prints, and press **Ctrl + C** in the terminal to stop it. The VS Code **Live Server** extension also works.

- **Open games from the arcade's cards**, or end the address with a slash, such as <http://localhost:3000/games/droid_factory/>. Without the slash, most games can't find their files and show plain text.
- **Avoid `python -m http.server`.** On Windows it sometimes stops in the middle of a larger file, so games with 3D models load slowly or not at all.

Double-clicking `index.html` opens the site too, with two limits: browsers won't let a `file://` page read each game's title, so the site falls back to the `title` in the catalog, and games built with ES modules won't run. Use a server when you're testing games.

Before publishing, run the catalog check (this needs [Node.js](https://nodejs.org)):

```bash
node tools/check-catalog.mjs
```

It reports missing folders, icons, descriptions and Coming Soon guards, flags titles that don't match, and checks that `sitemap.xml` lists every public game and app and that every page counts its visits. Folder names are checked with exact capitals, because GitHub Pages is case-sensitive even though Windows isn't. It also prints the [size of the site](#site-size).

## Publish to GitHub Pages

Every push to `main` publishes the site. Merging a pull request into `main` counts as a push.

```bash
git add .
git commit -m "Describe your change"
git push
```

In the repository on GitHub, **Settings → Pages → Source** should show **GitHub Actions**. The workflow in `.github/workflows/publish.yml` does the rest, and usually takes a few minutes. The repository's **Actions** tab shows its progress under **Publish site**. To publish again without a new change, open **Publish site** there and choose **Run workflow**. GitHub can cache files for about ten minutes, so hard refresh (Ctrl+F5) if you still see the old version.

### What gets published

The site is copied as it is, with no build step, but files players don't need stay in the repository only:

- the `blender/`, `art_source/`, `supabase/`, `server/`, `tests/` and `tools/` folders at the top of a game, an app or the repository. Deeper folders with the same names, such as `src/supabase/`, are published.
- every `.md`, `.sql` and art project file (`.blend`, `.pcs`, `.ams`, `.sss` and `.sssheet`), every `README.txt`, each project's `package.json`, and anything whose name starts with a dot. Other `.txt` files, such as font and library licenses, are published.

**A game must never load anything from those places.** It would work on your computer and give a 404 online. The list is at the top of `tools/prepare-site.mjs`.

To try the site exactly as it will be published, run `node tools/prepare-site.mjs _site` and serve the new `_site` folder. Git ignores that folder, and you can delete it afterwards.

If publishing ever breaks, set **Settings → Pages → Source** back to **Deploy from a branch**, with `main` and `/ (root)`. That publishes the whole repository, including the files above.

### Custom domain

The site's address is <https://www.gabysarcade.com/>. The domain is registered at GoDaddy, which also holds its DNS records. GitHub Pages still hosts the site.

| Type | Name | Value |
| --- | --- | --- |
| `A` | `@` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153` and `185.199.111.153` (one record each) |
| `CNAME` | `www` | `gabygarcia86.github.io` |
| `TXT` | `_github-pages-challenge-gabygarcia86` | GitHub's code. Keep it, because it stops anyone else from claiming the domain on GitHub |

The domain is set in **Settings → Pages → Custom domain**. Keep the `CNAME` file in the root of the repository too: the catalog check reads the site's address from it, and the domain needs it if you ever go back to **Deploy from a branch**.

### Site size

GitHub Pages limits a published site to 1 GB. `node tools/check-catalog.mjs` prints the current size and warns from 800 MB, which is the time to plan a move to [Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/). Only [published files](#what-gets-published) count, so Blender and art source files don't use up the limit.

## Add a new game

1. Create the folder and add the game's files, with its start page and thumbnail in these places:

   ```text
   games/space_llamas/
   ├── index.html          with <title>Space Llamas</title>
   └── icon/icon-256.png   256 × 256 thumbnail
   ```

2. Add one entry to the `games` list in `data/catalog.js`:

   ```js
   {
     folder: "space_llamas",
     title: "Space Llamas",
     description: "Herd llamas through an asteroid field before the oxygen runs out.",
     categories: ["Arcade"],
     tags: ["space", "llamas", "touch"],
     added: "2026-11-15",
   },
   ```

3. Add this line to the game's `<head>`, after the `<title>`, so its visits are counted (see [Visitor stats](#visitor-stats)). Apps need it too:

   ```html
   <script src="../../assets/js/stats.js" defer></script>
   ```

4. Add the game's page to `sitemap.xml`, so search engines can find it. Skip this for a Coming Soon game:

   ```xml
   <url><loc>https://www.gabysarcade.com/games/space_llamas/</loc></url>
   ```

5. Run `node tools/check-catalog.mjs`, preview, and push.

The game appears with its title, description, thumbnail and categories. To put a game in more than one category, list them all, like `categories: ["Shooter", "Arcade"]`. It shows a label for each one and appears under each filter. A new category name creates its own filter automatically.

| Field | Required | What it does |
| --- | --- | --- |
| `folder` | Yes | Folder name inside `games/`, with exact capitals. Also the game's unique ID, so renaming it resets that game's favorites |
| `title` | Yes | Backup name, used only if the game's `<title>` can't be read. Keep it the same as the `<title>` |
| `description` | Yes | Card text, also searchable. About 100 characters fits best |
| `categories` | Yes | List of card labels and filters. Always a list, even for one category |
| `tags` | No | Extra search words, not displayed |
| `added` | No | Real date as `YYYY-MM-DD`. Leave `""` if you don't know it |
| `url` | No | Only if the start page isn't `games/<folder>/index.html` |
| `icon` | No | Only if the thumbnail isn't `games/<folder>/icon/icon-256.png` |

**Search and filters:** on the Home and Games pages they sit behind a "Search & filter" button, turned on by `data-collapse-tools` on the `data-library` element in `index.html` and `games.html`. Remove that attribute to show them all the time.

**About "Recently added":** this sort option stays hidden until at least two games have an `added` date. All current games are blank because Git only shows when they were copied into this repository, not when they were made. Fill in real dates if you want the option.

## Update a game's title, description, categories or tags

- **Title:** change the `<title>` in the game's `index.html`, and update `title` in `data/catalog.js` to match.
- **Description, categories or tags:** edit the entry in `data/catalog.js`.

## Add or update a thumbnail

Save a square PNG as `games/<folder>/icon/icon-256.png`, replacing the old file. 256 × 256 is the expected size.

If an icon is missing, the card shows the game's first letter instead of a broken image, and the catalog check warns you. To use a different file, set `icon` in the catalog entry:

```js
icon: "games/space_llamas/art/cover.png",
```

## Add a new app

Apps work like games, using the `apps` list in `data/catalog.js`:

```js
{
  folder: "pixel_painter",
  title: "Pixel Painter",
  description: "Draw pixel art and save it as an image.",
  categories: ["Creativity"],
  tags: ["art", "pixels"],
  added: "",
},
```

Put the files in `apps/pixel_painter/`, with `index.html` and `icon/icon-256.png`. Two differences from games: an app's displayed name comes from the catalog `title`, not from its `<title>` tag, and the Coming Soon rule doesn't apply. Add the app's page to `sitemap.xml` too.

## Coming Soon games

A game is Coming Soon whenever the `<title>` in its `index.html` starts with `Coming Soon`. Capitals don't matter. Coming Soon cards show the icon, the game's name (the title without the `Coming Soon` words) and a Coming Soon tag, but no description. The description appears automatically once the game is published.

### Add a Coming Soon game

1. Follow [Add a new game](#add-a-new-game), but give it a Coming Soon title in both places:

   ```html
   <title>Coming Soon - Space Llamas</title>
   ```

   ```js
   title: "Coming Soon - Space Llamas",
   ```

2. Add this line to the game's `<head>`, **right after the `<title>`**. It sends anyone who opens the game's URL directly back to the arcade:

   ```html
   <script src="../../assets/js/coming-soon-guard.js"></script>
   ```

3. Run `node tools/check-catalog.mjs`, which reports an error if the guard is missing, then push.

### Test a Coming Soon game on the live site

Click its card on the Home page and enter the PIN. The game opens in the same tab, and that browser can reopen or refresh it for the next 12 hours. Clicking the card always asks for the PIN again.

### Update a Coming Soon game

Edit its files and push. Nothing else changes.

### Move a game from Coming Soon to the public library

1. Remove `Coming Soon` from the `<title>` in the game's `index.html`:

   ```diff
   - <title>Coming Soon - Latke Toss</title>
   + <title>Latke Toss</title>
   ```

2. Make the same change to `title` in `data/catalog.js`. The live site doesn't need this, but it keeps the backup name correct, and the catalog check will warn you otherwise.
3. Add the game's page to `sitemap.xml`, so search engines can find it:

   ```xml
   <url><loc>https://www.gabysarcade.com/games/latke_toss/</loc></url>
   ```

4. Optional: delete the `coming-soon-guard.js` line. It switches itself off when the title changes, so leaving it in is harmless.
5. Optional: set `added` to today's date.
6. Run `node tools/check-catalog.mjs`, then push. It reports an error if the sitemap is missing a public game or still lists a Coming Soon one.

To move a game back, put `Coming Soon` back in both titles, make sure the guard line is there, and remove the game from `sitemap.xml`.

### Change the PIN

```bash
node tools/hash-pin.mjs 1234
```

Paste the result into `comingSoonPinHash` in `data/site-config.js`.

### How secure is the PIN?

It keeps casual visitors out, but it isn't real security. GitHub Pages can't check a password on a server, so everything happens in the browser. The game's files are publicly available, and anyone determined can read them from the repository or get around the guard. The PIN is stored as a hash so it isn't readable at a glance, but a 4-digit PIN can still be worked out from its hash in moments. Don't rely on it to protect anything sensitive.

## Favorites

Each star saves the game's `folder` value to the browser's `localStorage` under the key `gabysArcade.favorites`.

- There's no account or server. Favorites stay in that browser on that device, and other open arcade tabs update automatically.
- They're lost if the visitor clears site data, and private windows may not keep them.
- Coming Soon games have no star. If a favorite is moved back to Coming Soon, it stops showing until it's public again.

## Contact forms

GitHub Pages only serves files, so it can't send email. The forms post to [Formspree](https://formspree.io), a hosted form service that emails each submission to you. It was chosen because it accepts submissions from static sites, needs no server code, and keeps your email address out of the website's code. The form address isn't a secret, so it's safe to commit.

The forms are connected through `contactFormEndpoint` in `data/site-config.js`. If that's ever empty, the Contact page shows a notice, and submitting tells the visitor nothing was sent.

### Connect the forms

1. Create a Formspree account using the email address that should receive messages, and confirm it. That address stays in your Formspree account and never appears on the site, so keep it out of this repository too.
2. Create a new form and copy its address, which looks like `https://formspree.io/f/abcdwxyz`.
3. Paste it into `data/site-config.js`:

   ```js
   contactFormEndpoint: "https://formspree.io/f/abcdwxyz",
   ```

4. Push, then send a test comment **and** a test bug report from the live site, and confirm that both emails arrive.

If a test shows "Your message was not sent", look at the form's settings in Formspree. The site sends messages with JavaScript, so a CAPTCHA that needs its own page can get in the way. If yours is on, turn it off for this form and test again. The forms already include Formspree's hidden `_gotcha` spam trap. Check [Formspree's pricing page](https://formspree.io/plans) for the current monthly limit on your plan.

### What gets sent

| Form | Fields |
| --- | --- |
| General Comments | Form type, Game, Message, email (optional) |
| Report a Bug / Issue | Form type, Game, Device, Browser, Issue description, email (optional) |

Visitors can leave their email if they'd like a reply. It's sent as `email`, which Formspree uses as the reply address, so you can answer by replying to the notification. It's left out when empty, and a mistyped address is caught before sending.

The Game list is built from the public games and apps in the catalog, plus "The website itself" and "A game not listed here".

The success message only appears after the service confirms it received the submission. On any failure, the visitor is told the message was not sent and their text stays in the form. The button is disabled while sending, which prevents duplicates.

To use a different service, change `contactFormEndpoint` and, if that service expects different field names, update `send()` in `assets/js/contact.js`.

## Visitor stats

The site counts visits with [GoatCounter](https://www.goatcounter.com). Sign in at <https://gabysarcade.goatcounter.com> to see them. It doesn't use cookies, and the About page tells visitors about it.

Pages show up by address, such as `/games/turkey_toss/`. Type one of these in the dashboard's filter box to see the rest:

| Filter | What it shows |
| --- | --- |
| `coming-soon/` | Coming Soon cards visitors clicked |
| `favorite/` | Games added to favorites |
| `1-min/`, `5-min/`, `15-min/` | Games and apps still open and on screen after that long |
| `error/` | Games and apps that hit a JavaScript error, with the file and line |
| `404/` | Broken links visitors followed |

- **Leave out your own visits:** open <https://www.gabysarcade.com/#skip-my-visits> once in every browser and on every device you use. Open it again to undo that.
- **What isn't counted:** local previews, Coming Soon test builds, and visitors whose browser blocks it. Treat the numbers as good estimates.
- **What's never sent:** anything a visitor types or makes, and the part of an address after `?` or `#`, which can hold sign-in codes.
- **To change it:** everything is in `assets/js/stats.js`. Keep the privacy text in `about.html` accurate when you do.

## Install button on phones

On phones and tablets, the Home and Games page headers have an **Install** button. It opens a panel with two choices: install the arcade as an app, or bookmark it.

- **Android:** Chrome, Edge and Samsung Internet let the page open their install prompt, so the panel has an **Install app** button. If the browser doesn't offer the prompt, for example because the app is already installed, the panel says where to tap instead.
- **iPhone and iPad:** no browser there lets a page start the install, so the panel shows the steps.
- **Bookmarks:** no browser lets a page add one, so the panel always shows the steps.
- The button doesn't show on computers or inside the installed app.

To add the button to another page, copy the `manifest.json` and `install.js` lines from the `<head>` of `games.html`.

The app's name, icon and colors are in `manifest.json`. The app always opens on the Home page. The panel's text is in `assets/js/install.js`. The install prompt needs `https://` or `localhost`.

## Replace the About portrait and biography

- **Portrait:** replace both files, keeping their names. `images/AboutMe_ProfilePic.webp` is the picture on the page (save it at 80% quality), and `images/AboutMe_ProfilePic.jpg` is the one shown when someone shares a link to the page. A square image works best; if yours isn't, update `width` and `height` on the `<img>` in `about.html`. Update its `alt` text if the picture changes.
- **404 picture:** `images/404.webp` is a WebP copy at 80% quality. The original isn't in the repository, so keep your own backup.
- **Biography:** edit the text directly in `about.html`, inside `<div class="about-copy">`.

## Branding, colors and metadata

| To change | Edit |
| --- | --- |
| Colors and fonts | The `:root` block at the top of `assets/css/site.css`. Dark mode is the only theme |
| Logo and favicons | The files in `icon/`, keeping the same names |
| Name in the header and footer | `brand` in `assets/js/layout.js` |
| Navigation links | `NAV_ITEMS` in `assets/js/layout.js` |
| Footer disclaimer | `DISCLAIMER` in `assets/js/layout.js` |
| Hero message | `index.html` |
| Page titles, descriptions, social sharing | The `<head>` of each page |
| Browser theme color | `theme-color` in each page's `<head>` |

**If the domain ever changes,** update `sitemap.xml`, the `og:image` address in each page's `<head>` and the allowed addresses in the two AI proxies (`apps/comic_book_studio/server/` and `apps/cruise_finder/server/`). In Supabase, update the site address and redirect URLs too, or sign-in emails lead to the old address.

**Search engines:** to help Google find the site, submit `sitemap.xml` in [Google Search Console](https://search.google.com/search-console). It lists the main pages and every public game and app, but no Coming Soon games. Touch the Beat is always left out on purpose (`NOT_IN_SITEMAP` in `tools/check-catalog.mjs`), and its page has a `noindex` tag that keeps it out of search results. The catalog check keeps the sitemap that way, but it doesn't check the tag. Google reads the sitemap again on its own, so there's no need to resubmit it after a change. There's no `robots.txt`, so search engines may read every page.

## Troubleshooting

| Problem | Likely cause | Fix |
| --- | --- | --- |
| New game doesn't appear | No catalog entry, or a mistake in `catalog.js` | Run `node tools/check-catalog.mjs`. If no cards appear at all, look for a missing comma or quote in `catalog.js` |
| Game works locally, 404 online | Capitals in a path don't match. Windows ignores case, GitHub Pages doesn't | Match `folder`, and every path in the game, to the exact capitals on disk |
| Game shows plain text and buttons on a local server | The address is missing its last slash | Add `/` to the end, or open the game from its card. See [Preview locally](#preview-locally) |
| One file works locally, 404 online | It's in a folder that isn't published, such as `blender/` or `tools/` | Move it to the game's `assets/` folder. See [What gets published](#what-gets-published) |
| Thumbnail shows a letter | `icon/icon-256.png` is missing or misnamed | Check the path and capitals, or set `icon` in the catalog |
| Game stuck in Coming Soon | The `<title>` still starts with those words, or the old page is cached | Check `index.html`, wait ten minutes, then hard refresh |
| A public game shows as Coming Soon only when opened from `file://` | Browsers block reading titles there, so the catalog title is used | Preview with a local server, or update the catalog `title` |
| Coming Soon game opens without a PIN | The guard line is missing, or your browser has a pass from the last 12 hours | Run the catalog check. To test as a visitor, use a private window |
| Coming Soon game sends you home after the PIN | Browser storage is blocked, so the 12-hour pass couldn't be saved | Allow site data for the arcade |
| Contact form says "not connected" | `contactFormEndpoint` is empty | See [Connect the forms](#connect-the-forms) |
| Contact form says "not sent" | The service rejected the message or couldn't be reached | Check the form address and your Formspree dashboard |
| Changes don't show online | The site is still publishing, publishing failed, or the browser has cached the old page | Check **Publish site** in the repository's **Actions** tab, wait a few minutes, then hard refresh |
| Back button in a game gives a 404 | The game's link has the wrong depth | It must be `../../index.html` from a game folder |
