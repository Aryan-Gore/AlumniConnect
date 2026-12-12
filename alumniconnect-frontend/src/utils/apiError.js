/** Pulls a human-readable message out of an axios error (Spring's ErrorResponse has `message`). */
export function apiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const data = error?.response?.data
  if (data?.fieldErrors) {
    const first = Object.values(data.fieldErrors)[0]
    if (first) return String(first)
  }
  if (data?.message) return data.message
  if (error?.response?.status === 403) return 'You do not have permission to do that.'
  if (error?.response?.status === 413) return 'That file is too large (limit is 10 MB).'
  if (error?.code === 'ERR_NETWORK') return 'Cannot reach the server. Is the backend running on port 8080?'
  return fallback
}
