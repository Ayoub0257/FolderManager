[Coursefold](../README.md) / User guide

# Organize your course files

Start with **Try sample files** for a practice session. To start fresh later, export any changes you want to keep, then choose **Clear session** in the footer. This removes all courses, files and history from the current browser workspace.

## Import and browse

Drop files or folders into the window, or open **Add files** and choose **Choose files** or **Choose folder**. Coursefold preserves nested folders in Explorer. Loose files start in **Unsorted**.

- **Explorer** shows the folder tree and file counts. Create folders with the folder-plus icon. Drag files or folders onto their new parent, or drop a folder on the Explorer heading to move it to the top level.
- **File list** shows current and proposed names. Hover over a current name to see its source path. Clicking a row changes the preview. Checkboxes keep a selection across searches and folder changes. Review it under **Selected files** and use **Clear** to deselect everything.
- **Preview** lets you scroll through PDFs, zoom, rotate and expand the view. Dark mode is the default. The sun or moon in the header switches themes, and the PDF toolbar adjusts page brightness separately.

Drag either divider to resize the columns. Double-click a divider to reset the layout.

## Choose a filing method

### Organize by filename

Choose **Auto-organize** to create an editable draft. The rules look for course names, short prefixes and file types in English, French and Arabic. They use filenames only.

| Input | Proposed location |
| --- | --- |
| `Analyse_TD1.pdf` | `Analyse/td/` |
| `Analyse_TD1_solution.jpg` | `Analyse/solution/` |
| `Mécanique_examen2.pdf` | `Mécanique/exam/` |
| `TD2.pdf` | `td/` |
| `54547256.png` | `Others/` |

Review **Others** for ambiguous names. Drag and rename items in the **Preview folder**. **Cancel preview** restores the earlier workspace. **Approve & review ZIP** accepts the draft as one undoable change. Refreshing the page resumes a saved draft.

### Organize by course or extension

Use **Add course** to create a course. Expand it to see its types, or use the plus beside **File types** to create a custom type. Drag files onto a course or type, or choose **Move**. Moving to a course alone keeps each file’s type.

**Group by extension** moves every matching file in the workspace, including files outside the current view. For example, choosing `.pdf` also matches `.PDF`. You can select an existing destination or create a folder. Hidden duplicates stay excluded.

## Rename files and link answers

1. Check files in the order you want them numbered.
2. Choose **Batch rename**, a course and a file type.
3. Review the suggested starting number. Coursefold finds the first available consecutive range. Adjust it or drag the rows to reorder them.
4. Choose **Apply changes**. An Analyse exercise set might become `analyse_td1.pdf` and `analyse_td2.png`.

To pair an exercise and answer, check both files and choose **Link solution**. Select **TD** or **Exam** and confirm which file contains the solution. An exercise named `analyse_td1.pdf` gives its answer a name such as `analyse_td1_solution.jpg`.

Renaming the exercise updates the linked solution. Renaming the answer independently breaks the link. Use **Filter** to find TDs or exams without solutions.

## Merge documents

Open **Merge PDFs** to choose documents. To include images, check the files in the main list and choose **Merge**.

- **Files** lets you reorder complete documents. **Sort by file name** places TD2 before TD10.
- **Pages** lets you drag individual pages and rotate images before combining them.
- **Create PDF** adds the result to the first selected file’s folder. The original inputs stay in the workspace and ZIP unless you clear the option to keep them.

If prompted, enter the PDF password in the merge dialog. A document can open for reading while requiring an owner password for page assembly. **Use another copy** substitutes a repaired or unrestricted PDF for this merge only. Coursefold checks passwords locally and discards them after use. The merged document opens without a password.

## Export and resume

**Duplicates** identifies identical files by content. The first copy stays visible. Hide extra copies to exclude them from the ZIP, or restore them later.

**Export ZIP** includes the full workspace, even files outside the current filter. Review the paths before choosing **Download ZIP**. Windows-incompatible names and collisions are highlighted. A suffix such as ` (2)` keeps both copies when two paths would otherwise clash.

Wait for **Saved locally** before closing the tab. Keep the same browser profile, address and port to return to your workspace. Use one tab at a time. Private browsing, clearing site data and browser storage limits can affect recovery. If a save warning appears, export your ZIP before leaving.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Preview a file | Click a row |
| Toggle a selection | Checkbox or Ctrl + click |
| Add a range | Shift + click |
| Select all matching files | Ctrl + A |
| Move to a numbered course | 1–9 |
| Rename a file or folder | F2 or double-click |
| Save and edit the next filename | Enter |
| Cancel an edit | Esc |
| Focus search | `/` |
| Undo | Ctrl + Z |
| Redo | Ctrl + Y or Ctrl + Shift + Z |

Workspace shortcuts pause while you type in an input field.
