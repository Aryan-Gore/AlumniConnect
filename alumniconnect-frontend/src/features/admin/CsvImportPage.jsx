import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Check, FileSpreadsheet, History, UploadCloud, X } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card, CardHeader, CardTitle, CardBody, CardFooter } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import { alumniApi } from '@/api/alumniApi'
import { apiErrorMessage } from '@/utils/apiError'
import { formatDateTime } from '@/utils/formatters'
import { ROUTES } from '@/utils/constants'
import { cn } from '@/utils/cn'

const STEPS = ['Upload', 'Map columns', 'Preview & duplicates', 'Done']

// key = what the backend expects (AlumniImportService.SYSTEM_FIELDS), label = what the admin sees.
const SYSTEM_FIELDS = [
  { key: 'fullName', label: 'Full name', required: true, hints: ['name', 'fullname', 'studentname', 'alumniname'] },
  { key: 'email', label: 'Email', required: true, hints: ['email', 'emailid', 'mail'] },
  { key: 'enrollmentNumber', label: 'Enrollment number', required: true, hints: ['enrollment', 'enrolment', 'enrollno', 'enrolno', 'roll', 'regno', 'registration'] },
  { key: 'department', label: 'Department', required: true, hints: ['department', 'dept', 'branch', 'stream'] },
  { key: 'graduationYear', label: 'Graduation year', required: true, hints: ['graduationyear', 'gradyear', 'passingyear', 'passoutyear', 'yearofpassing', 'yearofgraduation', 'year'] },
  { key: 'institute', label: 'Institute', hints: ['institute', 'college', 'school'] },
  { key: 'degree', label: 'Degree', hints: ['degree', 'course', 'program', 'programme'] },
  { key: 'batch', label: 'Batch', hints: ['batch'] },
  { key: 'phone', label: 'Phone', hints: ['phone', 'mobile', 'contact', 'whatsapp'] },
  { key: 'company', label: 'Company', hints: ['company', 'organization', 'organisation', 'employer', 'workplace'] },
  { key: 'jobTitle', label: 'Job title', hints: ['jobtitle', 'designation', 'position', 'title', 'role'] },
  { key: 'industry', label: 'Industry', hints: ['industry', 'sector'] },
  { key: 'location', label: 'Location', hints: ['location', 'city', 'place'] },
  { key: 'ignore', label: '— Ignore column —', hints: [] },
]
const REQUIRED = SYSTEM_FIELDS.filter((f) => f.required)
const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Pre-fills the mapping by matching each CSV header to a field's hints (each field used at most once). */
function guessMapping(columns) {
  const mapping = {}
  const used = new Set()
  // Exact hint matches first, then "header contains hint" so "Batch Year" doesn't steal graduationYear.
  for (const pass of ['exact', 'contains']) {
    for (const column of columns) {
      if (mapping[column]) continue
      const n = normalize(column)
      const field = SYSTEM_FIELDS.find(
        (f) =>
          f.key !== 'ignore' &&
          !used.has(f.key) &&
          f.hints.some((h) => (pass === 'exact' ? n === h : n.includes(h) && h.length > 3))
      )
      if (field) {
        mapping[column] = field.key
        used.add(field.key)
      }
    }
  }
  return mapping
}

