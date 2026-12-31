[Coursefold](../README.md) / Development

# Build, test and deploy

Coursefold is a React and TypeScript app built with Vite. It runs entirely in the browser. The development server and production preview bind to the loopback interface.

## Local development

Install Node.js 24 with npm, open the project directory and run the following commands.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:48651/](http://127.0.0.1:48651/). Stop the server with Ctrl + C before starting a different server on the same port. On Windows, `npm.cmd` and `npx.cmd` work in PowerShell.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite with live updates |
| `npm run build` | Check TypeScript and write the static site to `dist/` |
| `npm run preview` | Serve the latest production build locally |
| `npm run package:site` | Build the site and create `Coursefold-site.zip` |
| `npm test` | Build in `.test-build/` and run the Playwright tests |
| `npm run format` | Format source files and tests with Prettier |

### Windows launcher

After `npm ci` and `npm run build`, double-click [Start-Coursefold.cmd](../Start-Coursefold.cmd). The launcher uses Python 3 to serve the contents of `dist/`. Keep its window open while using Coursefold. Rebuild after source changes.

Serving the app over HTTP on localhost or over HTTPS allows browser modules and PDF workers to load. Opening `index.html` directly from disk can prevent them from starting.

## Browser tests

Install the Chromium binary once, then run the suite.

```sh
npx playwright install chromium
npm test
```

Playwright uses isolated browser contexts and a separate server at `127.0.0.1:5181`. Tests cover the sample workflow, phone navigation, category and format filters, nested imports, selection, filename rules, PDF merging, ZIP contents, undo, saved sessions and a 500-file workspace. The small PDFs in [tests/fixtures](../tests/fixtures/) are synthetic test inputs.

## Project map

| Area | Entry points |
| --- | --- |
| Start screen, guide and samples | [Welcome.tsx](../src/Welcome.tsx), [welcome.css](../src/welcome.css), [samples.ts](../src/samples.ts) |
| Workspace and navigation | [main.tsx](../src/main.tsx), [Tree.tsx](../src/Tree.tsx), [FileList.tsx](../src/FileList.tsx), [UI.tsx](../src/UI.tsx) |
| Responsive layout and themes | [style.css](../src/style.css), [workspace.css](../src/workspace.css) |
| Courses, categories and folders | [Setup.tsx](../src/Setup.tsx), [FolderDialogs.tsx](../src/FolderDialogs.tsx) |
| Filing and naming rules | [folders.ts](../src/folders.ts), [organize.ts](../src/organize.ts), [auto.ts](../src/auto.ts) |
| Pin matching, tray and drag-and-drop | [matches.ts](../src/matches.ts), [ReviewPanel.tsx](../src/ReviewPanel.tsx), [review.css](../src/review.css), [drag.ts](../src/drag.ts) |
| Session state and undo | [model.ts](../src/model.ts), [session.ts](../src/session.ts), [history.ts](../src/history.ts) |
| Previews and page merging | [pdf.ts](../src/pdf.ts), [pdfImport.worker.ts](../src/pdfImport.worker.ts), [merge.ts](../src/merge.ts) |
| ZIP planning and export | [exportPlan.ts](../src/exportPlan.ts), [Export.tsx](../src/Export.tsx) |
| Interface labels | [text.ts](../src/text.ts) |
| Browser tests | [workspace.spec.ts](../tests/workspace.spec.ts) |

## Static hosting

Run `npm run package:site`. Vite bundles the JavaScript, fonts, PDF engines, workers and required supporting files. The packaging script archives only the contents of `dist/`.

> [!IMPORTANT]
> Upload **Coursefold-site.zip** or **dist/** to the host. Keep **Coursefold.zip** private because it contains your personal documents.

For a free deployment, follow the [Cloudflare Pages direct upload guide](https://developers.cloudflare.com/pages/get-started/direct-upload/). Create a Pages project, upload the site archive and deploy it. Check the [free plan limits](https://developers.cloudflare.com/pages/platform/limits/) before publishing.

The site needs no backend, database or environment variables. Keep analytics and third-party scripts disabled. A new site address starts a separate browser session. Your local workspace stays on your computer.
