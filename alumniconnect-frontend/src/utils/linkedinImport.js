import { unzipSync, strFromU8 } from 'fflate'

/** Minimal RFC 4180 CSV parser (quoted fields, escaped quotes, newlines inside quotes). */
export function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  const src = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(field); field = ''
      if (row.some((v) => v !== '')) rows.push(row)
      row = []
    } else field += c
  }
  row.push(field)
  if (row.some((v) => v !== '')) rows.push(row)
  return rows
}

/** Turn CSV text into objects, using the first row that contains one of the expected headers. */
function toObjects(text, expectedHeader) {
  const rows = parseCsv(text)
  const headerIndex = rows.findIndex((r) => r.some((h) => h.trim() === expectedHeader))
  if (headerIndex === -1) return []
  const headers = rows[headerIndex].map((h) => h.trim())
  return rows.slice(headerIndex + 1).map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()])))
}

/** Read the files a user picked (the LinkedIn .zip, or its CSVs) into { name: text }. */
export async function readExportFiles(fileList) {
  const texts = {}
  for (const file of Array.from(fileList)) {
    if (/\.zip$/i.test(file.name)) {
      const entries = unzipSync(new Uint8Array(await file.arrayBuffer()))
      for (const [path, bytes] of Object.entries(entries)) {
        if (/\.csv$/i.test(path)) texts[path.split('/').pop().toLowerCase()] = strFromU8(bytes)
      }
    } else if (/\.csv$/i.test(file.name)) {
      texts[file.name.toLowerCase()] = await file.text()
    }
  }
  return texts
}

/**
 * Convert LinkedIn's data export into the profile fields we can fill.
 * Only fields that LinkedIn actually provided are returned.
 */
export function extractProfile(texts) {
  const out = {}

  const profile = toObjects(texts['profile.csv'] ?? '', 'First Name')[0]
  if (profile) {
    if (profile['Industry']) out.industry = profile['Industry']
    if (profile['Geo Location']) out.currentLocation = profile['Geo Location']
    if (profile['Summary']) out.professionalSummary = profile['Summary']
  }

  const positions = toObjects(texts['positions.csv'] ?? '', 'Company Name')
  if (positions.length) {
    // The current job has no end date; otherwise take the first (most recent) row.
    const current = positions.find((p) => !p['Finished On']) ?? positions[0]
    if (current['Company Name']) out.currentCompany = current['Company Name']
    if (current['Title']) out.jobTitle = current['Title']
    if (!out.currentLocation && current['Location']) out.currentLocation = current['Location']
  }

  const skills = toObjects(texts['skills.csv'] ?? '', 'Name').map((s) => s['Name']).filter(Boolean)
  if (skills.length) out.skills = [...new Set(skills)].slice(0, 30)

  return out
}
