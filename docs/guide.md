[Coursefold](../README.md) / User guide

# Organize your course files

Choose **Try sample files** and then **Auto-organize** for a practice run. The example has lecture notes, an exercise, its solution and a file with an unclear name. Use **Exit sample** in the footer before adding your own files. Adding your own files during practice keeps both sets together.

Choose **How it works** for a short guide from any screen. To start fresh after importing your own files, download any changes you want to keep, then choose **Clear session**. This removes all courses, files and history from the current browser workspace.

![The Coursefold start screen with buttons to choose files, choose a folder, try sample files or set up folders first](welcome.png)

## Import and browse

Use **FR** or **EN** in the header to switch between French and English. Coursefold remembers the language in this browser. Switching languages keeps your current view, filenames and ZIP paths.

Drop files or folders into the window, or use **Choose files** or **Choose folder**. You can also **Set up folders first**. Coursefold preserves nested folders. Loose files start in **Unsorted**. Use **Add files** to import more later.

- **Folders** shows the tree and file counts. Hover over the tree or tab to its controls to reveal **New file**, **New folder**, **Add course** and **Collapse folders**. Use **New file** to import into the open folder or write a text file. The wrench opens **Tools**. Drag a folder onto the **Folders** heading to move it to the top level.
- **Files** shows each filename and its type. Hover over the name to see its source path and current folder. To open that folder, select the file and choose **More options** → **Show in folder**. Click a row to preview it. Checkboxes keep a selection across searches and folder changes. Review it under **Selected files** and use **Clear** to deselect everything.
- **Preview** lets you scroll through PDFs, zoom, rotate and expand the view. Dark mode is the default. The sun or moon in the header switches themes, and the PDF toolbar adjusts page brightness separately.

On wide screens, drag either divider to resize the columns. Double-click a divider to reset the layout. On smaller screens, use the **Folders**, **Files** and **Preview** tabs. The eye beside a file opens its preview.

## Choose a filing method

### Check the colored labels

Coursefold suggests a type from each filename as soon as you import it. **Cours** is blue, **TD** is red, **Solution** is green, **Exam** is orange and **Other** is gray. Custom categories use purple. You can filter by these labels before organizing.

Click the label on the right of a file to change it. When reading a document on a phone or in the expanded preview, use the label above the filename. To change several files together, check them and choose **Type** in the bottom bar.

A checkmark means you chose the type. It takes priority over the filename until you choose **Auto-detect**. Loose files stay in place until you organize them. In a course or a suggested category folder, changing the label updates the destination right away. **Undo** restores the previous label, folder and any affected links or pins.

### Organize by filename

Choose **Auto-organize** to create an editable draft. Coursefold uses your labels and looks for course names, short prefixes and category names in English, French and Arabic filenames. File contents stay out of the classification process.

| Input | Proposed location |
| --- | --- |
| `Analyse_TD1.pdf` | `Analyse/td/` |
| `TD1_Analyse.pdf` | `Analyse/td/` |
| `Analyse_série2.pdf` | `Analyse/td/` |
| `TP3_Physique.pdf` | `Physique/td/` |
| `Analyse_TD1_solution.jpg` | `Analyse/solution/` |
| `Mécanique_examen2.pdf` | `Mécanique/exam/` |
| `DS1_Algèbre.pdf` | `Algèbre/exam/` |
| `Droit_partiel.pdf` | `Droit/exam/` |
| `Économie_rattrapage.pdf` | `Économie/exam/` |
| `EM2_ExamenRattrapage.pdf` | `EM 2/exam/` |
| `ER_EM1.pdf` | `EM 1/exam/` |
| `Analyse_Normal.pdf` | `Analyse/exam/` |
| `Physique_juin_2025.pdf` | `Physique/exam/` |
| `TD2.pdf` | `td/` |
| `54547256.png` | `Others/` |

Coursefold recognizes **ER** for a resit and **Normal** or **Session normale** for the regular exam session. It also suggests Exam for a month name in French, English or Arabic. Explicit categories take priority, so `Analyse_TD2_juin.pdf` stays in TD.

