<p align="center">
  <img src="public/mark.svg" width="68" height="68" alt="">
</p>

<h1 align="center">Coursefold</h1>

<p align="center">
  Sort lecture notes, exercises, solutions and exams into course folders.<br>
  Review the result and download one ZIP. Your original files stay untouched.
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#try-the-sample">Try the sample</a> ·
  <a href="docs/guide.md">User guide</a> ·
  <a href="docs/guide.md#keyboard-shortcuts">Shortcuts</a> ·
  <a href="docs/development.md">Build and deploy</a>
</p>

![Coursefold showing the Analyse course, filenames and ZIP destinations, a linked solution and a PDF preview](docs/workspace.png)

## Quick start

To run Coursefold locally, install **Node.js 24** with npm and open a terminal.

```sh
git clone https://github.com/Ayoub0257/FolderManager.git
cd FolderManager
npm ci
npm run dev
```

Open [Coursefold on localhost](http://127.0.0.1:48651/) in a recent browser. If you downloaded the repository as a ZIP, extract it and run the two npm commands inside the project folder.

> [!TIP]
> On Windows, you can use `npm.cmd` in PowerShell. To use the [Windows launcher](docs/development.md#windows-launcher), build the app once with `npm run build` and install Python 3.

## Try the sample

1. On the [start screen](docs/welcome.png), choose **Try sample files** to load four practice documents.
2. Choose **Auto-organize**. Coursefold reads the filenames, suggests folders and links the exercise to its solution.
3. Open **1 in Others** to see the one file whose name gives no clues. You can move it, rename it or leave it there.
4. Choose **Approve & review ZIP**, then **Download ZIP**. Use **Exit sample** before starting with your own files.

If you accept the suggestions as they are, the sample ZIP contains these files.

```text
Coursefold.zip
├── Analyse/
│   ├── cours/
│   │   └── Analyse_cours1.png
│   ├── td/
│   │   └── Analyse_TD1.pdf
│   └── solution/
│       └── Analyse_TD1_solution.jpg
└── Others/
    └── 54547256.png
```

## Organize your own files

Use **FR** or **EN** in the header to switch languages. Hover over **Folders** to add a file, folder or course. The wrench beside **Folders** opens **Merge PDFs**, **Link solution** and **Group by extension**.

Drop files or a folder onto the start screen, or choose **Set up folders first**. On smaller screens, use the **Folders**, **Files** and **Preview** tabs. **How it works** opens a short guide from either screen.

| I want to… | Where to go |
| --- | --- |
| Create my own folder structure | **New folder** creates a folder wherever you choose. |
| Set up a course | **Add course** creates subfolders for lecture notes (Cours), exercises (TD), solutions, exams and other material. |
| Correct a file type | Click its colored label, or check several files and choose **Type**. **Auto-organize** respects your choice. Choose **Auto-detect** to use filename suggestions again. |
| Combine two courses | Drag one course onto another to merge their files by category. **Undo** restores both courses. |
| File an exam under Analyse | Check the file and choose **Move** → **Course & category** → **Analyse** and **Exam**. The ZIP path becomes `Analyse/exam/`. |
| See exams from every course | Open **All files** → **Filter** → **Exam**. Choose **PDFs** to narrow the list further. |
| Check the final result | Choose **Export ZIP** to review the full workspace. Filters only change the list you see. |

## Workspace tools

| Task | What you can do |
| --- | --- |
| Rename a set | Number files in selection order, drag to reorder and compare old and new names before applying. |
| Match solutions | Pin either a TD, exam or solution. Choose a match on the other file or drag it onto the pin. **Link solution** still works with two checked files. |
| Set files aside | Use the clock beside a file to move it to **Decide later**. Return it, move it to a folder or include it in the ZIP for later review. |
| Merge documents | Combine PDFs and images, reorder whole files or individual pages, and rotate images. |
| Group files | Move all files with a chosen extension into one folder, even across subfolders. |
| Review duplicates | Find byte-for-byte matches by content, hide extra copies from the ZIP and restore them later. |

PDF, JPEG, PNG and WebP files have previews. Other formats stay in the file list and export with their original extensions. French and Arabic filenames are supported.

## Privacy and storage

Coursefold has no backend, accounts or analytics. All document processing runs in the browser using bundled libraries. The app saves a working copy of your files and edit history in IndexedDB so you can resume after refreshing.

Use the same browser profile and site address to resume. **Clear session** removes the saved workspace after confirmation. Export a ZIP first if you want to keep the changes.

## Development

Built with React, TypeScript and Vite. PDF.js renders previews, PDFium handles additional PDF inputs, pdf-lib creates PDFs and JSZip writes the archive.

See the [development guide](docs/development.md) for browser tests, project structure, production builds and free static hosting.
