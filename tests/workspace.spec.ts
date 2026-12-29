import { test, expect, type Page } from '@playwright/test'
import { PDFDocument, PDFName } from 'pdf-lib'
import { readFileSync } from 'node:fs'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const file = (name: string, data = name) => ({
  name,
  mimeType: 'application/octet-stream',
  buffer: Buffer.from(data),
})
async function sample(p: Page) {
  await button(p, 'Try sample files').click()
  await expect(p.locator('.file-row')).toHaveCount(4)
}
test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(button(page, 'Try sample files')).toBeVisible()
})

test('sample previews, zoom, scroll, rotate, search and resize', async ({ page: p }, info) => {
  await p.screenshot({ path: info.outputPath('empty.png') })
  await sample(p)
  await expect(p.locator('.paper canvas').first()).toHaveAttribute('width', /[1-9]/)
  await button(p, 'Next page').click()
  await expect(p.locator('.pager')).toContainText('2 / 2')
  await button(p, 'Zoom in').click()
  await expect(button(p, 'Fit width')).toHaveText('125%')
  await p.locator('.file-row').nth(1).click()
  await expect(p.locator('.picture img')).toBeVisible()
  await button(p, 'Rotate preview').click()
  await expect(p.locator('.picture img')).toHaveAttribute('style', /90deg/)
  await p.getByPlaceholder(/Search files/).fill('5454')
  await expect(p.locator('.file-row')).toHaveCount(1)
  await p.keyboard.press('Control+a')
  await p.keyboard.press('Backspace')
  await expect(p.locator('.file-row')).toHaveCount(4)
  const before = await p.locator('aside').boundingBox()
  await p.locator('.handle').first().press('ArrowRight')
  expect((await p.locator('aside').boundingBox())!.width).toBeGreaterThan(before!.width)
})

test('unsupported, bad and locked files and virtual scrolling', async ({ page: p }) => {
  await p
    .locator('input[type=file]')
    .first()
    .setInputFiles([
      file('a.xls'),
      file('broken.pdf'),
      { ...file('locked.pdf'), buffer: readFileSync('tests/fixtures/locked.pdf') },
      ...Array.from({ length: 497 }, (_, i) => file('file' + i + '.txt')),
    ])
  await expect(p.locator('h1')).toContainText('500')
  expect(await p.locator('.file-row').count()).toBeLessThan(25)
  await expect(p.locator('.stage')).toContainText('No preview')
  await p.locator('.file-row').nth(1).click()
  await expect(p.locator('.stage')).toContainText('damaged')
  await p.locator('.file-row').nth(2).click()
  await expect(p.locator('.stage')).toContainText('password-protected')
  await p.locator('.files').evaluate((el) => (el.scrollTop = el.scrollHeight))
  await expect(p.locator('.file-row').last()).toContainText('file496')
})

