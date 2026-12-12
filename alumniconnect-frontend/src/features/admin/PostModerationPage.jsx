import { useCallback, useEffect, useState } from 'react'
import { Flag, MessageSquare, Search, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Spinner } from '@/components/ui/Spinner'
import { adminApi } from '@/api/adminApi'
import { apiErrorMessage } from '@/utils/apiError'
import { timeAgo, initials } from '@/utils/formatters'

export function PostModerationPage() {
  const [posts, setPosts] = useState([])
  const [nextBefore, setNextBefore] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [typed, setTyped] = useState('')
  const [query, setQuery] = useState('')
  const [openComments, setOpenComments] = useState({}) // postId -> comment[] | 'loading'

  useEffect(() => {
    const t = setTimeout(() => setQuery(typed), 300)
    return () => clearTimeout(t)
  }, [typed])

  const load = useCallback((before) => {
    const first = before == null
    first ? setLoading(true) : setLoadingMore(true)
    setError('')
    return adminApi
      .posts({ query, before, limit: 20 })
      .then((res) => {
        setPosts((prev) => (first ? (res?.items ?? []) : [...prev, ...(res?.items ?? [])]))
        setNextBefore(res?.nextBefore ?? null)
      })
      .catch((e) => { if (first) setPosts([]); setError(apiErrorMessage(e, 'Could not load posts.')) })
      .finally(() => { setLoading(false); setLoadingMore(false) })
  }, [query])

  useEffect(() => { load(null) }, [load])

  async function removePost(post) {
    if (!window.confirm(`Remove this post by ${post.author?.fullName ?? 'this user'}? This cannot be undone.`)) return
    try {
      await adminApi.removePost(post.id)
      setPosts((prev) => prev.filter((p) => p.id !== post.id))
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not remove the post.'))
    }
  }

  async function toggleComments(post) {
    if (openComments[post.id]) {
      setOpenComments((prev) => { const { [post.id]: _drop, ...rest } = prev; return rest })
      return
    }
    setOpenComments((prev) => ({ ...prev, [post.id]: 'loading' }))
    try {
      const comments = await adminApi.postComments(post.id)
      setOpenComments((prev) => ({ ...prev, [post.id]: comments ?? [] }))
    } catch (e) {
      setOpenComments((prev) => { const { [post.id]: _drop, ...rest } = prev; return rest })
      setError(apiErrorMessage(e, 'Could not load comments.'))
    }
  }

  async function removeComment(post, comment) {
    if (!window.confirm('Remove this comment?')) return
    try {
      await adminApi.removeComment(post.id, comment.id)
      setOpenComments((prev) => ({ ...prev, [post.id]: prev[post.id].filter((c) => c.id !== comment.id) }))
      setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, commentCount: Math.max(0, p.commentCount - 1) } : p)))
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not remove the comment.'))
    }
  }

  return (
    <div>
      <PageHeader title="Feed moderation" description="Review and remove posts and comments. Every removal is audit-logged." />

      <div className="relative mb-4">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-tertiary" />
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Search post text…"
          className="h-10 w-full rounded-md border border-border bg-surface-sunken pl-9 pr-3 text-sm text-text-primary placeholder:text-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        />
      </div>

      {error && <p role="alert" className="mb-4 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : posts.length === 0 ? (
        <Card><EmptyState icon={Flag} title="No posts found" description="Nothing matches, or nobody has posted yet." /></Card>
      ) : (
        <div className="flex flex-col gap-4">
          {posts.map((post) => {
            const comments = openComments[post.id]
            return (
              <Card key={post.id} className="p-5">
                <div className="flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-xs font-medium text-accent">
                    {initials(post.author?.fullName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-text-primary">
                      {post.author?.fullName} <span className="font-mono text-xs font-normal text-text-tertiary">{post.author?.role} · {post.visibility}</span>
                    </p>
                    <p className="text-xs text-text-tertiary">{timeAgo(post.createdAt)}</p>
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm text-text-secondary">{post.content}</p>
                    {post.imageUrl && <img src={post.imageUrl} alt="" className="mt-3 max-h-60 rounded-md border border-border-soft" />}
                  </div>
                  <Button variant="ghost" size="sm" leftIcon={<Trash2 className="size-4" />} onClick={() => removePost(post)} className="text-danger">
                    Remove
                  </Button>
                </div>

                <div className="mt-3 flex items-center gap-4 border-t border-border-soft pt-3 text-xs text-text-tertiary">
                  <span>{post.likeCount} likes</span>
                  <button type="button" onClick={() => toggleComments(post)} className="inline-flex items-center gap-1 hover:text-text-primary">
                    <MessageSquare className="size-3.5" /> {post.commentCount} comments {comments ? '(hide)' : '(show)'}
                  </button>
                </div>

                {comments === 'loading' && <div className="mt-3"><Spinner /></div>}
                {Array.isArray(comments) && (
                  <ul className="mt-3 flex flex-col gap-2">
                    {comments.length === 0 && <li className="text-xs text-text-tertiary">No comments.</li>}
                    {comments.map((c) => (
                      <li key={c.id} className="flex items-start justify-between gap-3 rounded-md bg-surface-raised px-3 py-2">
                        <p className="text-sm text-text-secondary">
                          <span className="font-medium text-text-primary">{c.author?.fullName}: </span>{c.content}
                        </p>
                        <button type="button" onClick={() => removeComment(post, c)} aria-label="Remove comment" className="shrink-0 text-danger">
                          <Trash2 className="size-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )
          })}
          {nextBefore != null && (
            <div className="flex justify-center">
              <Button variant="secondary" isLoading={loadingMore} onClick={() => load(nextBefore)}>Load older posts</Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
