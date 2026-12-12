import { useEffect, useState } from 'react'
import { IdCard, Search, ToggleLeft, ToggleRight } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import { EmptyState } from '@/components/ui/EmptyState'
import { Spinner } from '@/components/ui/Spinner'
import { adminApi } from '@/api/adminApi'
import { apiErrorMessage } from '@/utils/apiError'
import { formatDate, initials } from '@/utils/formatters'
import { cn } from '@/utils/cn'

export function UserManagementPage() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [typed, setTyped] = useState('')
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => { setQuery(typed); setPage(0) }, 300)
    return () => clearTimeout(t)
  }, [typed])

  useEffect(() => {
    setLoading(true)
    setError('')
    adminApi
      .users({ query, role, page, size: 25 })
      .then((res) => {
        setUsers(res?.content ?? res?.items ?? [])
        setTotalPages(res?.totalPages ?? 1)
        setTotalElements(res?.totalElements ?? 0)
      })
      .catch((e) => { setUsers([]); setError(apiErrorMessage(e, 'Could not load accounts.')) })
      .finally(() => setLoading(false))
  }, [query, role, page])

  async function toggle(user) {
    setError('')
    try {
      const updated = await adminApi.setUserActive(user.id, !user.active)
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, ...updated } : u)))
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not change that account.'))
    }
  }

  return (
    <div>
      <PageHeader title="Accounts" description={`${totalElements.toLocaleString()} sign-in accounts on the platform.`} />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-tertiary" />
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Search by name or email…"
            className="h-10 w-full rounded-md border border-border bg-surface-sunken pl-9 pr-3 text-sm text-text-primary placeholder:text-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          />
        </div>
        <Select value={role} onChange={(e) => { setRole(e.target.value); setPage(0) }} className="sm:w-44">
          <option value="">All roles</option>
          <option value="STUDENT">Students</option>
          <option value="ALUMNI">Alumni</option>
          <option value="ADMIN">Admins</option>
        </Select>
      </div>

      {error && <p role="alert" className="mb-4 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : (
        <Card className="overflow-hidden">
          {users.length === 0 ? (
            <EmptyState icon={IdCard} title="No matching accounts" description="Try a different search or role filter." />
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border-soft bg-surface-raised text-xs uppercase tracking-wider text-text-tertiary">
                  <th className="px-5 py-3 font-medium">User</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">Department</th>
                  <th className="px-5 py-3 font-medium">Joined</th>
                  <th className="px-5 py-3 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-border-soft last:border-0 hover:bg-surface-raised/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-xs font-medium text-accent">
                          {initials(u.fullName)}
                        </div>
                        <div>
                          <p className="font-medium text-text-primary">{u.fullName}</p>
                          <p className="font-mono text-xs text-text-tertiary">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-text-secondary">{u.role}</td>
                    <td className="px-5 py-3.5 text-text-secondary">{u.departmentName ?? '—'}</td>
                    <td className="px-5 py-3.5 text-xs text-text-tertiary">{formatDate(u.createdAt)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggle(u)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                          u.active ? 'text-success hover:bg-surface-raised' : 'text-text-tertiary hover:bg-accent-soft hover:text-accent'
                        )}
                      >
                        {u.active ? <ToggleRight className="size-4" /> : <ToggleLeft className="size-4" />}
                        {u.active ? 'Active — deactivate' : 'Inactive — activate'}
                      </button>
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
    </div>
  )
}