test('folder picker keeps nested paths and external drop appends files', async ({ page: p }, info) => {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const folder = info.outputPath('nested')
  mkdirSync(folder + '/inner', { recursive: true })
  const doc = await PDFDocument.create()
  doc.addPage()
  writeFileSync(folder + '/inner/td1.pdf', await doc.save())
  await p.locator('input[webkitdirectory]').setInputFiles(folder)
  await expect(p.locator('.file-info bdi')).toHaveAttribute('title', /nested\/inner\/td1.pdf/)
  await p.evaluate(() => {
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File(['ok'], 'notes.txt'))
    document.querySelector('.center')!.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true }))
  })
  await expect(p.locator('.file-row')).toHaveCount(2)
})
async function addCourse(p: Page, name = 'Analyse') {
  await button(p, 'Add course').click()
  await p.getByLabel('Course name').fill(name)
  await p.getByLabel('Course name').press('Enter')
}
test('courses, new categories, selection, moves and typing guards', async ({ page: p }) => {
  await sample(p)
  await addCourse(p)
  await addCourse(p, 'Mécanique')
  const rows = p.locator('.file-row')
  await rows.nth(1).click({ modifiers: ['Control'] })
  await p.keyboard.press('1')
  await expect(p.locator('.course-count').first()).toHaveText('2')
  await rows.nth(3).click({ modifiers: ['Shift'] })
  await expect(p.locator('.selected')).toHaveCount(4)
  await rows.first().getByRole('checkbox').uncheck()
  await expect(p.locator('.selected')).toHaveCount(3)
  await button(p, 'Expand Mécanique').click()
  await rows.nth(2).dragTo(p.locator('.branches .nav').nth(1))
  await expect(p.locator('.branches .nav').nth(1)).toContainText('3')
  await p.keyboard.press('Control+a')
  await expect(p.locator('.selected')).toHaveCount(4)
  await button(p, 'Filter').click()
  await button(p, 'Add category').click()
  await p.getByLabel('Category name').pressSequentially('Lab1')
  await p.getByLabel('Category name').press('Enter')
  await expect(p.locator('.course-count').first()).toHaveText('1')
  await button(p, 'Move').click()
  await button(p, 'Course & category').click()
  await p.locator('dialog select').last().selectOption('Lab1')
  await p.locator('dialog button.primary').click()
  await expect(rows.first()).toContainText('Lab1')
  await button(p, 'Course options for Analyse').click()
  await button(p, 'Rename course').click()
  await p.getByLabel('Course name').fill('Algèbre')
  await button(p, 'Save').click()
  await button(p, 'Course options for Algèbre').click()
  await button(p, 'Delete course').click()
  await button(p, 'Delete').click()
  await expect(rows.first()).toContainText('Unsorted')
})
test('F2 validation, advance, click order, reorder, numbering and solution links', async ({
  page: p,
}, info) => {
  await sample(p)
  await addCourse(p)
  const rows = p.locator('.file-row')
  await p.keyboard.press('F2')
  const editor = p.locator('.edit-name')
  await editor.fill('bad:name')
  await editor.press('Enter')
  await expect(editor).toHaveAttribute('aria-invalid', 'true')
  await editor.fill('رياضيات')
  await editor.press('Enter')
  await expect(rows.first()).toContainText('رياضيات.pdf')
  await expect(editor).toHaveValue('Analyse_TD1_solution')
  await editor.press('Escape')
  await rows.nth(3).click()
  await rows.nth(0).click({ modifiers: ['Control'] })
  await rows.nth(2).click({ modifiers: ['Control'] })
  await button(p, 'Batch rename').click()
  await p.locator('dialog select').last().selectOption('td')
  const order = p.locator('.reorder .order-row')
  await expect(order.first()).toContainText('54547256.png')
  await order.first().dragTo(order.nth(1))
  await expect(order.first()).toContainText('analyse_td1.pdf')
  await button(p, 'Apply changes').click()
  await expect(rows.nth(3)).toContainText('analyse_td2.png')
  await expect(rows.nth(2)).toContainText('analyse_td3.png')
  await expect(p.locator('.selected')).toHaveCount(3)
  await button(p, 'Clear selection').click()
  await rows.nth(1).click()
  await button(p, 'More options').click()
  await button(p, 'Batch rename').click()
  await p.locator('dialog select').last().selectOption('td')
  await expect(p.getByLabel('Start number')).toHaveValue('4')
  await button(p, 'Cancel').click()
  await button(p, 'Link solution').click()
  await p.getByLabel('TD or exam').selectOption({ label: 'analyse_td1.pdf' })
  await p.locator('dialog button.primary').click()
  await expect(rows.nth(1)).toContainText('analyse_td1_solution.jpg')
  await rows.first().click()
  await p.screenshot({ path: info.outputPath('filled.png') })
  await p.keyboard.press('F2')
  await editor.fill('Algèbre1')
  await editor.press('Enter')
  await editor.press('Escape')
  await expect(rows.nth(1)).toContainText('Algèbre1_solution.jpg')
  await button(p, 'Filter').click()
  await button(p, 'TDs without a solution').click()
  await expect(rows).toHaveCount(2)
})
async function exportZip(p: Page) {
  const { default: JSZip } = await import('jszip')
  const pending = p.waitForEvent('download')
  await button(p, 'Download ZIP').click()
  const path = await (await pending).path()
  return JSZip.loadAsync(readFileSync(path))
}
test('ZIP preserves originals, handles case-insensitive clashes and Unicode folder names', async ({
  page: p,
}) => {
  await p
    .locator('input[type=file]')
    .first()
    .setInputFiles([
      file('note.XLS', 'raw1'),
      file('NOTE.xls', 'raw2'),
      file('أرقام.TXT', 'مرحبا'),
      file('a?.png', 'test'),
    ])
  await addCourse(p, 'Mécanique')
  await p.locator('.file-row').nth(2).click()
  await p.keyboard.press('1')
  await button(p, 'Export ZIP').click()
  await expect(p.locator('dialog p.warning')).toBeVisible()
  const zip = await exportZip(p)
  expect(Object.keys(zip.files)).toEqual([
    'Unsorted/note.XLS',
    'Unsorted/NOTE (2).xls',
    'Mécanique/other/أرقام.TXT',
    'Unsorted/a_.png',
  ])
  expect(await zip.file('Unsorted/NOTE (2).xls')!.async('text')).toBe('raw2')
  expect(await zip.file('Mécanique/other/أرقام.TXT')!.async('text')).toBe('مرحبا')
})
test('undo and redo full actions, keep typing local and discard stale redo', async ({ page: p }) => {
  await sample(p)
  await addCourse(p)
  await p.keyboard.press('1')
  const count = p.locator('.course-count')
  await expect(count).toHaveText('1')
  await p.keyboard.press('Control+z')
  await expect(count).toHaveText('0')
  await button(p, 'Undo').click()
  await expect(count).toHaveCount(0)
  await button(p, 'Undo').click()
  await expect(button(p, 'Try sample files')).toBeVisible()
  await p.keyboard.press('Control+Shift+z')
  await p.keyboard.press('Control+y')
  await button(p, 'Redo').click()
  await expect(count).toHaveText('1')
  await p.getByPlaceholder(/Search files/).pressSequentially('3')
  await p.keyboard.press('Control+z')
  await expect(count).toHaveText('1')
  await p.locator('.file-row').first().click()
  await button(p, 'More options').click()
  await button(p, 'Remove from session').click()
  await expect(p.locator('.file-row')).toHaveCount(3)
  await button(p, 'Undo').click()
  await expect(p.locator('.file-row')).toHaveCount(4)
  await addCourse(p, 'Algèbre')
  await expect(button(p, 'Redo')).toBeDisabled()
})
test('merge reorders PDF and image pages and undo restores the sources', async ({ page: p }) => {
  await sample(p)
  await p
    .locator('.file-row')
    .nth(2)
    .click({ modifiers: ['Shift'] })
  await button(p, 'Merge').click()
  const sheets = p.locator('.sheets .order-row')
  await expect(sheets).toHaveCount(4)
  await sheets.last().dragTo(sheets.first())
  await expect(sheets.first()).toContainText('Analyse_cours1.png')
  await p.getByLabel('PDF name').fill('Notes')
  await p.locator('dialog input[type=checkbox]').uncheck()
  await button(p, 'Create PDF').click()
  await expect(p.locator('.file-row')).toHaveCount(2)
  await expect(p.locator('.pager')).toContainText('1 / 4')
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  const pdf = await PDFDocument.load(await zip.file('Unsorted/Notes.pdf')!.async('uint8array'))
  expect(pdf.getPages().map((page) => page.getWidth())).toEqual([800, 510, 510, 800])
  await p.keyboard.press('Control+z')
  await expect(p.locator('.file-row')).toHaveCount(4)
  await p.keyboard.press('Control+y')
  await expect(p.locator('.file-row')).toHaveCount(2)
})
test('exact content duplicates can be hidden, restored and promoted', async ({ page: p }) => {
  await p
    .locator('input[type=file]')
    .first()
    .setInputFiles([file('same.txt', 'abc'), file('different.bin', 'abc'), file('same.txt', 'abd')])
  const nav = p.locator('aside button').filter({ hasText: 'Duplicates' })
  await expect(nav).toContainText('1')
  await nav.click()
  await expect(p.locator('.file-row')).toHaveCount(1)
  await expect(p.locator('.file-row')).toContainText('different.bin')
  await button(p, 'Hide all copies').click()
  await button(p, 'Export ZIP').click()
  await expect(p.locator('dialog')).toContainText('Hidden duplicates')
  const zip = await exportZip(p)
  expect(Object.keys(zip.files)).toEqual(['Unsorted/same.txt', 'Unsorted/same (2).txt'])
  await button(p, 'Restore all copies').click()
  await expect(button(p, 'Hide all copies')).toBeVisible()
  await button(p, 'Undo').click()
  await expect(button(p, 'Restore all copies')).toBeVisible()
  await p.locator('aside button').filter({ hasText: 'All files' }).click()
  await expect(p.locator('.file-row')).toHaveCount(2)
  await p.locator('.file-row').first().click()
  await button(p, 'More options').click()
  await button(p, 'Remove from session').click()
  await expect(nav).toContainText('0')
  await expect(p.locator('.file-row')).toHaveCount(2)
  await expect(p.locator('.file-row').first()).toContainText('different.bin')
})
test('IndexedDB restores bytes, ordered selection, courses and history, and clear purges it all', async ({
  page: p,
}) => {
  await sample(p)
  await addCourse(p)
  const rows = p.locator('.file-row')
  await rows.nth(2).click({ modifiers: ['Control'] })
  await p.keyboard.press('1')
  const status = p.getByRole('status')
  await expect(status).toContainText('Saved locally')
  await p.reload()
  await expect(p.locator('.selected')).toHaveCount(2)
  await expect(p.locator('.course-count')).toHaveText('2')
  await expect(p.locator('.picture img')).toBeVisible()
  await button(p, 'Undo').click()
  await expect(p.locator('.course-count')).toHaveText('0')
  await button(p, 'Redo').click()
  await rows.first().click()
  await expect(p.locator('.pager')).toContainText('1 / 2')
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  expect(
    (
      await PDFDocument.load(await zip.file('Analyse/other/Analyse_TD1.pdf')!.async('uint8array'))
    ).getPageCount(),
  ).toBe(2)
  await button(p, 'Exit sample').click()
  await p.locator('button.destructive').click()
  await expect(button(p, 'Try sample files')).toBeVisible()
  await p.reload()
  await expect(button(p, 'Try sample files')).toBeVisible()
  await expect(button(p, 'Undo')).toHaveCount(0)
  await p.keyboard.press('Control+z')
  await expect(button(p, 'Try sample files')).toBeVisible()
  await expect(p.locator('.course')).toHaveCount(0)
  expect(
    await p.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const db = indexedDB.open('coursefold')
          db.onsuccess = () => {
            const count = db.result.transaction('blobs').objectStore('blobs').count()
            count.onsuccess = () => resolve(count.result)
          }
        }),
    ),
  ).toBe(0)
})
test('1280px desktop, WEBP, static assets only, and source preservation', async ({ page: p }, info) => {
  const unexpected: string[] = []
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    const url = new URL(r.url())
    if (['blob:', 'data:'].includes(url.protocol)) return
    if (
      r.method() !== 'GET' ||
      url.origin !== 'http://127.0.0.1:5181' ||
      url.search ||
      !/^\/($|assets\/|pdfjs\/|mark\.svg$|favicon\.ico$)/.test(url.pathname)
    )
      unexpected.push(r.url())
  })
  await p.setViewportSize({ width: 1280, height: 720 })
  await p.reload()
  await expect(button(p, 'Try sample files')).toBeVisible()
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path: info.outputPath('small.png') })
  await sample(p)
  await expect(p.locator('.paper canvas').first()).toHaveAttribute('width', /[1-9]/)
  await p.keyboard.press('Control+a')
  await p
    .locator('.file-row')
    .first()
    .click({ modifiers: ['Control'] })
  await p
    .locator('.file-row')
    .first()
    .click({ modifiers: ['Control'] })
  await expect(p.locator('.paper canvas').first()).toHaveAttribute('width', /[1-9]/)
  await p.screenshot({ path: info.outputPath('active.png') })
  expect(await p.locator('.actions').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  const encoded = await p.evaluate(() => {
    const el = document.createElement('canvas')
    el.width = 128
    el.height = 64
    const ctx = el.getContext('2d')!
    ctx.fillStyle = 'green'
    ctx.fillRect(0, 0, 128, 64)
    return el.toDataURL('image/webp').split(',')[1]
  })
  const source = Buffer.from(encoded, 'base64')
  await p
    .locator('input[type=file]')
    .first()
    .setInputFiles([{ name: 'confidential.WEBP', mimeType: 'image/webp', buffer: source }])
  await expect(p.locator('.picture img')).toBeVisible()
  await expect(p.locator('.selected')).toHaveCount(4)
  await button(p, 'Clear selection').click()
  await expect(p.locator('.selected')).toHaveCount(0)
  await p.getByRole('checkbox', { name: 'Select confidential.WEBP' }).check()
  await button(p, 'Rotate preview').click()
  await p
    .locator('.file-row')
    .first()
    .click({ modifiers: ['Control'] })
  await button(p, 'Merge').click()
  await button(p, 'Create PDF').click()
  await expect(p.locator('.file-row')).toHaveCount(6)
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  expect(await zip.file('Unsorted/confidential.WEBP')!.async('nodebuffer')).toEqual(source)
  const merged = await PDFDocument.load(await zip.file('Unsorted/Merged.pdf')!.async('uint8array'))
  expect(merged.getPageCount()).toBe(3)
  expect(merged.getPage(0).getRotation().angle).toBe(90)
  expect(unexpected).toEqual([])
  expect(errors).toEqual([])
})

