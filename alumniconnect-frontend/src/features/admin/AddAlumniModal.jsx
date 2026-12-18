import { useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { alumniApi } from '@/api/alumniApi'
import { apiErrorMessage } from '@/utils/apiError'

const EMPTY = { fullName: '', email: '', enrollmentNumber: '', departmentId: '', graduationYear: '', degree: '', batch: '' }

/**
 * Manual single-record creation (POST /admin/alumni). The record is saved as IMPORTED,
 * so the alumnus can claim it from the "Claim your alumni profile" page.
 */
export function AddAlumniModal({ open, onClose, departments, onCreated }) {
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = (name) => (e) => setForm((prev) => ({ ...prev, [name]: e.target.value }))

  function close() {
    setForm(EMPTY)
    setError('')
    onClose()
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    const year = Number.parseInt(form.graduationYear, 10)
    if (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear() + 6) {
      setError('Enter a valid graduation year, e.g. 2023.')
      return
    }
    setSaving(true)
    try {
      const created = await alumniApi.adminCreate({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        enrollmentNumber: form.enrollmentNumber.trim(),
        departmentId: Number(form.departmentId),
        graduationYear: year,
        degree: form.degree.trim() || null,
        batch: form.batch.trim() || null,
      })
      onCreated(created)
      close()
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not add this alumnus.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title="Add alumni record"
      description="Creates an institutional record. The alumnus then claims it with their name, enrollment number, email and graduation year."
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={saving}>Cancel</Button>
          <Button type="submit" form="add-alumni-form" isLoading={saving}>Add record</Button>
        </>
      }
    >
      <form id="add-alumni-form" onSubmit={submit} className="flex flex-col gap-4">
        <Input label="Full name" name="fullName" required value={form.fullName} onChange={set('fullName')} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Email" name="email" type="email" required value={form.email} onChange={set('email')} />
          <Input label="Enrollment number" name="enrollmentNumber" required value={form.enrollmentNumber} onChange={set('enrollmentNumber')} placeholder="CSE2016001" />
        </div>
        <Select label="Department" name="departmentId" required value={form.departmentId} onChange={set('departmentId')}>
          <option value="">Select department…</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </Select>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input label="Graduation year" name="graduationYear" required inputMode="numeric" value={form.graduationYear} onChange={set('graduationYear')} placeholder="2023" />
          <Input label="Batch (optional)" name="batch" value={form.batch} onChange={set('batch')} placeholder="2019-2023" />
          <Input label="Degree (optional)" name="degree" value={form.degree} onChange={set('degree')} placeholder="B.Tech" />
        </div>
        {error && <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      </form>
    </Modal>
  )
}
