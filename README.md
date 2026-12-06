# Melodex

Type a word, find the song. Keep the music you love, sort it your own way, and open it in whatever app you listen with.

Melodex is a personal music collection that runs entirely in your browser. It searches [MusicBrainz](https://musicbrainz.org), the open music encyclopedia, and stores what you save on your own device. There's no server, no account and no API key.

![Home screen with recently added covers, a rediscover card and stats](docs/screenshots/home.webp)

## Features

- **Fast search by a word** across songs, albums and artists. Type `Artist - Song` to narrow it down. Remasters, live cuts and compilation copies of a song are merged into one result. Turn on "Show every version" to see them all.
- **Your library.** Tap the heart to save anything. Browse as a grid or list, filter by text, tag, rating or set, sort A–Z with a jump rail, and select many items at once.
- **Tags, ratings and notes.** Add your own tags (rename, merge or delete them under _Manage_), 1–5 stars, notes and your own links on every saved item.
- **Sets: your own categories.** Moods, activities, languages or playlists. Sets can be grouped (Mood, Language…), there's a one-click starter pack of mood sets, and you file an item into several sets straight from its page.
- **Open anywhere.** Spotify, YouTube Music, YouTube, Apple Music, Amazon Music, Deezer, TIDAL, SoundCloud, JioSaavn, Gaana and Bandcamp, plus Genius lyrics and Last.fm. Melodex uses a direct link when MusicBrainz has one and the service's search otherwise. You can add your own service with a URL template.
- **Export a set** as an XSPF or M3U playlist, JSPF for ListenBrainz, `Artist - Title` lines, a links page (HTML), a links list, CSV, or a Melodex backup.
- **Import a list.** Paste songs, one per line; each line is matched on MusicBrainz and you review the matches before saving.
- **Rich details.** Track lists, "appears on", full discographies, popular songs (play counts from ListenBrainz) and Wikipedia summaries.
- **Private and installable.** Your collection lives in the browser's IndexedDB. Melodex installs as an app (PWA), opens offline, and moves between devices with a backup file.
- **Polished.** Light and dark themes, four accent colours, keyboard shortcuts, phone layout, accessible controls.

| Search                                                     | Song page                                                                  |
| ---------------------------------------------------------- | -------------------------------------------------------------------------- |
| ![Search results for "love"](docs/screenshots/search.webp) | ![Song page with rating, sets, tags and notes](docs/screenshots/song.webp) |

| Sets                                                    | Export                                         |
| ------------------------------------------------------- | ---------------------------------------------- |
| ![Sets page with mood sets](docs/screenshots/sets.webp) | ![Export dialog](docs/screenshots/export.webp) |

![Phone layout](docs/screenshots/mobile.webp)

_Screenshots use sample data with generated cover images._

## Quick start

You need [Node.js](https://nodejs.org) 22.22.2 or later in the 22.x line, 24.15.0 or later in the 24.x line, or 26.0.0 or later. CI uses Node.js 22.

```bash
npm install
npm run dev
```

Then open <http://localhost:5173>. To try it on your phone on the same Wi-Fi, run `npm run dev -- --host` and open the Network address it prints.

| Command           | What it does                                            |
| ----------------- | ------------------------------------------------------- |
| `npm run dev`     | Development server with hot reload                      |
| `npm run build`   | Type-checks and builds the production site into `dist/` |
| `npm run preview` | Serves the production build locally                     |
| `npm test`        | Unit tests (Vitest)                                     |
| `npm run lint`    | Lint with oxlint                                        |
| `npm run check`   | Type-check, lint, test and build in one go              |

## Put it on GitHub Pages

1. Create a repository on GitHub and push this project to the `main` branch.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) builds and publishes the site on every push. It appears at `https://<your-user>.github.io/<repo>/`.

The app uses relative paths and hash routes (`#/library`), so it works from any sub-path without extra setup.

**Your data stays per browser and per address.** The collection you build on `localhost` won't appear on the GitHub Pages site by itself. To move it, use **Settings → Your data → Export backup**, then **Import backup** on the other site or device. Import offers _Merge_, which keeps both and lets the latest edit win, or _Replace_.

## Moving a set to Spotify, YouTube Music and others

Open a set and choose **Export**:

- **XSPF or M3U playlist.** Upload it to [Soundiiz](https://soundiiz.com) (Import playlist → From file) and pick your app: Spotify, YouTube Music, Apple Music, Amazon Music, TIDAL, Deezer and more. VLC opens these files too.
- **Artist - Title lines.** Paste them into TuneMyMusic or Soundiiz using their import-from-text option.
- **JSPF.** The playlist format ListenBrainz uses. Songs are matched by MusicBrainz ID.
- **Links page.** A single web page with a button for each of your services under every item. Good for sharing.

Playlist files hold songs only. Albums and artists in a set are listed in the links page, CSV and backup.

## How it works

| Source                                                     | Used for                              | Licence         |
| ---------------------------------------------------------- | ------------------------------------- | --------------- |
| [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API) | Search, songs, albums, artists, links | CC0             |
| [Cover Art Archive](https://coverartarchive.org)           | Album covers                          | Varies by image |
| [ListenBrainz](https://listenbrainz.org)                   | Popular songs (play counts)           | CC0             |
| Wikidata and Wikipedia                                     | Summaries and artist photos           | CC BY-SA        |

- Requests go straight from your browser to these services, which allow it (CORS).
- MusicBrainz allows **one request per second** per user. Melodex queues every request to respect that, puts what you're looking at ahead of background work, caches results (searches for 6 hours, details for 3 days) and retries when the service is busy.
- After you save something, Melodex quietly fetches its genres, direct service links and, for artists, a photo. You can turn this off in Settings.
- Albums without cover art get a generated two-ink "sleeve", so the grid never shows broken images.

## Keyboard shortcuts

| Keys                                  | Action                                              |
| ------------------------------------- | --------------------------------------------------- |
| `/` or `Ctrl/⌘ K`                     | Search                                              |
| `g` then `h`, `s`, `l`, `t`, `i`, `,` | Go to Home, Search, Library, Sets, Import, Settings |
| `Esc`                                 | Clear the search or close a menu                    |
| `?`                                   | Show all shortcuts                                  |

## Project structure

```
src/
  lib/              Data layer, no React
    musicbrainz/    API client, query builder, response mappers
    collection.ts   Saving, tags, sets
    services.ts     Music services and "Open in" links
    exporters.ts    Playlist files, links page
    backup.ts       JSON backup, CSV
    http.ts         Rate-limited, abortable fetch with retries
  components/       UI building blocks (cards, rows, menus, dialogs…)
  pages/            One file per screen
  hooks/  context/  styles/
```

## Customising

- **Services:** edit `src/lib/services.ts` to add one or change a search URL. You can also add your own from Settings without touching code.
- **Look:** colours, type scale and radii are tokens in `src/styles/tokens.css`.
- **Name:** change the title in `index.html`, the manifest in `vite.config.ts` and the wordmark in `src/components/AppShell.tsx`.

## Notes

- `npm audit` reports moderate issues in build-time PWA tooling (`workbox-build` → `glob`/`minimatch`). They don't ship to the browser: `npm audit --omit=dev` finds none.
- Streaming services change their URLs from time to time. If a search link stops working, update it in `src/lib/services.ts`.

## Credits and licence

Code released under the [MIT licence](LICENSE).

Music data comes from MusicBrainz contributors (CC0). Cover art is from the Cover Art Archive, play counts from ListenBrainz and summaries from Wikipedia (CC BY-SA). Service names are trademarks of their owners. Melodex isn't affiliated with any of them.