test('second tab cannot overwrite a newer session', async ({ page: p, context }) => {
  await sample(p)
  await expect(p.getByRole('status')).toContainText('Saved locally')
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.locator('.file-row')).toHaveCount(4)
  await addCourse(p, 'Newest')
  await expect(p.getByRole('status')).toContainText('Saved locally')
  await addCourse(other, 'Older')
  await expect(other.getByRole('status')).toContainText('Another tab')
  await other.reload()
  await expect(other.locator('.course')).toContainText('Newest')
})
test('500 PDFs stay virtualized through fast scrolling, sorting, batch edits and reload', async ({
  page: p,
}, info) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.setViewportSize({ width: 1280, height: 720 })
  const doc = await PDFDocument.create()
  doc.addPage().drawText('TD')
  const data = Buffer.from(await doc.save())
  await p
    .locator('input[type=file]')
    .first()
    .setInputFiles(
      Array.from({ length: 500 }, (_, i) => ({
        name: 'td' + (500 - i) + '.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.concat([data, Buffer.from('\\n% ' + i)]),
      })),
    )
  await expect(p.locator('h1')).toContainText('500')
  await expect(p.locator('.thumb canvas').first()).toHaveAttribute('width', '150')
  await addCourse(p)
  await p.locator('.files').evaluate(async (el) => {
    for (let i = 0; i <= 20; i++) {
      el.scrollTop = (el.scrollHeight * i) / 20
      await new Promise(requestAnimationFrame)
    }
  })
  await expect(p.locator('.file-row').last()).toContainText('td1.pdf')
  expect(await p.locator('.file-row').count()).toBeLessThan(20)
  await button(p, 'Sort').click()
  await button(p, 'Original name (A–Z)').click()
  await expect(p.locator('.file-row').last()).toContainText('td500.pdf')
  await p.keyboard.press('Control+a')
  await expect(p.locator('.actions')).toContainText('500 selected')
  await button(p, 'Batch rename').click()
  await p.locator('dialog select').last().selectOption('td')
  await expect(p.locator('.reorder .order-row').last()).toContainText('analyse_td500.pdf')
  await button(p, 'Apply changes').click()
  await expect(p.locator('.course-count')).toHaveText('500')
  await expect(p.getByRole('status')).toContainText('Saved locally')
  await p.reload()
  await expect(p.locator('.file-row').first()).toContainText('analyse_td1.pdf')
  await expect(p.locator('.actions')).toContainText('500 selected')
  await expect(p.locator('.paper canvas').first()).toHaveAttribute('width', /[1-9]/)
  await p.screenshot({ path: info.outputPath('stress.png') })
  await button(p, 'Undo').click()
  await expect(p.locator('.course-count')).toHaveText('0')
  expect(errors).toEqual([])
})
test('directory drops read every directory batch and list recovers after zero matches', async ({
  page: p,
}) => {
  await p.evaluate(() => {
    const leaf = (n: number) => ({
      isFile: true,
      fullPath: '/Lecture/Week 1/' + n + '.txt',
      file: (done: (file: File) => void) => done(new File([String(n)], n + '.txt')),
    })
    const inner = {
      isFile: false,
      createReader: () => {
        const batches = [Array.from({ length: 100 }, (_, i) => leaf(i)), [leaf(100)], []]
        return { readEntries: (done: (list: unknown[]) => void) => done(batches.shift()!) }
      },
    }
    const outer = {
      isFile: false,
      createReader: () => {
        const batches = [[inner], []]
        return { readEntries: (done: (list: unknown[]) => void) => done(batches.shift()!) }
      },
    }
    const data = new DataTransfer()
    data.items.add(new File(['1'], '1.txt'))
    Object.defineProperty(data, 'items', { value: [{ webkitGetAsEntry: () => outer }] })
    document
      .querySelector('.center')!
      .dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true }))
  })
  await expect(p.locator('h1')).toContainText('101')
  const list = p.locator('.files')
  await list.evaluate((el) => (el.scrollTop = el.scrollHeight))
  await expect(p.locator('.file-info bdi').last()).toHaveAttribute('title', 'Lecture/Week 1/100.txt')
  const search = p.getByPlaceholder(/Search files/)
  await search.fill('zero matches')
  await expect(p.locator('.file-row')).toHaveCount(0)
  await search.clear()
  await expect(p.locator('.file-row').first()).toContainText('0.txt')
})

