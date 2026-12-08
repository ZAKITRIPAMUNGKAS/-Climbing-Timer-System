import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { generateOfficialResultPDF, generateResultListPDF, generateStartListPDF } from './pdfExport.js'

const fpti = await readFile(new URL('../../../public/logo.jpeg', import.meta.url))
const event = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAECAIAAAA8r+mnAAAAFElEQVR4nGM8IWnEgA0wYRUlSwIAa9ABG+k/HIUAAAAASUVORK5CYII=', 'base64')
const climber = { name: 'Atlet Uji', bib_number: 5, team: 'Sekolah Uji', rank: 1, totalScore: 10 }

for (const [name, generate] of [
  ['start list', generateStartListPDF],
  ['result list', generateResultListPDF],
  ['official boulder', (list, competition) => generateOfficialResultPDF(list, competition, 'final', 'Boulder')],
  ['official speed', (list, competition) => generateOfficialResultPDF(list, competition, 'Final', 'Speed')]
]) {
  test(`${name} embeds FPTI plus this event's logo, or FPTI alone for an unbranded event`, async (t) => {
    const cwd = process.cwd()
    const directory = await mkdtemp(join(tmpdir(), 'climbing-pdf-'))
    t.after(async () => {
      process.chdir(cwd)
      await rm(directory, { recursive: true, force: true })
    })
    process.chdir(directory)
    t.mock.method(globalThis, 'fetch', async (url) => {
      if (url === '/logo.jpeg') return new Response(fpti, { headers: { 'Content-Type': 'image/jpeg' } })
      if (url === '/uploads/event.png') return new Response(event, { headers: { 'Content-Type': 'image/png' } })
      return new Response(null, { status: 404 })
    })

    async function exportPDF(competition) {
      await generate([climber], competition)
      const file = (await readdir(directory)).find((entry) => entry.includes(competition.name))
      assert.ok(file, 'PDF file was saved')
      return readFile(join(directory, file), 'latin1')
    }

    const branded = await exportPDF({ name: 'Branded', logo_url: '/uploads/event.png' })
    const unbranded = await exportPDF({ name: 'Unbranded' })
    assert.match(branded, /\/DCTDecode/)
    assert.match(unbranded, /\/DCTDecode/)
    assert.match(branded, /\/ColorSpace \/DeviceRGB[\s\S]*?\/Filter \/FlateDecode/)
    assert.equal((unbranded.match(/\/Subtype \/Image/g) || []).length, 1)
  })
}
