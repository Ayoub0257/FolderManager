# Coursefold

Coursefold organizes local course files in a desktop browser, starting at 1280 pixels wide. React, TypeScript and Vite power the interface. PDF.js renders previews, PDFium handles protected and unusual inputs, pdf-lib makes new PDFs, and JSZip builds downloads. All libraries, PDF workers, fonts and decoders are served with the app.

## Run the included build on Windows

1. Double-click **Start-Coursefold.cmd**. Leave its window open.
2. Open [Coursefold on this laptop](http://127.0.0.1:48651/) in a recent Chrome or Edge browser.
3. Choose **Try sample files** to work with `td1.pdf`, `sol1.jpg`, `3.png` and `54547256.png`. Use **Clear session** to discard the samples when finished.

The launcher uses Python 3 to serve only the `dist` folder on the loopback interface. Press Ctrl+C in its window to stop. You can also run the same command from this folder.

```powershell
python -m http.server 48651 --bind 127.0.0.1 --directory dist
```

Use the same browser profile and URL each time. Switching the host, port or browser profile gives you a separate IndexedDB session. Opening `index.html` directly from disk can block the worker and JavaScript modules.

## Organize a folder

- Dark mode is on by default. Use the sun or moon in the header to switch themes. The PDF toolbar lets you adjust page brightness separately.
- Drop a folder anywhere or choose **Add files**. **Explorer** shows the imported folders and subfolders. Loose files start in **Unsorted**. Hover over a current name to see the original path.
- Drag files or entire folders to a new parent in Explorer. Drop a folder on the **Explorer** heading to move it to the top level. Use the folder-plus button to create a folder, or the **…** menu beside a folder for more actions.
- Double-click a file or folder name or press **F2** to rename it. File extensions stay fixed. In the middle list, Enter saves and edits the next row. Escape cancels.
- Click to preview. Check boxes or use Ctrl+click to keep files selected. Shift+click adds a range and Ctrl+A adds all matching rows. Browsing, searching and moving files keep your checks. Use **Selected files** to review them, or **Clear** to start over.
- Use **Group by extension** to move every matching file across the workspace to an existing or new folder. Extension case does not matter. Hidden duplicates stay excluded.
- Use **Add course** and the **+** beside **File types** to set up courses and custom types. Drag files onto a course or type, use **Move**, or press **1–9** for numbered courses. A course-only move keeps the current type. Press **/** to search. Shortcuts pause while typing.
- For **Batch rename**, select files in the order you want. Choose a course and type. The suggested start is the first free consecutive run for that group. Adjust the number or drag the preview rows, then apply. For example, Analyse and TD produce `analyse_td1.pdf` and `analyse_td2.jpg`.
- To pair files, check the exercise and its answer and click **Link solution**. Choose **TD** or **Exam**, confirm the two files and review the solution name. You can also choose both files inside the dialog. Renaming the exercise updates its solution, such as `analyse_td1_solution.jpg`. Renaming the solution on its own unlinks it. Use **Filter** to find TDs or exams without solutions.
- Use **Merge PDFs** to choose PDFs. **Sort by file name** puts numbered files in order, including TD2 before TD10. Drag whole files under **Files** or individual pages under **Pages**. For images or a mix of images and PDFs, check them in the main list and use **Merge**. Rotate each image separately before choosing **Create PDF**. The new PDF goes into the first selected file's folder. Source files stay in the workspace and ZIP unless you uncheck that option.
- **Merge PDFs** checks every file before showing the page order. If prompted, enter the PDF password. Files that open for reading but restrict copying or page assembly require the owner password. **Use another copy** lets you substitute an unrestricted or repaired version for this merge. Coursefold processes passwords locally and discards them after use. The merged PDF contains the pages in order and opens without a password. Collections created by earlier versions remain readable and Coursefold checks each part separately when merging.
- **Duplicates** lists later files with identical SHA-256 hashes. The first imported copy stays visible. Hide or restore copies together, or use the selection's **…** menu. Hidden copies stay in the session and are excluded from the ZIP.
- **Ctrl+Z** undoes edits including imports, moves, naming, duplicate visibility, rotations and merges. **Ctrl+Y** or **Ctrl+Shift+Z** redoes them. Drag the panel dividers to resize, or double-click a divider to reset the layout.

## Preview automatic organization

1. Click **Auto-organize**. It checks filenames locally for course names, short course prefixes and type words in English, French and Arabic. For example, `Analyse_TD1.pdf` goes into `Analyse/td`. A type on its own, such as `TD2.pdf`, goes into `td`. Unrecognized or conflicting names go into **Others**. An exact, unique match such as `Analyse_TD1_solution.jpg` can link automatically.
2. Browse the **Preview folder**. Drag, rename or group files there before approving. **Cancel preview** discards the draft and returns to your previous workspace. Refreshing the tab resumes a saved draft.
3. Click **Approve & review ZIP** to accept the arrangement and review the output. Click **Download ZIP** when ready. Undo reverses the approved arrangement as one edit. No step writes to your original folder.

## Export and privacy

Choose **Export ZIP** to review the complete output, including files outside the current filter. Windows-incompatible names and case-insensitive clashes are highlighted in the summary. The app keeps extension case and adds a suffix such as ` (2)` to resolve clashes.

```text
Coursefold.zip
  Analyse/td/analyse_td1.pdf
  Analyse/solution/analyse_td1_solution.jpg
  Mécanique/exam/épreuve.PDF
  Unsorted/notes.txt
```

The output is a new ZIP. Original file contents remain byte-for-byte unchanged, even when previewed, rotated or renamed. Unsupported formats and unreadable PDFs still export.

The app has no accounts, analytics or upload API. Its only network requests load site assets. IndexedDB stores copies of files, workspace changes, view settings and undo history locally. Wait for **Saved locally** before closing the tab. **Clear session** permanently erases these records after confirmation. It leaves originals and downloaded archives alone.

Browser quotas, available memory and standard ZIP size limits apply. A storage warning means you should export a ZIP before leaving the page. A private browsing session or clearing site data can erase the local workspace. Work in one tab to avoid conflicting edits.

## Build and test from source

Use Node.js 24 with npm. For Windows PowerShell, run the following commands in the project folder. Other platforms can use `npm` in place of `npm.cmd`.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open [the local app](http://127.0.0.1:48651/). Stop the launcher or development server before starting another on the same port.

```powershell
npm.cmd run build
npm.cmd run preview
```

For browser tests, install the Chromium binary once. The suite builds the production app and uses a separate test port and isolated browser contexts.

```powershell
npx.cmd playwright install chromium
npm.cmd test
```

User-facing copy lives in `src/text.ts`. The workspace model, folder tree, filename rules, selection and draft history live in `model.ts`, `folders.ts`, `auto.ts`, `selection.ts` and `history.ts`. Persistence, previews, PDF merging, duplicates and export have separate modules.

## Deploy for free as a static site

The included **Coursefold-site.zip** contains only the built site. The student's **Coursefold.zip** contains personal files and should stay on their laptop.

1. To rebuild after code changes, run `npm.cmd run package:site`. This refreshes `dist` and the site archive.
2. In the Cloudflare dashboard, open **Workers & Pages**. Start a new Pages application and choose the drag-and-drop upload option.
3. Enter a project name and upload **Coursefold-site.zip** or the **dist** folder. Select **Deploy site** and open the generated HTTPS URL.
4. Keep analytics and third-party scripts disabled. No environment variables, database, server functions or app login are required. Only the person publishing the site needs a hosting account.

Cloudflare documents the [direct upload workflow](https://developers.cloudflare.com/pages/get-started/direct-upload/) and [free-plan limits](https://developers.cloudflare.com/pages/platform/limits/). Hosting under a new URL creates a separate browser session. Local session data is never included in the deployment.
#   F o l d e r M a n a g e r  
 