test('Windows reserved names are blocked and original extension case is kept', async ({ page: p }) => {
  await p
    .locator('input[type=file]')
    .first()
    .setInputFiles([file('notes.TXT', 'uncopied')])
  await button(p, 'Add course').click()
  const name = p.getByLabel('Course name')
  await name.fill('CON.txt')
  await expect(p.locator('dialog .primary')).toBeDisabled()
  await name.fill('رياضيات')
  await name.press('Enter')
  await p.keyboard.press('1')
  await p.keyboard.press('F2')
  const editor = p.locator('.edit-name')
  await editor.fill('nul')
  await editor.press('Enter')
  await expect(editor).toHaveAttribute('aria-invalid', 'true')
  await editor.fill('résumé.txt')
  await editor.press('Enter')
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  expect(await zip.file('رياضيات/other/résumé.TXT')!.async('text')).toBe('uncopied')
})
const folderRow = (p: Page, path: string) => p.locator('[data-folder="' + path + '"]')
async function upload(p: Page, names: string[]) {
  await p
    .locator('input[type=file]')
    .first()
    .setInputFiles(names.map((n) => file(n)))
  // The picker returns before hashing and the initial view reset finish.
  await expect(p.locator('.file-row')).toHaveCount(names.length)
}
async function newFolder(p: Page, name: string) {
  await button(p, 'New folder').click()
  await p.getByLabel('Folder name').fill(name)
  await button(p, 'Save').click()
}

test('a first visit offers help, folder setup and a sample that demonstrates the ZIP', async ({
  page: p,
}) => {
  await expect(p.locator('h1')).toContainText('Organize your course files')
  await expect(p.locator('aside, .preview, .toolbar')).toHaveCount(0)
  await button(p, 'How it works').click()
  await expect(p.locator('dialog')).toContainText('across courses')
  await button(p, 'Keyboard shortcuts').click()
  await expect(p.locator('dialog')).toContainText('Rename selection')
  await p.keyboard.press('Escape')
  await button(p, 'Set up folders first').click()
  await newFolder(p, 'Semester')
  await expect(folderRow(p, 'Semester')).toBeVisible()
  await button(p, 'Undo').click()
  await button(p, 'Back to start').click()
  await sample(p)
  await button(p, 'Auto-organize').click()
  await expect(p.locator('.file-row').first()).toContainText('Linked to Analyse_TD1_solution.jpg')
  await button(p, '1 in Others').click()
  await expect(p.locator('.file-row')).toContainText('54547256.png')
  await button(p, 'Approve & review ZIP').click()
  const zip = await exportZip(p)
  expect(Object.keys(zip.files)).toEqual([
    'Analyse/td/Analyse_TD1.pdf',
    'Analyse/solution/Analyse_TD1_solution.jpg',
    'Analyse/cours/Analyse_cours1.png',
    'Others/54547256.png',
  ])
})

test('category filters narrow the current view without moving files or limiting export', async ({
  page: p,
}) => {
  await upload(p, ['Analyse_exam.pdf', 'Algebra_exam.png', 'Analyse_TD1.png'])
  await button(p, 'Auto-organize').click()
  await button(p, 'Approve & review ZIP').click()
  await button(p, 'Cancel').click()
  const rows = p.locator('.file-row')
  const choose = async (name: string) => {
    await button(p, 'Filter').click()
    await p.locator('.toolbar .popup').getByRole('button', { name, exact: true }).click()
  }
  await expect(p.locator('aside')).not.toContainText('File types')
  await choose('Exam')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('Analyse / exam')
  await expect(rows.last()).toContainText('Algebra / exam')
  await choose('Images')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('Algebra_exam.png')
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  expect(Object.keys(zip.files)).toEqual([
    'Analyse/exam/Analyse_exam.pdf',
    'Algebra/exam/Algebra_exam.png',
    'Analyse/td/Analyse_TD1.png',
  ])
  await choose('TDs without a solution')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('Analyse_TD1.png')
  await button(p, 'Remove filter TDs without a solution').click()
  await expect(rows).toHaveCount(2)
  await button(p, 'Remove filter Images').click()
  await choose('Exam')
  await button(p, 'Remove filter Exam').click()
  await expect(rows).toHaveCount(3)
  await rows.first().locator('.folder-link').click()
  await expect(p.locator('h1')).toContainText('Analyse / exam')
  await button(p, 'Back to Analyse').click()
  await expect(rows).toHaveCount(2)
  await choose('Exam')
  await expect(rows).toHaveCount(1)
  await p.getByPlaceholder(/Search files/).fill('missing')
  await button(p, 'Clear filters').click()
  await expect(p.locator('h1')).toContainText('Analyse')
  await expect(rows).toHaveCount(2)
  await button(p, 'Back to All files').click()
  await expect(rows).toHaveCount(3)
})

