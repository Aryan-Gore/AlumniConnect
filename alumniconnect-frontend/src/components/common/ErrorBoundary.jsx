import { Component } from 'react'

/** Shows a readable message instead of a blank page when a screen throws while rendering. */
export class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Render error:', error, info?.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="mx-auto mt-24 max-w-lg rounded-lg border border-border bg-surface p-6 text-center">
        <h1 className="font-display text-xl text-text-primary">Something went wrong on this page</h1>
        <p className="mt-2 text-sm text-text-secondary">{String(this.state.error?.message ?? this.state.error)}</p>
        <div className="mt-4 flex justify-center gap-2">
          <button type="button" onClick={() => window.location.reload()} className="rounded-md bg-accent px-4 py-2 text-sm text-white">
            Reload
          </button>
          <button type="button" onClick={() => (window.location.href = '/')} className="rounded-md border border-border px-4 py-2 text-sm text-text-primary">
            Go home
          </button>
        </div>
      </div>
    )
  }
}
