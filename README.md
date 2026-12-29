<p align="center">
  <img src="public/mark.svg" width="68" height="68" alt="">
</p>

<h1 align="center">Coursefold</h1>

<p align="center">
  Organize a semester of course files in your browser and download a clean ZIP.<br>
  Your files stay on your computer. Your original folders stay untouched.
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/guide.md">User guide</a> ·
  <a href="docs/guide.md#keyboard-shortcuts">Shortcuts</a> ·
  <a href="docs/development.md">Build and deploy</a>
</p>

![Coursefold in dark mode showing the Analyse course, original and proposed filenames, a linked solution and a two-page PDF preview](docs/workspace.png)

## Quick start

Use **Node.js 24** with npm and a recent desktop browser. Coursefold is designed for screens at least **1280 pixels wide**.

```sh
git clone https://github.com/Ayoub0257/FolderManager.git
cd FolderManager
npm ci
npm run dev
```

Open [Coursefold on localhost](http://127.0.0.1:48651/) and select **Try sample files** to explore the workspace. If you downloaded the repository as a ZIP, extract it and run the two npm commands inside the project folder.

> [!TIP]
> On Windows, you can use `npm.cmd` in PowerShell. To use the [Windows launcher](docs/development.md#windows-launcher), build the app once with `npm run build` and install Python 3.

## From a messy folder to an organized ZIP

1. **Import** a folder or drag in files. Browse subfolders in Explorer and preview PDFs and images beside the file list.
2. **Organize** by dragging files into courses or choosing **Auto-organize**. The app suggests folders from filenames and puts uncertain matches in **Others**.
3. **Review** the proposed names and folders. Make edits, cancel the draft, or choose **Approve & review ZIP**.
4. **Download** a new archive. Coursefold flags conflicting names and adds a suffix to keep both files.

A ZIP might look like this after you group files by course and link an exercise to its solution.

```text
Coursefold.zip
├── Analyse/
│   ├── td/
│   │   ├── analyse_td1.pdf
│   │   └── analyse_td2.png
│   └── solution/
│       └── analyse_td1_solution.jpg
├── Mécanique/
│   └── exam/
│       └── examen_2025.pdf
└── Others/
    └── 54547256.png
```

## Workspace tools

| Task | What you can do |
| --- | --- |
| Rename a set | Number files in selection order, drag to reorder and compare old and new names before applying. |
| Match solutions | Link answers to TDs or exams and filter for exercises that still need a solution. |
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