test('Move creates a new folder and moves the checked files as a single undoable change', async ({
  page: p,
}) => {
  await upload(p, ['one.txt', 'two.txt', 'three.txt'])
  const rows = p.locator('.file-row')
  await rows.first().getByRole('checkbox').check()
  await rows.last().getByRole('checkbox').check()
  await button(p, 'Move').click()
  await p.getByLabel('Folder name').fill('Reading')
  await p.locator('dialog button.primary').click()
  await expect(folderRow(p, 'Reading').locator('.folder-count')).toHaveText('2')
  await expect(rows.nth(1)).toContainText('Unsorted')
  await button(p, 'Undo').click()
  await expect(folderRow(p, 'Reading')).toHaveCount(0)
  await expect(folderRow(p, 'Unsorted').locator('.folder-count')).toHaveText('3')
})

test('a course and category added inside Move are selected for the current files', async ({ page: p }) => {
  await upload(p, ['report.txt'])
  await button(p, 'Move').click()
  await button(p, 'Course & category').click()
  const move = p.getByRole('dialog', { name: 'Move 1 file' })
  await move.getByRole('button', { name: 'Add course' }).click()
  await p.getByLabel('Course name').fill('Biology')
  await p.getByLabel('Course name').press('Enter')
  await expect(move.getByRole('combobox', { name: 'Course' }).locator('option:checked')).toHaveText('Biology')
  await move.getByRole('button', { name: 'Add category' }).click()
  await p.getByLabel('Category name').fill('Lab')
  await p.getByLabel('Category name').press('Enter')
  await expect(move.getByRole('combobox', { name: 'Category' })).toHaveValue('Lab')
  await move.getByRole('button', { name: 'Move', exact: true }).click()
  await expect(p.locator('.file-row')).toContainText('Biology / Lab')
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  expect(Object.keys(zip.files)).toEqual(['Biology/Lab/report.txt'])
})

test('adding personal files ends sample guidance and keeps the normal clear confirmation', async ({
  page: p,
}) => {
  await sample(p)
  await expect(button(p, 'Exit sample')).toBeVisible()
  await p.locator('input[type=file]').first().setInputFiles(file('notes.txt'))
  await expect(button(p, 'Exit sample')).toHaveCount(0)
  await button(p, 'Clear session').click()
  await expect(p.locator('dialog')).toContainText('Remove all files')
  await button(p, 'Cancel').click()
  await expect(p.locator('.file-row')).toHaveCount(5)
})

test('phone layout switches between folders, files and preview without horizontal scrolling', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 740 })
  await sample(p)
  const noOverflow = async () => {
    expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  }
  await noOverflow()
  await expect(p.locator('aside')).toBeHidden()
  await button(p, 'Preview Analyse_TD1.pdf').click()
  await expect(p.locator('.paper canvas').first()).toHaveAttribute('width', /[1-9]/)
  await button(p, 'Folders').click()
  await expect(p.locator('aside')).toBeVisible()
  await folderRow(p, 'Unsorted').locator('.course-title').click()
  await expect(p.locator('h1')).toContainText('Unsorted')
  await p.getByRole('checkbox', { name: 'Select all' }).check()
  await noOverflow()
  await button(p, 'Auto-organize').click()
  await noOverflow()
  await button(p, 'Cancel preview').click()
  await button(p, 'Export ZIP').click()
  await expect(p.locator('dialog button.primary')).toBeVisible()
  await noOverflow()
})

test('dark mode and checked boxes survive previews, navigation, filters, edits and reload', async ({
  page: p,
}) => {
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'dark')
  await button(p, 'Light mode').click()
  await sample(p)
  const rows = p.locator('.file-row')
  await rows.nth(2).getByRole('checkbox').check()
  await rows.first().getByRole('checkbox').check()
  await rows.nth(3).click()
  await expect(p.locator('.selected')).toHaveCount(2)
  await p.getByPlaceholder(/Search files/).fill('nothingmatches')
  await expect(p.locator('.picked-count')).toContainText('2 outside this view')
  await button(p, 'Show checked files').click()
  await expect(rows.first()).toContainText('Analyse_cours1.png')
  await expect(rows).toHaveCount(2)
  await addCourse(p)
  await p.keyboard.press('1')
  await folderRow(p, 'Unsorted').locator('.course-title').click()
  await expect(p.locator('.selected')).toHaveCount(0)
  await expect(p.locator('.picked-count')).toContainText('2 selected')
  await p.getByRole('checkbox', { name: 'Select all' }).check()
  await expect(p.locator('.picked-count')).toContainText('4 selected')
  await p.getByRole('checkbox', { name: 'Select all' }).uncheck()
  await expect(p.locator('.picked-count')).toContainText('2 selected')
  await p.locator('aside button').filter({ hasText: 'All files' }).click()
  await expect(p.getByRole('status')).toContainText('Saved locally')
  await p.reload()
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(p.locator('.selected')).toHaveCount(2)
  await button(p, 'Dark mode').click()
  await button(p, 'Clear selection').click()
  await expect(p.locator('.file-row input:checked')).toHaveCount(0)
})

