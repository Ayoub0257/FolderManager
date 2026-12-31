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

test('PDF previews and thumbnails work on hosts serving .mjs as plain text', async ({ page: p }) => {
  // The Windows Python launcher can inherit this MIME mapping from the registry.
  await p.route('**/*.mjs', async (route) => {
    await route.fulfill({ response: await route.fetch(), contentType: 'text/plain' })
  })
  const started = p.waitForEvent('worker')
  await sample(p)
  expect(new URL((await started).url()).pathname).toMatch(/\.js$/)
  await expect(p.locator('.file-row .thumb canvas').first()).toHaveAttribute('width', '150')
  const canvas = p.locator('.paper canvas').first()
  await expect
    .poll(() =>
      canvas.evaluate((el: HTMLCanvasElement) => {
        const pixels = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data
        return pixels.some((v, i) => i % 4 === 0 && v < 100 && pixels[i + 3] > 0)
      }),
    )
    .toBe(true)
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
  await p.locator('.explorer-head').hover()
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
  await expect(rows.first()).toHaveAttribute('title', 'Folder · Unsorted')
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
  await button(p, 'Tools').click()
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
async function exportZip(p: Page, label = 'Download ZIP') {
  const { default: JSZip } = await import('jszip')
  const pending = p.waitForEvent('download')
  await button(p, label).click()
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
  const csp = await p.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(
    csp
      ?.split(';')
      .map((rule) => rule.trim())
      .find((rule) => rule.startsWith('script-src ')),
  ).toBe("script-src 'self' 'wasm-unsafe-eval'")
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
  await p.locator('.explorer-head').hover()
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
  await p.locator('.explorer-head').hover()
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
  await expect(rows.first()).toHaveAttribute('title', 'Folder · Analyse/exam')
  await expect(rows.last()).toHaveAttribute('title', 'Folder · Algebra/exam')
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
  await rows.first().click()
  await button(p, 'More options').click()
  await button(p, 'Show in folder').click()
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
  await expect(rows.nth(1)).toHaveAttribute('title', 'Folder · Unsorted')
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
  await expect(p.locator('.file-row')).toHaveAttribute('title', 'Folder · Biology/Lab')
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
  await button(p, 'Tools').click()
  await button(p, 'Group by extension').click()
  await p.getByLabel('Extension', { exact: true }).selectOption('.pdf')
  await p.getByLabel('Destination folder').selectOption({ label: 'Readings' })
  await button(p, 'Move 2 files').click()
  await expect(p.locator('.file-row')).toHaveCount(2)
  await button(p, 'Tools').click()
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
  await button(p, 'Tools').click()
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
  await button(p, 'Tools').click()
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
    await reader.loadingTask.destroy()
  }
  await expect(p.getByRole('status')).toHaveText('Saved locally')
  await p.reload()
  await expect(p.locator('.paper')).toHaveCount(7)
  await button(p, 'Undo').click()
  await expect(p.locator('.file-row')).toHaveCount(4)
  await button(p, 'Tools').click()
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
  await button(p, 'Tools').click()
  await button(p, 'Merge PDFs').click()
  const issues = p.locator('.merge-issue')
  await expect(issues).toHaveCount(3)
  await expect(issues.nth(0)).toContainText('owner password')
  await expect(issues.nth(1)).toContainText('password-protected')
  await expect(issues.nth(2)).toContainText('damaged')
  await expect(button(p, 'Create PDF')).toHaveCount(0)
  await button(p, 'Cancel').click()
  await expect(p.locator('.selected')).toHaveCount(3)
  await button(p, 'Tools').click()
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
  await button(p, 'Tools').click()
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
  await button(p, 'Tools').click()
  await button(p, 'Link solution').click()
  const dialog = p.locator('dialog')
  await dialog.getByRole('button', { name: 'Exam', exact: true }).click()
  await expect(dialog).toContainText('exam1_solution.txt')
  await p.screenshot({ path: info.outputPath('exam.png') })
  await dialog.getByRole('button', { name: 'Link solution' }).click()
  await expect(rows.nth(0)).toHaveAttribute('title', 'Folder · Analyse/exam')
  await expect(rows.nth(1)).toHaveAttribute('title', 'Folder · Analyse/solution')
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

const fileRow = (p: Page, name: string) =>
  p.locator('.file-row').filter({ has: p.getByRole('checkbox', { name: 'Select ' + name, exact: true }) })

test('French switches in place and preserves the draft, labels, undo and original ZIP paths', async ({
  page: p,
}) => {
  const names = [
    'Analyse_TD1.txt',
    'Analyse_TD1_corrige.txt',
    'ExamenRattrapage.txt',
    'scan.txt',
    'review.txt',
  ]
  await upload(p, names)
  await button(p, 'Decide later · review.txt').click()
  await button(p, 'Auto-organize').click()
  await chooseType(p, names[2], 'TD')
  await button(p, 'Français').click()
  await expect(p.locator('html')).toHaveAttribute('lang', 'fr')
  await expect(p).toHaveTitle(/Organisation des fichiers/)
  await expect(p.getByRole('status')).toHaveText('Enregistré localement')
  await expect(p.locator('.draft-bar')).toContainText('Dossiers proposés')
  await expect(p.locator('.file-row .type-chip')).toHaveText(['TD', 'Corrigé', 'TD', 'Autre'])
  await expect(folderRow(p, 'Analyse/solution')).toContainText('Corrigé')
  await expect(folderRow(p, 'Others')).toContainText('Autres')
  await expect(p.locator('.file-row').first()).toContainText('Associé à Analyse_TD1_corrige.txt')
  await button(p, 'Outils').click()
  await expect(p.locator('.explorer-head .popup button')).toHaveText([
    'Fusionner des PDF',
    'Associer un corrigé',
    'Grouper par extension',
  ])
  await p.keyboard.press('Escape')
  await p.reload()
  await button(p, 'Annuler').click()
  await expect(p.locator('.file-row .type-chip').nth(2)).toHaveText('Examen')
  await button(p, 'Valider et vérifier le ZIP').click()
  await expect(p.getByRole('alert')).toContainText('À trier plus tard')
  const zip = await exportZip(p, 'Télécharger le ZIP')
  expect(Object.keys(zip.files)).toEqual([
    'Analyse/td/' + names[0],
    'Analyse/solution/' + names[1],
    'exam/' + names[2],
    'Others/' + names[3],
    'Decide later/' + names[4],
  ])
  await button(p, 'English').click()
  await expect(p.getByRole('status')).toHaveText('Saved locally')
  await expect(folderRow(p, 'Analyse/solution')).toContainText('Solution')
  await expect(p.locator('.file-row')).toHaveCount(4)
})

test('French laptop layout fits selection controls and keeps PDF position when switching languages', async ({
  page: p,
}, info) => {
  await button(p, 'Français').click()
  await expect(p.locator('h1')).toHaveText('Organisez vos fichiers de cours')
  await button(p, 'Essayer avec des exemples').click()
  await button(p, 'Page suivante').click()
  await button(p, 'English').click()
  await expect(p.locator('.pager')).toContainText('2 / 2')
  await button(p, 'Français').click()
  await p.locator('.table-head input').check()
  await p.evaluate(() => document.fonts.ready)
  for (const width of [1081, 1120, 1180, 1280, 1366, 1440, 1600]) {
    await p.setViewportSize({ width, height: 720 })
    await p.locator('.explorer-head').hover()
    await expect(button(p, 'Nouveau dossier')).toBeInViewport()
    await expect(button(p, 'Plus d’options')).toBeInViewport({ ratio: 1 })
    expect(
      await p
        .locator('header, .explorer-head, .center, .actions')
        .evaluateAll((elements) =>
          elements.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.className),
        ),
    ).toEqual([])
    if (width === 1280) await p.screenshot({ path: info.outputPath('fr-laptop.png') })
  }
})

test('the laptop explorer expands vertically and exposes file actions on hover and focus', async ({
  page: p,
}, info) => {
  await p.setViewportSize({ width: 1280, height: 720 })
  await sample(p)
  await p.locator('.center-head').hover()
  const actions = p.locator('.explorer-actions')
  await expect(actions).toHaveCSS('opacity', '0')
  await expect(p.locator('.table-head')).not.toContainText('Folder in ZIP')
  await expect(p.locator('.folder-link, .utilities, .create-actions')).toHaveCount(0)
  expect((await p.locator('.tree-scroll').boundingBox())!.height).toBeGreaterThan(385)
  await expect(button(p, 'Merge PDFs')).toHaveCount(0)
  await button(p, 'Tools').click()
  await expect(p.locator('.explorer-head .popup button')).toHaveText([
    'Merge PDFs',
    'Link solution',
    'Group by extension',
  ])
  await p.screenshot({ path: info.outputPath('explorer-tools.png') })
  await p.keyboard.press('Escape')
  await p.locator('.center-head').hover()
  await p.keyboard.press('Shift+Tab')
  await expect(button(p, 'Collapse folders')).toBeFocused()
  await expect(actions).toHaveCSS('opacity', '1')
  await p.locator('.tree-scroll').hover()
  await expect(button(p, 'New file')).toBeVisible()
  await expect(button(p, 'New folder')).toBeVisible()
  await expect(button(p, 'Add course')).toBeVisible()
})

test('explorer new file imports into the open folder and creates an undoable UTF-8 text note', async ({
  page: p,
}) => {
  await button(p, 'Set up folders first').click()
  await newFolder(p, 'Semestre')
  await folderRow(p, 'Semestre').locator('.course-title').click()
  await p.locator('.explorer-head').hover()
  await button(p, 'New file').click()
  await button(p, 'New text file').click()
  await p.getByLabel('File name').fill('CON')
  await expect(button(p, 'Create file')).toBeDisabled()
  await p.getByLabel('File name').fill('Révision.txt')
  await p.getByLabel('Text (optional)').fill('Série 2 – إعادة')
  await button(p, 'Create file').click()
  await expect(fileRow(p, 'Révision.txt')).toHaveAttribute('title', 'Folder · Semestre')
  await button(p, 'Undo').click()
  await expect(p.locator('.file-row')).toHaveCount(0)
  await button(p, 'Redo').click()
  await p.locator('.explorer-head').hover()
  await button(p, 'New file').click()
  const picker = p.waitForEvent('filechooser')
  await button(p, 'Choose files').click()
  await (await picker).setFiles([file('EM1_TD2.txt')])
  await expect(folderRow(p, 'Semestre').locator('.folder-count')).toHaveText('2')
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  expect(await zip.file('Semestre/Révision.txt')!.async('text')).toBe('Série 2 – إعادة')
  expect(await zip.file('Semestre/EM1_TD2.txt')!.async('text')).toBe('EM1_TD2.txt')
})

async function chooseType(p: Page, name: string, type: string) {
  const row = fileRow(p, name)
  await row.locator('.type-chip').click()
  await row.locator('.popup').getByRole('button', { name: type, exact: true }).click()
}

test('color labels suggest types on import and manual choices survive reload, sorting and export', async ({
  page: p,
}, info) => {
  const names = ['EM1_cours.txt', 'EM1_série2.txt', 'EM1_série2_corrigé.txt', 'EM1_ER.txt', 'scan.txt']
  await upload(p, names)
  const chips = p.locator('.file-row .type-chip')
  await expect(chips).toHaveText(['Cours', 'TD', 'Solution', 'Exam', 'Other'])
  const colors = await chips.evaluateAll((buttons) => buttons.map((el) => getComputedStyle(el).color))
  expect(new Set(colors).size).toBe(5)
  await expect(folderRow(p, 'Unsorted').locator('.folder-count')).toHaveText('5')
  await button(p, 'Filter').click()
  await button(p, 'Exercises (TD)').click()
  await expect(chips).toHaveText(['TD'])
  await button(p, 'Remove filter Exercises (TD)').click()
  await fileRow(p, names[0]).getByRole('checkbox').check()
  await chooseType(p, names[3], 'Cours')
  await chooseType(p, names[4], 'TD')
  await expect(p.locator('.preview-title')).toContainText(names[0])
  await expect(p.locator('.file-row.selected')).toHaveCount(1)
  await expect(chips).toHaveText(['Cours', 'TD', 'Solution', 'Cours', 'TD'])
  await expect(fileRow(p, names[4])).toHaveAttribute('title', 'Folder · Unsorted')
  await expect(button(p, 'Pin to match ' + names[4])).toBeVisible()
  await p.screenshot({ path: info.outputPath('type-labels.png') })
  await expect(p.getByRole('status')).toContainText('Saved locally')
  await p.reload()
  await expect(chips.nth(3)).toHaveAccessibleName(/Cours · Set by you/)
  await button(p, 'Undo').click()
  await expect(chips.last()).toHaveText('Other')
  await button(p, 'Redo').click()
  await button(p, 'Auto-organize').click()
  await expect(fileRow(p, names[1])).toContainText('Linked to ' + names[2])
  await expect(fileRow(p, names[3])).toHaveAttribute('title', 'Folder · EM 1/cours')
  await button(p, 'Approve & review ZIP').click()
  const zip = await exportZip(p)
  expect(Object.keys(zip.files)).toEqual(
    names.map((name, i) => ['EM 1/cours', 'EM 1/td', 'EM 1/solution', 'EM 1/cours', 'td'][i] + '/' + name),
  )
  expect(await zip.file('td/scan.txt')!.async('text')).toBe('scan.txt')
})

test('changing color clears stale pins and Auto-detect restores suggestions even after choosing Other', async ({
  page: p,
}) => {
  const td = 'Analyse_TD1.txt'
  const ambiguous = 'Analyse_exam_TD2.txt'
  await upload(p, [td, ambiguous])
  await button(p, 'Pin to match ' + td).click()
  await chooseType(p, td, 'TD')
  await expect(p.locator('.pin-item')).toHaveCount(1)
  await chooseType(p, td, 'Other')
  await expect(p.locator('.pin-item')).toHaveCount(0)
  await expect(button(p, 'Pin to match ' + td)).toHaveCount(0)
  await chooseType(p, ambiguous, 'Exam')
  await button(p, 'Auto-organize').click()
  await expect(fileRow(p, td)).toHaveAttribute('title', 'Folder · Analyse/other')
  await expect(fileRow(p, ambiguous)).toHaveAttribute('title', 'Folder · Analyse/exam')
  await chooseType(p, td, 'Auto-detect')
  await expect(fileRow(p, td)).toHaveAttribute('title', 'Folder · Analyse/td')
  await button(p, 'Cancel preview').click()
  await expect(fileRow(p, td).locator('.type-chip')).toHaveText('Other')
  await chooseType(p, td, 'Auto-detect')
  await expect(fileRow(p, td).locator('.type-chip')).toHaveText('TD')
  await expect(button(p, 'Pin to match ' + td)).toBeVisible()
})

test('color corrections inside the draft update only the chosen destinations and preserve undo', async ({
  page: p,
}) => {
  const [td, solution, scan] = ['Analyse_TD1.txt', 'Analyse_TD1_corrige.txt', 'scan.txt']
  await upload(p, [td, solution, scan])
  await button(p, 'Auto-organize').click()
  await chooseType(p, scan, 'Exam')
  await expect(fileRow(p, scan)).toHaveAttribute('title', 'Folder · exam')
  await expect(button(p, '1 in Others')).toHaveCount(0)
  await chooseType(p, solution, 'Cours')
  await expect(fileRow(p, solution)).toHaveAttribute('title', 'Folder · Analyse/cours')
  await expect(fileRow(p, td)).toContainText('No solution')
  await button(p, 'Undo').click()
  await expect(fileRow(p, td)).toContainText('Linked to ' + solution)
  await expect(fileRow(p, scan)).toHaveAttribute('title', 'Folder · exam')
  await button(p, 'Approve & review ZIP').click()
  await button(p, 'Cancel').click()
  await chooseType(p, scan, 'TD')
  await expect(fileRow(p, scan)).toHaveAttribute('title', 'Folder · td')
  await button(p, 'Auto-organize').click()
  await expect(fileRow(p, scan)).toHaveAttribute('title', 'Folder · td')
})

test('phone type menu supports bulk edits, custom categories and keyboard dismissal without overflow', async ({
  page: p,
}, info) => {
  await p.setViewportSize({ width: 375, height: 740 })
  await upload(p, ['TD1.txt', 'ER.txt', 'scan.txt'])
  await button(p, 'Filter').click()
  await button(p, 'Add category').click()
  await p.getByLabel('Category name').fill('Lab reports')
  await p.getByLabel('Category name').press('Enter')
  await button(p, 'Light mode').click()
  const chips = p.locator('.file-row .type-chip')
  await chips.first().press('Enter')
  await expect(p.locator('.file-type .popup')).toBeInViewport({ ratio: 1 })
  await p.keyboard.press('Escape')
  await expect(chips.first()).toBeFocused()
  await p.locator('.table-head input').check()
  const menu = button(p, 'Change type for 3 selected files')
  await menu.click()
  await expect(p.locator('.actions .popup')).toBeInViewport({ ratio: 1 })
  await p.screenshot({ path: info.outputPath('mobile-types.png') })
  await p.locator('.actions .popup').getByRole('button', { name: 'Lab reports' }).click()
  await expect(chips).toHaveText(['Lab reports', 'Lab reports', 'Lab reports'])
  await button(p, 'Undo').click()
  await expect(chips).toHaveText(['TD', 'Exam', 'Other'])
  await p.setViewportSize({ width: 320, height: 568 })
  await menu.click()
  await p.locator('.actions .popup').getByRole('button', { name: 'Solution' }).click()
  await expect(chips).toHaveText(['Solution', 'Solution', 'Solution'])
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})

test('a manual label uses an unambiguous course discovered elsewhere in the same import', async ({
  page: p,
}) => {
  const names = ['EM1_scan.txt', 'EM1_EM2_scan.txt', 'EM1_TD1.txt', 'EM2_cours.txt', 'EM2_scan.txt']
  await upload(p, names)
  for (const name of [names[0], names[1], names[4]]) await chooseType(p, name, 'Exam')
  await button(p, 'Auto-organize').click()
  await expect(fileRow(p, names[0])).toHaveAttribute('title', 'Folder · EM 1/exam')
  await expect(fileRow(p, names[1])).toHaveAttribute('title', 'Folder · exam')
  await expect(fileRow(p, names[4])).toHaveAttribute('title', 'Folder · EM 2/exam')
})

test('a PDF can be labeled from the phone and full-screen preview without leaving its page', async ({
  page: p,
}, info) => {
  await p.setViewportSize({ width: 320, height: 568 })
  await sample(p)
  await button(p, 'Preview Analyse_TD1.pdf').click()
  const chip = p.locator('.preview-title .type-chip')
  await expect(chip).toHaveText('TD')
  await button(p, 'Next page').click()
  await chip.click()
  await expect(p.locator('.preview-title .popup')).toBeInViewport({ ratio: 1 })
  await p.locator('.preview-title .popup').getByRole('button', { name: 'Exam' }).click()
  await expect(p.locator('.pager')).toContainText('2 / 2')
  await expect(chip).toHaveText('Exam')
  await p.screenshot({ path: info.outputPath('type-preview.png') })
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  await button(p, 'Files').click()
  await expect(fileRow(p, 'Analyse_TD1.pdf').locator('.type-chip')).toHaveText('Exam')
  await p.setViewportSize({ width: 1440, height: 900 })
  await button(p, 'Expand preview').click()
  await chip.click()
  await p.keyboard.press('Escape')
  await expect(p.locator('.preview.full')).toBeVisible()
  await chip.click()
  await p.locator('.preview-title .popup').getByRole('button', { name: 'Auto-detect' }).click()
  await expect(chip).toHaveText('TD')
  await button(p, 'Close expanded preview').click()
  await expect(fileRow(p, 'Analyse_TD1.pdf').locator('.type-chip')).toHaveText('TD')
})

test('French markers, reversed course names and unique correction links survive export', async ({
  page: p,
}) => {
  const names = [
    'TD1_Analyse.txt',
    'Analyse_TD1_corrige.txt',
    'Mécanique_série2.txt',
    'TP3_Physique.txt',
    'DS4_Algèbre.txt',
    'Algèbre_DS4_Corrigé.txt',
    'Droit_partiel.txt',
    'rattrapage_Économie.txt',
    'Analyse_exam_TD.txt',
  ]
  await upload(p, names)
  await button(p, 'Auto-organize').click()
  await expect(fileRow(p, names[0])).toContainText('Linked to Analyse_TD1_corrige.txt')
  await expect(fileRow(p, names[5])).toContainText('Linked to DS4_Algèbre.txt')
  await expect(button(p, '1 in Others')).toBeVisible()
  await fileRow(p, names[8]).dragTo(folderRow(p, 'Analyse/td'))
  await button(p, 'Approve & review ZIP').click()
  const zip = await exportZip(p)
  const paths = [
    'Analyse/td',
    'Analyse/solution',
    'Mécanique/td',
    'Physique/td',
    'Algèbre/exam',
    'Algèbre/solution',
    'Droit/exam',
    'Économie/exam',
    'Analyse/td',
  ]
  expect(Object.keys(zip.files)).toEqual(names.map((name, i) => paths[i] + '/' + name))
})

test('ambiguous corrections stay unlinked and a same-type drop leaves the pin intact', async ({
  page: p,
}) => {
  const td = 'Analyse_TD1.txt'
  const other = 'TD1_Analyse.txt'
  const answer = 'Analyse_TD1_corrigé.txt'
  await upload(p, [td, other, answer, 'Analyse_TD10.txt'])
  await button(p, 'Auto-organize').click()
  await expect(p.locator('.pair-note.unpaired')).toHaveCount(3)
  await button(p, 'Pin to match ' + td).click()
  await fileRow(p, other).dragTo(p.locator('.pin-item'))
  await expect(p.locator('.pin-item')).toContainText(td)
  await expect(fileRow(p, answer)).toContainText('Solves…')
  await expect(p.locator('.pair-note.unpaired')).toHaveCount(3)
})

test('exam sessions and month names respect course labels and explicit categories', async ({ page: p }) => {
  const cases = [
    ['ExamenRattrapage.txt', 'exam'],
    ['EM1_ExamenRattrapage.txt', 'EM 1/exam'],
    ['ER_EM2.txt', 'EM 2/exam'],
    ['ER_EM2_corrigé.txt', 'EM 2/solution'],
    ['Analyse_Normal.txt', 'Analyse/exam'],
    ['Physique_session_normale_juin_2025.txt', 'Physique/exam'],
    ['Février_2025_Mécanique.txt', 'Mécanique/exam'],
    ['EM2_August2024.txt', 'EM 2/exam'],
    ['EM1_غشت_2026.txt', 'EM 1/exam'],
    ['EM1_TD2_juin.txt', 'EM 1/td'],
    ['EM2_Mai_cours.txt', 'EM 2/cours'],
    ['1er_semestre.txt', 'Others'],
    ['dossier.txt', 'Others'],
  ]
  await upload(
    p,
    cases.map(([name]) => name),
  )
  await button(p, 'Auto-organize').click()
  await expect(fileRow(p, 'ER_EM2.txt')).toContainText('Linked to ER_EM2_corrigé.txt')
  await button(p, 'Approve & review ZIP').click()
  const zip = await exportZip(p)
  expect(Object.keys(zip.files)).toEqual(cases.map(([name, path]) => path + '/' + name))
})

test('dropping EM 2 onto EM 1 merges categories, links, pins and tray destinations in one undo step', async ({
  page: p,
}) => {
  const names = [
    'EM1_TD1.txt',
    'EM1_normal.txt',
    'EM2_TD2.txt',
    'EM2_TD2_corrigé.txt',
    'EM2_ER.txt',
    'EM2_cours1.txt',
    'EM2_cours2.txt',
  ]
  await upload(p, names)
  await button(p, 'Auto-organize').click()
  await button(p, 'Approve & review ZIP').click()
  await button(p, 'Cancel').click()
  await button(p, 'Pin to match EM2_ER.txt').click()
  await button(p, 'Decide later · EM2_cours2.txt').click()
  await folderRow(p, 'EM 2/td').locator('.course-title').click()
  await folderRow(p, 'EM 2').dragTo(folderRow(p, 'EM 1'))
  await expect(folderRow(p, 'EM 2')).toHaveCount(0)
  await expect(folderRow(p, 'EM 1/EM 2')).toHaveCount(0)
  await expect(p.locator('h1')).toContainText('EM 1 / td')
  await expect(fileRow(p, names[2])).toContainText('Linked to ' + names[3])
  await expect(p.locator('.pin-item')).toContainText('EM 1')
  await expect(p.locator('.tray-item')).toContainText('EM 1/cours')
  for (const [type, count] of [
    ['td', '2'],
    ['exam', '2'],
    ['cours', '1'],
    ['solution', '1'],
  ])
    await expect(folderRow(p, 'EM 1/' + type).locator('.folder-count')).toHaveText(count)
  await expect(p.getByRole('status')).toHaveText('Saved locally')
  await p.reload()
  await expect(folderRow(p, 'EM 1').locator('.course-count')).toHaveText('6')
  await button(p, 'Undo').click()
  await expect(folderRow(p, 'EM 2').locator('.course-count')).toHaveText('4')
  await expect(p.locator('.pin-item')).toContainText('EM 2')
  await expect(p.locator('.tray-item')).toContainText('EM 2/cours')
  await button(p, 'Redo').click()
  await button(p, 'Return').click()
  await button(p, 'Export ZIP').click()
  const zip = await exportZip(p)
  const types = ['td', 'exam', 'td', 'solution', 'exam', 'cours', 'cours']
  expect(Object.keys(zip.files)).toEqual(names.map((name, i) => 'EM 1/' + types[i] + '/' + name))
  for (const path of Object.keys(zip.files))
    expect(await zip.file(path)!.async('text')).toBe(path.split('/').at(-1))
})

test('Move folder merges courses with renamed categories, custom categories and clashing subfolders', async ({
  page: p,
}) => {
  await upload(p, ['EM1_TD1.txt', 'EM2_TD2.txt', 'EM2_Lab.txt'])
  await button(p, 'Filter').click()
  await button(p, 'Add category').click()
  await p.getByLabel('Category name').fill('Lab')
  await button(p, 'Add category').click()
  await button(p, 'Auto-organize').click()
  for (const i of [1, 2]) {
    const parent = 'EM ' + i + '/td'
    await folderRow(p, parent).locator('.menu > button').click()
    await button(p, 'New subfolder').click()
    await p.getByLabel('Folder name').fill('Week')
    await button(p, 'Save').click()
    await fileRow(p, 'EM' + i + '_TD' + i + '.txt').dragTo(folderRow(p, parent + '/Week'))
  }
  await folderRow(p, 'EM 2/td').locator('.course-title').press('F2')
  await p.getByLabel('Folder name').fill('Exercises')
  await button(p, 'Save').click()
  await button(p, 'Course options for EM 2').click()
  await button(p, 'Move folder').click()
  await p.getByLabel('Inside').selectOption({ label: 'EM 1' })
  await button(p, 'Merge courses').click()
  await expect(folderRow(p, 'EM 2')).toHaveCount(0)
  await button(p, 'Approve & review ZIP').click()
  const zip = await exportZip(p)
  expect(Object.keys(zip.files)).toEqual([
    'EM 1/td/Week/EM1_TD1.txt',
    'EM 1/td/Week (2)/EM2_TD2.txt',
    'EM 1/Lab/EM2_Lab.txt',
  ])
})

test('pins leave selection and preview alone, rank only opposite pins and undo both sides of a link', async ({
  page: p,
}, info) => {
  const [td, exam, answer, other, unpinned] = [
    'Analyse_TD01.txt',
    'Physique_DS1.txt',
    'Analyse_Corrigé1.txt',
    'Physique_Solution2.txt',
    'Analyse_TD2.txt',
  ]
  await upload(p, [td, exam, answer, other, unpinned])
  await button(p, 'Auto-organize').click()
  await fileRow(p, unpinned).getByRole('checkbox').check()
  await button(p, 'Pin to match ' + td).click()
  await expect(fileRow(p, td).getByRole('checkbox')).not.toBeChecked()
  await expect(fileRow(p, unpinned).getByRole('checkbox')).toBeChecked()
  await expect(p.locator('.preview-title')).toContainText(unpinned)
  await expect(fileRow(p, td)).toHaveAttribute('title', 'Folder · Analyse/td')
  const pins = p.locator('.pin-item')
  await expect(pins).toHaveCount(1)
  await button(p, 'Undo').click()
  await expect(pins).toHaveCount(0)
  await button(p, 'Redo').click()
  await button(p, 'Pin to match ' + exam).click()
  await button(p, 'Pin to match ' + answer).click()
  await expect(pins).toHaveCount(3)
  await expect(pins.first()).toContainText('Solution')
  await expect(pins.nth(1)).toContainText('Exam')
  await expect(pins.last()).toContainText('TD')
  await fileRow(p, answer).getByRole('button', { name: 'Solves…' }).click()
  const choices = p.locator('.match-options button')
  await expect(choices).toHaveCount(2)
  await expect(choices.first()).toContainText(td)
  await expect(choices.first()).toContainText('Likely match')
  await expect(choices.last()).toContainText(exam)
  await expect(choices.last()).not.toContainText('Likely match')
  await p.screenshot({ path: info.outputPath('matches.png') })
  await choices.first().click()
  await expect(fileRow(p, td)).toContainText('Linked to Analyse_TD01_solution.txt')
  await expect(pins).toHaveCount(1)
  await expect(fileRow(p, td).locator('.pin-toggle')).toHaveCount(0)
  await expect(fileRow(p, answer).locator('.pin-toggle')).toHaveCount(0)
  await button(p, 'Undo').click()
  await expect(pins).toHaveCount(3)
  await fileRow(p, exam).getByRole('button', { name: 'Solved by…' }).click()
  await expect(choices).toHaveCount(1)
  await expect(choices.first()).toContainText(answer)
  await choices.first().click()
  await expect(fileRow(p, exam)).toContainText('Linked to Physique_DS1_solution.txt')
  await expect(fileRow(p, answer)).toHaveAttribute('title', 'Folder · Physique/solution')
  await expect(pins).toHaveCount(1)
  await expect(pins).toContainText(td)
})

test('pins work before filing, prevent automatic links and accept drops in both directions', async ({
  page: p,
}, info) => {
  await sample(p)
  const td = 'Analyse_TD1.pdf'
  const answer = 'Analyse_TD1_solution.jpg'
  const pins = p.locator('.pin-item')
  await button(p, 'Pin to match ' + td).click()
  await expect(pins.locator('canvas')).toHaveAttribute('width', '150')
  await button(p, 'Auto-organize').click()
  await expect(fileRow(p, answer)).toContainText('Solves…')
  await expect(pins).toContainText('Analyse')
  await fileRow(p, '54547256.png').dragTo(p.getByRole('region', { name: 'Decide later' }))
  await expect(p.getByRole('status')).toHaveText('Saved locally')
  await p.reload()
  await expect(pins).toHaveCount(1)
  await expect(p.locator('.tray-item')).toHaveCount(1)
  await expect(pins.locator('canvas')).toHaveAttribute('width', '150')
  await p.screenshot({ path: info.outputPath('waiting.png') })
  await fileRow(p, answer).dragTo(pins.first())
  await expect(fileRow(p, td)).toContainText('Linked to ' + answer)
  await expect(pins).toHaveCount(0)
  await button(p, 'Undo').click()
  await pins.getByRole('button', { name: 'Unpin ' + td }).click()
  await button(p, 'Pin to match ' + answer).click()
  await fileRow(p, td).dragTo(pins.first())
  await expect(fileRow(p, answer)).toContainText('Linked to ' + td)
  await expect(pins).toHaveCount(0)
  await button(p, 'Approve & review ZIP').click()
  await expect(p.getByRole('alert')).toContainText('1 file is still in Decide later')
  const zip = await exportZip(p)
  expect(Object.keys(zip.files)).toContain('Decide later/54547256.png')
})

test('a changed category, removal or the original link dialog clears pins and undo restores them', async ({
  page: p,
}) => {
  const td = 'Analyse_TD1.txt'
  const solution = 'Analyse_Corrige1.txt'
  await upload(p, [td, solution])
  await button(p, 'Auto-organize').click()
  await button(p, 'Pin to match ' + td).click()
  const pins = p.locator('.pin-item')
  await fileRow(p, td).dragTo(folderRow(p, 'Analyse/exam'))
  await expect(pins).toHaveCount(0)
  await expect(fileRow(p, td)).toHaveAttribute('title', 'Folder · Analyse/exam')
  await button(p, 'Undo').click()
  await expect(pins).toHaveCount(1)
  await button(p, 'More options').click()
  await button(p, 'Remove from session').click()
  await expect(pins).toHaveCount(0)
  await button(p, 'Undo').click()
  await expect(pins).toHaveCount(1)
  await button(p, 'Pin to match ' + solution).click()
  await p.locator('.table-head input').check()
  await button(p, 'Tools').click()
  await button(p, 'Link solution').click()
  await p.locator('dialog button.primary').click()
  await expect(pins).toHaveCount(0)
  await expect(fileRow(p, solution)).toContainText('Linked to ' + td)
  await button(p, 'Undo').click()
  await expect(pins).toHaveCount(2)
  await button(p, 'Redo').click()
  await expect(pins).toHaveCount(0)
  await fileRow(p, solution)
    .getByRole('button', { name: /^Decide later/ })
    .click()
  await fileRow(p, td).locator('.pair-note').click()
  await button(p, 'Unlink solution').click()
  await expect(fileRow(p, td)).toContainText('No solution')
  await button(p, 'Undo').click()
  await button(p, 'Return').click()
  await expect(fileRow(p, solution)).toContainText('Linked to ' + td)
})

test('Decide later returns files, accepts folder drops, persists and clears with pins', async ({
  page: p,
}) => {
  const [td, note, scan] = ['Analyse_TD1.txt', 'notes.txt', 'scan.txt']
  await upload(p, [td, note, scan])
  await newFolder(p, 'Week 1')
  await fileRow(p, note).dragTo(folderRow(p, 'Week 1'))
  await button(p, 'Pin to match ' + td).click()
  const tray = p.getByRole('region', { name: 'Decide later' })
  await button(p, 'Decide later · ' + note).click()
  await expect(fileRow(p, note)).toHaveCount(0)
  await expect(folderRow(p, 'Week 1').locator('.folder-count')).toHaveText('0')
  await expect(tray.locator('.badge')).toHaveText('1')
  await button(p, 'Return').click()
  await expect(fileRow(p, note)).toHaveAttribute('title', 'Folder · Week 1')
  await button(p, 'Undo').click()
  await expect(tray).toContainText(note)
  await tray.locator('.tray-item').dragTo(p.locator('.files'))
  await expect(fileRow(p, note)).toHaveAttribute('title', 'Folder · Week 1')
  await fileRow(p, scan).dragTo(tray)
  await tray.locator('.tray-item').dragTo(folderRow(p, 'Week 1'))
  await expect(fileRow(p, scan)).toHaveAttribute('title', 'Folder · Week 1')
  await button(p, 'Undo').click()
  await expect(p.getByRole('status')).toHaveText('Saved locally')
  await p.reload()
  await expect(p.locator('.pin-item')).toContainText(td)
  await expect(tray).toContainText(scan)
  await button(p, 'Move ' + scan).click()
  await p.getByLabel('Destination folder').selectOption({ label: 'Week 1' })
  await p.locator('dialog button.primary').click()
  await expect(fileRow(p, scan)).toHaveAttribute('title', 'Folder · Week 1')
  await expect(tray.locator('.badge')).toHaveText('0')
  await button(p, 'Undo').click()
  await expect(tray).toContainText(scan)
  await button(p, 'Clear session').click()
  await p.locator('button.destructive').click()
  await expect(button(p, 'Try sample files')).toBeVisible()
  await p.reload()
  await upload(p, [td, note, scan])
  await expect(tray.locator('.badge')).toHaveText('0')
  await expect(p.locator('.pin-item')).toHaveCount(0)
})

test('Decide later excludes files from sorting but includes every byte in a tray-only ZIP', async ({
  page: p,
}) => {
  await upload(p, ['Analyse_TD1.txt', 'other.txt', 'OTHER.txt'])
  await newFolder(p, 'Decide later')
  await button(p, 'Decide later · Analyse_TD1.txt').click()
  await button(p, 'Auto-organize').click()
  await expect(folderRow(p, 'Analyse')).toHaveCount(0)
  await expect(p.locator('.tray-item')).toContainText('Analyse_TD1.txt')
  await button(p, 'Cancel preview').click()
  await p.locator('.table-head input').check()
  await button(p, 'More options').click()
  await p.locator('.actions .popup').getByRole('button', { name: 'Decide later' }).click()
  await expect(p.locator('.file-row')).toHaveCount(0)
  await expect(p.locator('.tray-item')).toHaveCount(3)
  await button(p, 'Export ZIP').click()
  await expect(p.getByRole('alert')).toContainText('3 files are still in Decide later')
  await expect(p.getByRole('alert')).toContainText('Decide later (2)/')
  const zip = await exportZip(p)
  expect(Object.keys(zip.files)).toHaveLength(3)
  expect(await zip.file('Decide later (2)/Analyse_TD1.txt')!.async('text')).toBe('Analyse_TD1.txt')
  expect(await zip.file('Decide later (2)/other.txt')!.async('text')).toBe('other.txt')
  expect(await zip.file('Decide later (2)/OTHER (2).txt')!.async('text')).toBe('OTHER.txt')
  await button(p, 'Undo').click()
  await expect(p.locator('.file-row')).toHaveCount(2)
})

test('phone drawers show counts, preview pins, return files and match an exam', async ({ page: p }, info) => {
  await p.setViewportSize({ width: 320, height: 568 })
  const [exam, answer, later] = ['Analyse_DS2.txt', 'Analyse_solution2.txt', 'scan.txt']
  await upload(p, [exam, answer, later])
  expect((await p.locator('.files').boundingBox())!.height).toBeGreaterThan(76)
  await p.screenshot({ path: info.outputPath('mobile-initial.png') })
  await p.setViewportSize({ width: 375, height: 740 })
  await button(p, 'Auto-organize').click()
  await button(p, 'Pin to match ' + answer).click()
  await button(p, 'Decide later · ' + later).click()
  await expect(p.locator('.review-panel')).toHaveCount(0)
  const buttons = p.locator('.review-bar > button')
  await expect(buttons.first()).toContainText('1')
  await expect(buttons.last()).toContainText('1')
  await p.screenshot({ path: info.outputPath('mobile-panel.png') })
  await buttons.first().click()
  const drawer = p.locator('dialog.drawer')
  await expect(drawer).toContainText('Waiting for a match')
  await expect(drawer).toContainText(answer)
  await drawer.locator('.inspect').click()
  await expect(p.locator('.preview-title')).toContainText(answer)
  await button(p, 'Files').click()
  await buttons.last().click()
  await expect(drawer).toContainText(later)
  const box = (await drawer.boundingBox())!
  expect(Math.round(box.y + box.height)).toBe(740)
  await p.screenshot({ path: info.outputPath('mobile-drawer.png') })
  await button(p, 'Return').click()
  await button(p, 'Close').click()
  await expect(fileRow(p, later)).toBeVisible()
  await fileRow(p, exam).getByRole('button', { name: 'Solved by…' }).click()
  await expect(p.locator('.match-options button')).toContainText('Likely match')
  await p.screenshot({ path: info.outputPath('mobile-match.png') })
  await p.locator('.match-options button').click()
  await expect(fileRow(p, answer)).toContainText('Linked to ' + exam)
  await expect(buttons.first()).toContainText('0')
  await p.setViewportSize({ width: 320, height: 568 })
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  await p.screenshot({ path: info.outputPath('mobile-small.png') })
})
