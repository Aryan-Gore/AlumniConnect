import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, Mail, Search, ToggleLeft, ToggleRight, UserPlus, Users2 } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import { StatusBadge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { alumniApi } from '@/api/alumniApi'
import { instituteApi } from '@/api/instituteApi'
import { apiErrorMessage } from '@/utils/apiError'
import { initials } from '@/utils/formatters'
import { cn } from '@/utils/cn'
import { Spinner } from '@/components/ui/Spinner'
import { AddAlumniModal } from './AddAlumniModal'

// "Claimed" and "Unclaimed" on the dashboard each cover two record statuses.
const STATUS_GROUPS = { CLAIMED_ALL: ['CLAIMED', 'ACTIVE'], UNCLAIMED_ALL: ['IMPORTED', 'INVITED'] }

export function AlumniManagementPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [departments, setDepartments] = useState([])
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [status, setStatusState] = useState(searchParams.get('status') ?? '')
  function setStatus(value) {
    setStatusState(value)
    setSearchParams(value ? { status: value } : {}, { replace: true })
  }
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')

  // Real departments from the backend (the filter needs a departmentId, not a name).
  useEffect(() => {
    instituteApi.list()
      .then((list) => setDepartments((list ?? []).flatMap((i) => i.departments.map((d) => ({ id: d.id, name: `${d.name} (${i.code ?? i.name})` })))))
      .catch(() => setDepartments([]))
  }, [])

  useEffect(() => {
    setLoading(true)
    setError('')
    const group = STATUS_GROUPS[status]
    const base = { query: query || undefined, departmentId: departmentId || undefined }
    const request = group
      ? Promise.all(group.map((st) => alumniApi.adminList({ ...base, status: st, page: 0, size: 100 }))).then((parts) => {
          const items = parts.flatMap((r) => r?.items ?? []).sort((a, b) => (a.fullName ?? '').localeCompare(b.fullName ?? ''))
          return { items, totalPages: 1, totalElements: parts.reduce((n, r) => n + (r?.totalElements ?? 0), 0) }
        })
      : alumniApi.adminList({ ...base, status: status || undefined, page, size: 25 })
    request
      .then((res) => {
        setRecords(res?.items ?? [])
        setTotalPages(res?.totalPages ?? 1)
        setTotal(res?.totalElements ?? 0)
      })
      .catch((e) => { setRecords([]); setError(apiErrorMessage(e, 'Could not load alumni records.')) })
      .finally(() => setLoading(false))
  }, [query, departmentId, status, page])

  // Debounce query changes to avoid excessive API calls
  const [debouncedQuery, setDebouncedQuery] = useState('')
  useEffect(() => {
    const t = setTimeout(() => { setQuery(debouncedQuery); setPage(0) }, 300)
    return () => clearTimeout(t)
  }, [debouncedQuery])

  async function invite(id) {
    try {
      const updated = await alumniApi.adminInviteToClaim(id)
      setRecords((prev) => prev.map((a) => a.id === id ? { ...a, ...updated } : a))
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not send the invitation.'))
    }
  }

  async function toggleActive(alum) {
    const isActive = alum.status === 'ACTIVE' || alum.active === true
    const next = isActive ? 'INACTIVE' : 'ACTIVE'
    try {
      const updated = await alumniApi.adminSetActive(alum.id, next === 'ACTIVE')
      setRecords((prev) => prev.map((a) => a.id === alum.id ? { ...a, ...updated } : a))
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not change that record.'))
    }
  }

  async function exportCsv() {
    setExporting(true)
    try {
      const blob = await alumniApi.adminExport({ departmentId: departmentId || undefined, status: STATUS_GROUPS[status] ? undefined : status || undefined })
      const url = URL.createObjectURL(new Blob([blob], { type: 'text/csv' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'alumni-export.csv'
      link.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setError(apiErrorMessage(e, 'Export failed.'))
    } finally {
      setExporting(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Alumni records"
        description={`${total.toLocaleString()} records match.`}
        action={
          <div className="flex gap-2">
            <Button variant="secondary" leftIcon={<Download className="size-4" />} isLoading={exporting} onClick={exportCsv}>Export CSV</Button>
            <Button leftIcon={<UserPlus className="size-4" />} onClick={() => setAdding(true)}>Add alumni</Button>
          </div>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-tertiary" />
          <input
            value={debouncedQuery}
            onChange={(e) => setDebouncedQuery(e.target.value)}
            placeholder="Search by name or enrollment number…"
            className="h-10 w-full rounded-md border border-border bg-surface-sunken pl-9 pr-3 text-sm text-text-primary placeholder:text-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          />
        </div>
        <Select value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setPage(0) }} className="sm:w-64">
          <option value="">All departments</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </Select>
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(0) }} className="sm:w-44">
          <option value="">All statuses</option>
          <option value="CLAIMED_ALL">Claimed profiles</option>
          <option value="UNCLAIMED_ALL">Unclaimed profiles</option>
          {['IMPORTED', 'INVITED', 'CLAIMED', 'ACTIVE', 'INACTIVE'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
      </div>

      {notice && <p role="status" className="mb-4 rounded-md border border-success/30 bg-success-soft px-4 py-3 text-sm text-success">{notice}</p>}
      {error && <p role="alert" className="mb-4 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : (
        <Card className="overflow-hidden">
          {records.length === 0 ? (
            <EmptyState icon={Users2} title="No matching records" description="Try a different search term or filter." />
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border-soft bg-surface-raised text-xs uppercase tracking-wider text-text-tertiary">
                  <th className="px-5 py-3 font-medium">Alumnus</th>
                  <th className="px-5 py-3 font-medium">Department</th>
                  <th className="px-5 py-3 font-medium">Batch</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((alum) => (
                  <tr key={alum.id} className="border-b border-border-soft last:border-0 hover:bg-surface-raised/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-xs font-medium text-accent">
                          {initials(alum.fullName)}
                        </div>
                        <div>
                          <p className="font-medium text-text-primary">{alum.fullName}</p>
                          <p className="font-mono text-xs text-text-tertiary">{alum.enrollmentNumber}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-text-secondary">{alum.department?.name ?? alum.department}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-text-secondary">{alum.batch}</td>
                    <td className="px-5 py-3.5"><StatusBadge value={alum.status} /></td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        {alum.status === 'IMPORTED' && (
                          <Button variant="ghost" size="sm" leftIcon={<Mail className="size-3.5" />} onClick={() => invite(alum.id)}>
                            Invite
                          </Button>
                        )}
                        {(alum.status === 'ACTIVE' || alum.status === 'INACTIVE') && (
                          <button
                            type="button"
                            onClick={() => toggleActive(alum)}
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                              alum.status === 'ACTIVE'
                                ? 'text-text-secondary hover:bg-surface-raised'
                                : 'text-accent hover:bg-accent-soft'
                            )}
                          >
                            {alum.status === 'ACTIVE' ? <ToggleRight className="size-4" /> : <ToggleLeft className="size-4" />}
                            {alum.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3">
          <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</Button>
          <span className="text-xs text-text-tertiary">Page {page + 1} of {totalPages}</span>
          <Button variant="secondary" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      )}
      <AddAlumniModal
        open={adding}
        onClose={() => setAdding(false)}
        departments={departments}
        onCreated={(created) => {
          setNotice(`${created.fullName} was added. They can now claim their profile.`)
          setRecords((prev) => [created, ...prev])
          setTotal((n) => n + 1)
        }}
      />
    </div>
  )
}