test('explorer keeps imported subfolders, renames and moves files and folders, blocks loops', async ({
  page: p,
}, info) => {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const dir = info.outputPath('Notes')
  mkdirSync(dir + '/Week', { recursive: true })
  writeFileSync(dir + '/Week/a.txt', 'original')
  writeFileSync(dir + '/b.txt', 'B')
  await p.locator('input[webkitdirectory]').setInputFiles(dir)
  await expect(folderRow(p, 'Notes/Week')).toBeVisible()
  if (!(await p.locator('aside .tree-file').filter({ hasText: 'a.txt' }).count()))
    await button(p, 'Expand Week').click()
  await p.locator('aside .tree-file').filter({ hasText: 'a.txt' }).locator('.tree-name').press('F2')
  await p.locator('aside .edit-name').fill('المعادلات')
  await p.locator('aside .edit-name').press('Enter')
  await folderRow(p, 'Notes/Week').locator('.course-title').press('F2')
  await p.getByLabel('Folder name').fill('Semaine')
  await button(p, 'Save').click()
  await newFolder(p, 'Archives')
  await folderRow(p, 'Notes/Semaine').dragTo(folderRow(p, 'Archives'))
  await expect(folderRow(p, 'Archives/Semaine')).toBeVisible()
  await p.locator('aside .tree-file').filter({ hasText: 'b.txt' }).dragTo(folderRow(p, 'Archives/Semaine'))
  await expect(folderRow(p, 'Archives/Semaine').locator('.folder-count')).toHaveText('2')
  await folderRow(p, 'Archives').dragTo(folderRow(p, 'Archives/Semaine'))
  await expect(p.getByRole('alert')).toContainText('inside itself')
  await button(p, 'Close').click()
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  expect(await zip.file('Archives/Semaine/المعادلات.txt')!.async('text')).toBe('original')
  expect(await zip.file('Archives/Semaine/b.txt')!.async('text')).toBe('B')
  expect(readFileSync(dir + '/Week/a.txt', 'utf8')).toBe('original')
})

test('extension grouping is case-insensitive, can create a folder and uses every matching file', async ({
  page: p,
}) => {
  await upload(p, ['Intro.PDF', 'notes.pdf', 'notes.txt', 'B.csv'])
  await newFolder(p, 'Readings')
  await p.getByPlaceholder(/Search files/).fill('Intro')
  await button(p, 'Group by extension').click()
  await p.getByLabel('Extension', { exact: true }).selectOption('.pdf')
  await p.getByLabel('Destination folder').selectOption({ label: 'Readings' })
  await button(p, 'Move 2 files').click()
  await expect(p.locator('.file-row')).toHaveCount(2)
  await button(p, 'Group by extension').click()
  await p.getByLabel('Extension', { exact: true }).selectOption('.txt')
  await p.locator('dialog').getByRole('button', { name: 'New folder' }).click()
  await p.getByLabel('Folder name').fill('Text')
  await button(p, 'Move 1 file').click()
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  expect(Object.keys(zip.files)).toEqual([
    'Readings/Intro.PDF',
    'Readings/notes.pdf',
    'Readings/Text/notes.txt',
    'Unsorted/B.csv',
  ])
})

test('auto-organize preview supports edit, cancel, reload, approval and single-step undo', async ({
  page: p,
}, info) => {
  await upload(p, [
    'Analyse_TD1.pdf',
    'Analyse_TD1_solution.jpg',
    'Mécanique_exam2.txt',
    '54547256.png',
    'Analyse_exam_td.png',
  ])
  await button(p, 'Auto-organize').click()
  await expect(p.locator('.draft-bar')).toBeVisible()
  await expect(button(p, 'Export ZIP')).toHaveCount(0)
  await expect(folderRow(p, 'Others').locator('.folder-count')).toHaveText('2')
  await expect(folderRow(p, 'Analyse/td')).toBeVisible()
  await p.screenshot({ path: info.outputPath('draft.png') })
  await p.locator('.file-row').nth(3).dragTo(folderRow(p, 'Analyse/td'))
  await expect(folderRow(p, 'Others').locator('.folder-count')).toHaveText('1')
  await button(p, 'Cancel preview').click()
  await expect(folderRow(p, 'Analyse')).toHaveCount(0)
  await expect(folderRow(p, 'Unsorted').locator('.folder-count')).toHaveText('5')
  await button(p, 'Auto-organize').click()
  await p.locator('.file-row').nth(3).dragTo(folderRow(p, 'Analyse/td'))
  await p.locator('.file-row').nth(3).dblclick()
  await p.locator('.edit-name').fill('Sheet')
  await p.locator('.edit-name').press('Enter')
  await p.keyboard.press('Escape')
  await expect(p.getByRole('status')).toContainText('Saved locally')
  await p.reload()
  await expect(p.locator('.draft-bar')).toBeVisible()
  await expect(button(p, 'Export ZIP')).toHaveCount(0)
  await button(p, 'Approve & review ZIP').click()
  const zip = await exportZip(p)
  expect(Object.keys(zip.files)).toEqual([
    'Analyse/td/Analyse_TD1.pdf',
    'Analyse/solution/Analyse_TD1_solution.jpg',
    'Mécanique/exam/Mécanique_exam2.txt',
    'Analyse/td/Sheet.png',
    'Others/Analyse_exam_td.png',
  ])
  expect(await zip.file('Analyse/td/Sheet.png')!.async('text')).toBe('54547256.png')
  await button(p, 'Undo').click()
  await expect(folderRow(p, 'Unsorted').locator('.folder-count')).toHaveText('5')
  await expect(p.locator('.file-row').nth(3)).not.toContainText('Sheet')
})
test('merge controls rotate images independently without rotating sources', async ({ page: p }, info) => {
  await sample(p)
  await p.getByRole('checkbox', { name: 'Select Analyse_TD1_solution.jpg' }).check()
  await p.getByRole('checkbox', { name: 'Select Analyse_cours1.png' }).check()
  await button(p, 'Merge').click()
  await button(p, 'Rotate image Analyse_TD1_solution.jpg').click()
  await button(p, 'Rotate image Analyse_cours1.png').click()
  await button(p, 'Rotate image Analyse_cours1.png').click()
  await p.screenshot({ path: info.outputPath('image-merge.png') })
  await button(p, 'Create PDF').click()
  await expect(p.locator('.file-row')).toHaveCount(5)
  await expect(p.locator('.selected')).toHaveCount(2)
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  const pdf = await PDFDocument.load(await zip.file('Unsorted/Merged.pdf')!.async('uint8array'))
  expect(pdf.getPages().map((page) => page.getRotation().angle)).toEqual([90, 180])
  await p.locator('.file-row').nth(1).click()
  await expect(p.locator('.picture img')).toHaveAttribute('style', /rotate\(0deg\)/)
})