export function CsvImportPage() {
  const [step, setStep] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [upload, setUpload] = useState(null) // { importId, detectedColumns, totalRows, fileName }
  const [mapping, setMapping] = useState({})
  const [preview, setPreview] = useState(null)
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const fileInputRef = useRef(null)

  function loadHistory() {
    alumniApi.getImportHistory().then((h) => setHistory(h ?? [])).catch(() => setHistory([]))
  }
  useEffect(loadHistory, [])

  async function handleFileSelected(file) {
    if (!file) return
    setError('')
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please upload a .csv file. In Excel use File → Save As → CSV UTF-8 (Comma delimited).')
      return
    }
    setBusy(true)
    try {
      const res = await alumniApi.uploadImportFile(file)
      setUpload({ ...res, fileName: file.name })
      setMapping(guessMapping(res.detectedColumns ?? []))
      setStep(1)
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not upload that file.'))
    } finally {
      setBusy(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const mappedKeys = new Set(Object.values(mapping).filter(Boolean))
  const missingRequired = REQUIRED.filter((f) => !mappedKeys.has(f.key))

  async function handleContinueToPreview() {
    setError('')
    setBusy(true)
    try {
      // Only send columns the admin actually mapped.
      const payload = Object.fromEntries(Object.entries(mapping).filter(([, v]) => v))
      await alumniApi.submitColumnMapping(upload.importId, payload)
      setPreview(await alumniApi.getImportPreview(upload.importId))
      setStep(2)
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not build the preview.'))
    } finally {
      setBusy(false)
    }
  }

  async function handleConfirmImport() {
    setError('')
    setBusy(true)
    try {
      setResult(await alumniApi.confirmImport(upload.importId))
      setStep(3)
      loadHistory()
    } catch (e) {
      setError(apiErrorMessage(e, 'The import failed.'))
    } finally {
      setBusy(false)
    }
  }

  function reset() {
    setStep(0)
    setUpload(null)
    setMapping({})
    setPreview(null)
    setResult(null)
    setError('')
  }

  return (
    <div>
      <PageHeader
        title="Alumni CSV import"
        description="Bulk-load institutional records into the central database. Excel files: save as CSV UTF-8 first."
      />

      <div className="mb-6 flex items-center gap-2">
        {STEPS.map((label, index) => (
          <div key={label} className="flex flex-1 items-center gap-2">
            <div
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs',
                index < step ? 'bg-success text-white' : index === step ? 'bg-accent text-white' : 'bg-surface-raised text-text-tertiary'
              )}
            >
              {index < step ? <Check className="size-3.5" /> : index + 1}
            </div>
            <span className={cn('hidden text-xs sm:block', index === step ? 'text-text-primary' : 'text-text-tertiary')}>{label}</span>
            {index < STEPS.length - 1 && <div className="h-px flex-1 bg-border" />}
          </div>
        ))}
      </div>

      {error && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss"><X className="size-4" /></button>
        </div>
      )}

      {step === 0 && (
        <>
          <Card>
            <CardBody>
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFileSelected(e.dataTransfer.files?.[0]) }}
                className={cn(
                  'flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed px-6 py-16 text-center transition-colors',
                  isDragging ? 'border-accent bg-accent-soft' : 'border-border'
                )}
              >
                <UploadCloud className="size-8 text-text-tertiary" />
                <div>
                  <p className="text-sm font-medium text-text-primary">Drag a CSV file here</p>
                  <p className="text-xs text-text-tertiary">
                    Needs: name, email, enrollment number, department (name or code, e.g. CSE) and graduation year. Max 10 MB.
                  </p>
                </div>
                <input ref={fileInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => handleFileSelected(e.target.files?.[0])} />
                <Button variant="secondary" size="sm" isLoading={busy} onClick={() => fileInputRef.current?.click()}>
                  Choose file
                </Button>
              </div>
            </CardBody>
          </Card>

          {history.length > 0 && (
            <Card className="mt-6 overflow-hidden">
              <CardHeader><CardTitle className="flex items-center gap-2"><History className="size-4 text-accent" /> Previous imports</CardTitle></CardHeader>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border-soft bg-surface-raised text-xs uppercase tracking-wider text-text-tertiary">
                    <th className="px-5 py-3 font-medium">File</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Inserted</th>
                    <th className="px-5 py-3 font-medium">Failed</th>
                    <th className="px-5 py-3 font-medium">Duplicates</th>
                    <th className="px-5 py-3 font-medium">When</th>
                  </tr>
                </thead>
                <tbody>
                  {history.slice(0, 10).map((b) => (
                    <tr key={b.id} className="border-b border-border-soft last:border-0">
                      <td className="px-5 py-3 text-text-primary">{b.originalFilename}</td>
                      <td className="px-5 py-3 font-mono text-xs text-text-secondary">{b.status}</td>
                      <td className="px-5 py-3 font-mono text-xs text-success">{b.successfulRows ?? '—'}</td>
                      <td className="px-5 py-3 font-mono text-xs text-danger">{b.failedRows ?? '—'}</td>
                      <td className="px-5 py-3 font-mono text-xs text-text-secondary">{b.duplicateRows ?? '—'}</td>
                      <td className="px-5 py-3 text-xs text-text-tertiary">{formatDateTime(b.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </>
      )}

      {step === 1 && upload && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="size-4 text-accent" /> {upload.fileName}
              <span className="font-mono text-xs font-normal text-text-tertiary">{upload.totalRows} rows</span>
            </CardTitle>
          </CardHeader>
          <CardBody>
            <p className="mb-4 text-sm text-text-secondary">
              Map each column of your file to a field. Required: {REQUIRED.map((f) => f.label).join(', ')}.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {upload.detectedColumns.map((column) => (
                <div key={column} className="flex items-center gap-3">
                  <span className="w-36 shrink-0 truncate font-mono text-xs text-text-tertiary" title={column}>{column}</span>
                  <Select value={mapping[column] ?? ''} onChange={(e) => setMapping((prev) => ({ ...prev, [column]: e.target.value }))}>
                    <option value="">Select field…</option>
                    {SYSTEM_FIELDS.map((f) => (
                      <option key={f.key} value={f.key}>{f.label}{f.required ? ' *' : ''}</option>
                    ))}
                  </Select>
                </div>
              ))}
            </div>
            {missingRequired.length > 0 && (
              <p className="mt-4 text-xs text-warning">Still to map: {missingRequired.map((f) => f.label).join(', ')}</p>
            )}
          </CardBody>
          <CardFooter className="justify-end gap-2">
            <Button variant="secondary" onClick={reset}>Start over</Button>
            <Button onClick={handleContinueToPreview} isLoading={busy} disabled={missingRequired.length > 0}>Continue to preview</Button>
          </CardFooter>
        </Card>
      )}

      {step === 2 && preview && (
        <Card>
          <CardHeader>
            <CardTitle>Preview — showing {preview.sampleRows.length} of {preview.totalRows} rows</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="mb-4 grid grid-cols-3 gap-4 text-center">
              <Stat label="Ready to insert" value={preview.readyCount} tone="text-success" />
              <Stat label="Duplicates (skipped)" value={preview.duplicateCount} tone="text-warning" />
              <Stat label="Errors (skipped)" value={preview.errorCount} tone="text-danger" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border-soft text-xs uppercase tracking-wider text-text-tertiary">
                    <th className="pb-2 pr-4 font-medium">#</th>
                    <th className="pb-2 pr-4 font-medium">Name</th>
                    <th className="pb-2 pr-4 font-medium">Email</th>
                    <th className="pb-2 pr-4 font-medium">Enrollment</th>
                    <th className="pb-2 pr-4 font-medium">Dept</th>
                    <th className="pb-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.sampleRows.map((row) => (
                    <tr key={row.rowIndex} className="border-b border-border-soft last:border-0">
                      <td className="py-2.5 pr-4 font-mono text-xs text-text-tertiary">{row.rowIndex}</td>
                      <td className="py-2.5 pr-4 text-text-primary">{row.values?.fullName}</td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-text-secondary">{row.values?.email}</td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-text-secondary">{row.values?.enrollmentNumber}</td>
                      <td className="py-2.5 pr-4 text-text-secondary">{row.values?.department}</td>
                      <td className="py-2.5">
                        {row.flag === 'DUPLICATE' && (
                          <span className="inline-flex items-center gap-1 text-xs text-warning"><AlertTriangle className="size-3" /> {row.errorMessage ?? 'Duplicate'}</span>
                        )}
                        {row.flag === 'ERROR' && (
                          <span className="inline-flex items-center gap-1 text-xs text-danger"><AlertTriangle className="size-3" /> {row.errorMessage}</span>
                        )}
                        {row.flag === 'READY' && (
                          <span className="inline-flex items-center gap-1 text-xs text-success"><Check className="size-3" /> Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardBody>
          <CardFooter className="justify-end gap-2">
            <Button variant="secondary" onClick={() => setStep(1)}>Back to mapping</Button>
            <Button onClick={handleConfirmImport} isLoading={busy} disabled={preview.readyCount === 0}>
              Import {preview.readyCount} record{preview.readyCount === 1 ? '' : 's'}
            </Button>
          </CardFooter>
        </Card>
      )}

      {step === 3 && result && (
        <Card>
          <CardBody className="flex flex-col items-center py-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-success-soft text-success"><Check className="size-6" /></div>
            <p className="mt-4 font-display text-lg text-text-primary">Import complete</p>
            <div className="mt-6 grid grid-cols-4 gap-8">
              <Stat label="Total rows" value={result.totalRows} />
              <Stat label="Inserted" value={result.successfulRows} tone="text-success" />
              <Stat label="Failed" value={result.failedRows} tone="text-danger" />
              <Stat label="Duplicates skipped" value={result.duplicateRows} tone="text-warning" />
            </div>
            <div className="mt-8 flex gap-2">
              <Button variant="secondary" onClick={reset}>Import another file</Button>
              <Button as={Link} to={ROUTES.ADMIN_ALUMNI}>View alumni records</Button>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  )
}

function Stat({ label, value, tone = 'text-text-primary' }) {
  return (
    <div>
      <p className={cn('font-mono text-2xl font-semibold tabular-nums', tone)}>{value ?? 0}</p>
      <p className="text-xs text-text-tertiary">{label}</p>
    </div>
  )
}
