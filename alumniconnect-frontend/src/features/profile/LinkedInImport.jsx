import { useRef, useState } from 'react'
import { Link2, Upload } from 'lucide-react'
import { readExportFiles, extractProfile } from '@/utils/linkedinImport'

const LABELS = {
  currentCompany: 'Company',
  jobTitle: 'Job title',
  currentLocation: 'Location',
  industry: 'Industry',
  professionalSummary: 'Summary',
  skills: 'Skills',
}

/**
 * Fills the profile form from the user's own LinkedIn data export, so nothing is typed by hand.
 * Nothing is saved until the user reviews the form and presses "Save changes".
 */
export function LinkedInImport({ onApply }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const [error, setError] = useState(null)
  const [showHelp, setShowHelp] = useState(false)

  async function handleFiles(event) {
    const files = event.target.files
    event.target.value = ''
    if (!files?.length) return
    setBusy(true); setError(null); setMessage(null)
    try {
      const found = extractProfile(await readExportFiles(files))
      const keys = Object.keys(found)
      if (!keys.length) {
        setError("We couldn't find profile data in that file. Choose the .zip LinkedIn emailed you, or its Profile, Positions and Skills CSV files.")
        return
      }
      onApply(found)
      setMessage(`Filled in: ${keys.map((k) => LABELS[k]).join(', ')}. Review the details below, then press Save changes.`)
    } catch {
      setError('That file could not be read. Please use the original .zip from LinkedIn.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-lg border border-[#0a66c2]/30 bg-accent-soft p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Link2 className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
          <div>
            <p className="text-sm font-semibold text-text-primary">Fill this in from LinkedIn</p>
            <p className="text-xs text-text-secondary">Upload your LinkedIn data export and we'll complete your job, company, location and skills.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setShowHelp((v) => !v)} className="text-xs font-medium text-accent hover:underline">
            How do I get the file?
          </button>
          <input ref={inputRef} type="file" accept=".zip,.csv" multiple className="hidden" onChange={handleFiles} />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
          >
            <Upload className="size-4" /> {busy ? 'Reading…' : 'Upload LinkedIn file'}
          </button>
        </div>
      </div>

      {showHelp && (
        <ol className="mt-3 list-decimal space-y-1 pl-9 text-xs text-text-secondary">
          <li>On LinkedIn open <strong>Settings &amp; Privacy → Data privacy → Get a copy of your data</strong>.</li>
          <li>Choose <strong>Want something in particular?</strong> and tick <strong>Profile, Positions and Skills</strong>, then request the archive.</li>
          <li>LinkedIn emails you a download link, usually within minutes. Download the .zip.</li>
          <li>Upload that .zip here. It is read in your browser; the file itself is never sent to our servers.</li>
        </ol>
      )}

      {message && <p className="mt-3 text-xs font-medium text-success">{message}</p>}
      {error && <p className="mt-3 text-xs font-medium text-danger">{error}</p>}
    </div>
  )
}