test('PDF picker sorts complete multi-page files naturally, preserving their internal order', async ({
  page: p,
}, info) => {
  const items = await Promise.all(
    [10, 4, 1, 2].map(async (i) => {
      const pdf = await PDFDocument.create()
      pdf.addPage([i + 200, 300])
      pdf.addPage([i + 400, 600])
      return { ...file('TD' + i + '.pdf'), buffer: Buffer.from(await pdf.save()) }
    }),
  )
  await p.locator('input[type=file]').first().setInputFiles(items)
  await button(p, 'Merge PDFs').click()
  await button(p, 'Review order').click()
  await expect(p.locator('.sheets .order-row')).toHaveCount(4)
  await button(p, 'Sort by file name').click()
  await expect(p.locator('.sheets .order-row').first()).toContainText('TD1.pdf')
  await p.screenshot({ path: info.outputPath('pdf-merge.png') })
  await button(p, 'Pages').click()
  await expect(p.locator('.sheets .order-row')).toHaveCount(8)
  await button(p, 'Create PDF').click()
  await expect(p.locator('.file-row')).toHaveCount(5)
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  const pdf = await PDFDocument.load(await zip.file('Unsorted/Merged.pdf')!.async('uint8array'))
  expect(pdf.getPages().map((page) => page.getWidth())).toEqual([201, 401, 202, 402, 204, 404, 210, 410])
})

const pdfFixture = (name: string, fixture: string) => ({
  ...file(name),
  buffer: readFileSync('tests/fixtures/' + fixture + '.pdf'),
})

test('authorized PDF merging creates real pages with preserved text, order and source bytes', async ({
  page: p,
}, info) => {
  await p.setViewportSize({ width: 1280, height: 720 })
  const outside: string[] = []
  p.on('request', (r) => {
    if (
      !r.url().startsWith('http://127.0.0.1:5181/') &&
      !r.url().startsWith('blob:') &&
      !r.url().startsWith('data:')
    )
      outside.push(r.url())
  })
  const normal = await PDFDocument.create()
  normal.addPage([410, 500]).drawText('First demonstration page')
  const inputs = [
    pdfFixture('Chapitre 3.pdf', 'open'),
    pdfFixture('Chapitre 2 (é) تمرين.pdf', 'permission'),
    { ...file('Chapitre 1.pdf'), buffer: Buffer.from(await normal.save()) },
    pdfFixture('Chapitre 4.pdf', 'permitted'),
  ]
  await p.locator('input[type=file]').first().setInputFiles(inputs)
  await expect(p.locator('.file-row')).toHaveCount(4)
  await p.keyboard.press('Control+a')
  await button(p, 'Merge PDFs').click()
  const issues = p.locator('.merge-issue')
  const dialog = p.locator('dialog')
  await expect(issues).toHaveCount(2, { timeout: 12000 })
  await expect(dialog).toContainText('2 of 4 files ready')
  await expect(dialog).not.toContainText('damaged')
  await expect(dialog).not.toContainText('collection')
  await expect(p.getByPlaceholder('Owner password')).toHaveCount(1)
  await expect(p.getByPlaceholder('PDF password')).toHaveCount(1)
  await p.screenshot({ path: info.outputPath('pdf-access.png') })
  await p.getByPlaceholder('Owner password').fill('incorrect')
  await p.getByPlaceholder('Owner password').press('Enter')
  await expect(dialog).toContainText('Incorrect password')
  await expect(p.getByPlaceholder('Owner password')).toHaveValue('')
  await p.getByPlaceholder('Owner password').fill('permission-demo')
  await p.getByPlaceholder('Owner password').press('Enter')
  await expect(dialog).toContainText('3 of 4 files ready')
  await p.getByPlaceholder('PDF password').fill('open-demo')
  await button(p, 'Unlock').click()
  await expect(p.locator('.sheets .order-row')).toHaveCount(4)
  await button(p, 'Sort by file name').click()
  await p.getByLabel('PDF name').fill('Chapitre')
  await button(p, 'Pages').click()
  await expect(p.locator('.sheets .order-row')).toHaveCount(7)
  await button(p, 'Create PDF').click()
  await expect(p.locator('.file-row')).toHaveCount(5)
  await expect(p.locator('.paper')).toHaveCount(7)
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  for (const input of inputs)
    expect(await zip.file('Unsorted/' + input.name)!.async('nodebuffer')).toEqual(input.buffer)
  const bytes = await zip.file('Unsorted/Chapitre.pdf')!.async('uint8array')
  const merged = await PDFDocument.load(bytes)
  expect(merged.getPages().map((page) => page.getWidth())).toEqual([410, 420, 420, 430, 430, 440, 440])
  expect(merged.catalog.has(PDFName.of('AF'))).toBe(false)
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const reader = await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise
  try {
    expect(reader.numPages).toBe(7)
    expect(await reader.getAttachments()).toBeFalsy()
    for (let n = 1; n <= 7; n++) {
      const text = await (await reader.getPage(n)).getTextContent()
      expect(text.items.map((item) => ('str' in item ? item.str : '')).join('')).toContain(
        'demonstration page',
      )
    }
  } finally {
    await reader.destroy()
  }
  await expect(p.getByRole('status')).toHaveText('Saved locally')
  await p.reload()
  await expect(p.locator('.paper')).toHaveCount(7)
  await button(p, 'Undo').click()
  await expect(p.locator('.file-row')).toHaveCount(4)
  await button(p, 'Merge PDFs').click()
  await expect(issues).toHaveCount(2)
  await expect(p.getByPlaceholder('Owner password')).toHaveValue('')
  expect(outside).toEqual([])
})

test('merge flags owner access, open passwords and damage separately and accepts a replacement only for this merge', async ({
  page: p,
}) => {
  const inputs = [
    pdfFixture('Protected.pdf', 'restricted'),
    pdfFixture('Password.pdf', 'locked'),
    file('Broken.pdf'),
  ]
  await p.locator('input[type=file]').first().setInputFiles(inputs)
  await expect(p.locator('.file-row')).toHaveCount(3)
  await p.keyboard.press('Control+a')
  await button(p, 'Merge PDFs').click()
  const issues = p.locator('.merge-issue')
  await expect(issues).toHaveCount(3)
  await expect(issues.nth(0)).toContainText('owner password')
  await expect(issues.nth(1)).toContainText('password-protected')
  await expect(issues.nth(2)).toContainText('damaged')
  await expect(button(p, 'Create PDF')).toHaveCount(0)
  await button(p, 'Cancel').click()
  await expect(p.locator('.selected')).toHaveCount(3)
  await button(p, 'Merge PDFs').click()
  for (const [i, width] of [305, 306, 307].entries()) {
    await expect(issues).toHaveCount(3 - i)
    const input = await PDFDocument.create()
    input.addPage([width, 505])
    await issues
      .first()
      .locator('input[type=file]')
      .setInputFiles([{ ...file('copy ' + i + '.pdf'), buffer: Buffer.from(await input.save()) }])
  }
  await button(p, 'Create PDF').click()
  await expect(p.locator('.paper')).toHaveCount(3)
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  expect(Object.keys(zip.files)).toHaveLength(4)
  for (const input of inputs)
    expect(await zip.file('Unsorted/' + input.name)!.async('nodebuffer')).toEqual(input.buffer)
  const result = await PDFDocument.load(await zip.file('Unsorted/Merged.pdf')!.async('uint8array'))
  expect(result.getPages().map((page) => page.getWidth())).toEqual([305, 306, 307])
})

