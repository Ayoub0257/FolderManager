import { t } from './text'
import { entry } from './model'

export async function samples() {
  const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib')
  const s = t.samples
  const pdf = await PDFDocument.create()
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  for (const i of [1, 2]) {
    const p = pdf.addPage([510, 660])
    const ink = rgb(0.1, 0.16, 0.25)
    const blue = rgb(0.16, 0.36, 0.9)
    p.drawText(s.title, { x: 44, y: 590, font: bold, size: 26, color: ink })
    p.drawText(s.subtitle, { x: 44, y: 558, size: 16, color: blue })
    p.drawRectangle({ x: 44, y: 538, width: 420, height: 1, color: blue })
    for (let k = 0; k < 3; k++) {
      const n = (i - 1) * 3 + k + 1
      const y = 490 - 155 * k
      p.drawText(s.part + n, { x: 44, y, font: bold, size: 16, color: ink })
      p.drawText(s.prompt, { x: 44, y: y - 30, size: 14, color: ink })
      p.drawText('f(x) = x² - ' + (n + 1) + 'x + ' + n, { x: 85, y: y - 70, size: 16, color: ink })
    }
    p.drawText(i + ' / 2', { x: 435, y: 32, size: 11 })
  }
  const result = [
    entry('Analyse_TD1.pdf', new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' })),
  ]
  for (const [name, heading] of [
    ['Analyse_TD1_solution.jpg', s.solution],
    ['Analyse_cours1.png', s.notes],
    ['54547256.png', s.graph],
  ]) {
    const sheet = document.createElement('canvas')
    sheet.width = 800
    sheet.height = 940
    const c = sheet.getContext('2d')!
    c.fillStyle = '#fff'
    c.fillRect(0, 0, 800, 940)
    c.fillStyle = '#dce7ff'
    for (let y = 0; y < 940; y += 32) {
      c.fillRect(0, y, 800, 1)
      c.fillRect(y, 0, 1, 940)
    }
    c.fillStyle = '#1b396e'
    c.font = 'bold 42px sans-serif'
    c.fillText(heading, 65, 110)
    c.font = 'italic 38px serif'
    c.fillText(s.equation, 65, 215)
    c.fillRect(315, 310, 3, 540)
    c.fillRect(95, 750, 610, 3)
    c.strokeStyle = '#2561ed'
    c.lineWidth = 5
    c.beginPath()
    for (let x = -205; x <= 205; x++) c.lineTo(400 + x, 750 - (x * x) / 100)
    c.stroke()
    const blob = await new Promise<Blob>((resolve) =>
      sheet.toBlob((b) => resolve(b!), name.endsWith('jpg') ? 'image/jpeg' : 'image/png'),
    )
    result.push(entry(name, blob))
  }
  return result
}