The draft links a solution when there is a unique matching exercise name. For example, `Analyse_TD1_corrigé.pdf` can link to `Analyse_TD1.pdf` and keep its filename. Pinned files wait for your choice.

Review **Others** for ambiguous names. Use **Move** or drag and rename items in **Suggested folders**. **Cancel preview** restores the earlier workspace. **Approve & review ZIP** accepts the draft as one undoable change. Refreshing the page resumes a saved draft.

### Organize by folder or course

Use **New folder** for an ordinary folder or **Add course** for a folder that comes with subfolders for lecture notes (Cours), exercises (TD), solutions, exams and other material.

Check files, choose **Move**, then pick **Folder** to use an exact destination or create a new folder. Choose **Course & category** to file material by subject and purpose. For example, the Analyse course and Exam category put files in `Analyse/exam/`. Moving to a course alone keeps the current category. Assigning only a category to a file without a course keeps its folder unchanged.

### Merge two courses

Drag **EM 2** onto **EM 1** in the folder tree to combine them under **EM 1**. Each TD joins the other TDs, exams join exams, and notes join Cours. Solutions and custom categories follow the same rule. File names and existing links stay intact. **Undo** restores both courses in one step.

On a phone, open the **EM 2** menu, choose **Move folder**, select **EM 1** and tap **Merge courses**. Dropping an ordinary folder onto another folder still nests it.

### Find material across courses

Open **All files** → **Filter** → **Exam** to see exams from every course. Open **Filter** again and choose **PDFs** to narrow the list to PDF exams. To search within one course, open that course before filtering. Remove a filter with the × next to its name.

| Control | What changes |
| --- | --- |
| **Filter** → **Exam** | Shows exams in the current view. Every file stays in place. |
| **Move** → **Course & category** | Assigns a course or category to the selected files and updates their destinations in the ZIP. |
| **Filter** → **Add category** | Creates a shared category, such as Lab, with a subfolder in every course. |

### Group by extension

**Tools** → **Group by extension** moves every matching file in the workspace, including files outside the current view. For example, choosing `.pdf` also matches `.PDF`. You can select an existing destination or create a folder. Hidden duplicates and files in **Decide later** stay where they are.

## Rename files and link answers

1. Check files in the order you want them numbered.
2. Choose **Batch rename**, a course and a category.
3. Review the suggested starting number. Coursefold finds the first available consecutive range. Adjust it or drag the rows to reorder them.
4. Choose **Apply changes**. An Analyse exercise set might become `analyse_td1.pdf` and `analyse_td2.png`.

### Pin to match

1. Click the pin beside an unlinked TD, exam or solution. Your files and selection stay in place. If Coursefold cannot tell the file type, choose **Move** → **Course & category** to set it.
2. Find your pins under **Waiting for a match** below Preview. On a phone, tap **Pinned** at the bottom. Click a thumbnail to preview it.
3. Choose **Solves…** on a solution or **Solved by…** on a TD or exam. Only compatible pins appear. The same course and number earn a **Likely match** label. Choose a file to link it. On desktop, you can also drag a file onto its matching pin.

Linking removes both files from the waiting list. **Undo** restores the previous pins and names. Click a pin again to unpin without linking.

You can also check both files and choose **Tools** → **Link solution**. Select **TD** or **Exam** and confirm which file contains the solution. An exercise named `analyse_td1.pdf` gives its answer a name such as `analyse_td1_solution.jpg`.

Renaming the exercise updates the linked solution. Renaming the answer independently breaks the link. Use **Filter** to find TDs or exams without solutions.

## Decide later

Click the clock beside a file, drag files into **Decide later**, or check several files and choose **More options** → **Decide later**. On a phone, tap **Decide later** at the bottom to open the tray.

The tray keeps files out of the folder list and Auto-organize while you decide. **Others** is a regular folder. Choose **Return** or drag a file back to the file list to restore its previous location. To choose a new location, use the folder button or drag the file onto a folder.

The export summary warns you about remaining tray files and shows where they will appear in the ZIP. You can cancel to sort them first. Pins and tray moves support undo and save with your session. **Clear session** clears both.

## Merge documents

Open **Tools** → **Merge PDFs** to choose documents. To include images, check the files in the main list and choose **Merge**.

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