test('a 61-page merge handles an older collection and a readable PDF with incomplete trailing metadata', async ({
  page: p,
}) => {
  async function chapter(n: number, width: number) {
    const pdf = await PDFDocument.create()
    for (let i = 1; i <= n; i++) pdf.addPage([width, 480]).drawText('Page ' + i)
    return pdf.save({ useObjectStreams: false })
  }
  const prior = await PDFDocument.create()
  prior.setCreator('Coursefold PDF collection v1')
  prior.addPage().drawText('Index')
  await prior.attach(await chapter(25, 501), '01 - Part 1.pdf')
  await prior.attach(await chapter(24, 502), '02 - Part 2.pdf')
  // The page tree is readable but pdf-lib rejects an incomplete metadata update.
  const last = Buffer.concat([await chapter(12, 503), Buffer.from('\n900 0 obj\n<< /CustomData \nendobj\n')])
  await expect(PDFDocument.load(last, { throwOnInvalidObject: true })).rejects.toThrow()
  await p
    .locator('input[type=file]')
    .first()
    .setInputFiles([
      { ...file('Prior.pdf'), buffer: Buffer.from(await prior.save()) },
      { ...file('Part 3.pdf'), buffer: last },
    ])
  await expect(p.locator('.paper')).toHaveCount(49)
  await p.keyboard.press('Control+a')
  await button(p, 'Merge PDFs').click()
  await expect(p.locator('dialog .merge-controls')).toContainText('61 pages')
  await expect(p.locator('.sheets .order-row')).toHaveCount(3)
  await button(p, 'Create PDF').click()
  await expect(p.locator('.paper')).toHaveCount(61)
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  const result = await PDFDocument.load(await zip.file('Unsorted/Merged.pdf')!.async('uint8array'))
  expect(result.getPages().map((page) => page.getWidth())).toEqual([
    ...Array(25).fill(501),
    ...Array(24).fill(502),
    ...Array(12).fill(503),
  ])
  expect(result.catalog.has(PDFName.of('AF'))).toBe(false)
})

test('link an unclassified exam and answer directly, rename, unlink and find missing solutions', async ({
  page: p,
}, info) => {
  await upload(p, ['exam1.txt', 'answers.txt', 'exam2.txt'])
  await addCourse(p)
  await p.keyboard.press('1')
  const rows = p.locator('.file-row')
  await rows.nth(0).getByRole('checkbox').check()
  await rows.nth(1).getByRole('checkbox').check()
  await button(p, 'Link solution').click()
  const dialog = p.locator('dialog')
  await dialog.getByRole('button', { name: 'Exam', exact: true }).click()
  await expect(dialog).toContainText('exam1_solution.txt')
  await p.screenshot({ path: info.outputPath('exam.png') })
  await dialog.getByRole('button', { name: 'Link solution' }).click()
  await expect(rows.nth(0)).toContainText('Analyse / exam')
  await expect(rows.nth(1)).toContainText('Analyse / solution')
  await expect(rows.nth(1)).toContainText('Linked to exam1.txt')
  await button(p, 'Clear selection').click()
  await rows.first().dblclick()
  await p.locator('.edit-name').fill('Final')
  await p.locator('.edit-name').press('Enter')
  await p.keyboard.press('Escape')
  await expect(rows.nth(1)).toContainText('Final_solution.txt')
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  expect(await zip.file('Analyse/solution/Final_solution.txt')!.async('text')).toBe('answers.txt')
  await rows.first().locator('.pair-note').click()
  await button(p, 'Unlink solution').click()
  await button(p, 'Filter').click()
  await button(p, 'Exams without a solution').click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('Final.txt')
})
test('restores nested files from an earlier session while preserving committed names and bytes', async ({
  page: p,
}) => {
  await upload(p, ['old.txt'])
  await expect(p.getByRole('status')).toContainText('Saved locally')
  await p.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('coursefold')
        req.onsuccess = () => {
          const tx = req.result.transaction('state', 'readwrite')
          const store = tx.objectStore('state')
          const saved = store.get('history')
          saved.onsuccess = () => {
            const history = saved.result
            delete history.present.folders
            const f = history.present.files[0]
            f.path = 'Initial/Week/old.txt'
            f.stem = 'Renamed'
            store.put(history, 'history')
            store.put(
              {
                ids: [f.id],
                scope: {},
                expanded: [],
                query: '',
                filter: 'all',
                sort: 'added',
                widths: [0, 0],
              },
              'view',
            )
          }
          tx.oncomplete = () => {
            req.result.close()
            resolve()
          }
          tx.onabort = () => reject(tx.error)
        }
      }),
  )
  await p.reload()
  await expect(folderRow(p, 'Initial')).toBeVisible()
  await button(p, 'Expand Initial').click()
  await expect(folderRow(p, 'Initial/Week')).toBeVisible()
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  expect(await zip.file('Initial/Week/Renamed.txt')!.async('text')).toBe('old.txt')
})

test('draft restores the previous view on cancel and links only exact TD solution matches', async ({
  page: p,
}) => {
  await upload(p, ['Algebre_td1.txt', 'Algebre_td1_solution.txt', 'Mécanique_examen2.txt', 'ملخص.txt'])
  await p.getByPlaceholder(/Search files/).fill('examen')
  await expect(p.locator('.file-row')).toHaveCount(1)
  await expect(p.locator('.file-row')).toContainText('Mécanique_examen2.txt')
  await button(p, 'Auto-organize').click()
  await expect(p.locator('.file-row').first()).toContainText('Linked to Algebre_td1_solution.txt')
  await button(p, '1 in Others').click()
  await expect(p.locator('.file-row')).toHaveCount(1)
  await expect(p.locator('.file-row')).toContainText('ملخص.txt')
  await expect(p.getByRole('status')).toContainText('Saved locally')
  await p.reload()
  await button(p, 'Cancel preview').click()
  await expect(p.getByPlaceholder(/Search files/)).toHaveValue('examen')
  await expect(p.locator('.file-row')).toHaveCount(1)
  await expect(folderRow(p, 'Algebre')).toHaveCount(0)
})
