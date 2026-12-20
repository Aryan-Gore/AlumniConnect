/**
 * FeedPage — /feed
 *
 * Features:
 *  - Cursor-paginated post feed (load-more button at bottom)
 *  - Create-post composer (PUBLIC / ALUMNI_ONLY / DEPARTMENT / CONNECTIONS)
 *  - Like / unlike toggle with optimistic count
 *  - Inline comment thread (toggle per post)
 *  - Delete own post
 *  - Filters: ?author=<userId> (profile deep-link), ?departmentId=<id>
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { feedApi } from '@/api/feedApi'
import { useAuth } from '@/hooks/useAuth'
import { Heart, MessageCircle, Image as ImageIcon, Globe, Trash2, X, Send } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { assetUrl } from '@/utils/assetUrl'
import { apiErrorMessage } from '@/utils/apiError'
import { Spinner } from '@/components/ui/Spinner'

// ─── helpers ──────────────────────────────────────────────────────────────────

function formatRelative(iso) {
  if (!iso) return ''
  const diff = Date.now() - new Date(iso).getTime()
  const s = Math.floor(diff / 1000)
  if (s < 60) return 'Just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 7) return `${d}d ago`
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' })
}

const VISIBILITY_LABELS = {
  PUBLIC: 'Everyone',
  ALUMNI_ONLY: 'Alumni only',
  DEPARTMENT: 'My department',
  CONNECTIONS: 'Connections',
}

// ─── CommentSection ───────────────────────────────────────────────────────────

function CommentSection({ postId }) {
  const { user } = useAuth()
  const [comments, setComments] = useState(null)
  const [input, setInput] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    feedApi.comments(postId)
      .then((res) => { if (!cancelled) setComments(res ?? []) })
      .catch(() => { if (!cancelled) setComments([]) })
    return () => { cancelled = true }
  }, [postId])

  const handleSubmit = async () => {
    const text = input.trim()
    if (!text || submitting) return
    setSubmitting(true)
    try {
      const c = await feedApi.addComment(postId, text)
      setComments((prev) => [...(prev ?? []), c])
      setInput('')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (commentId) => {
    await feedApi.deleteComment(postId, commentId).catch(() => {})
    setComments((prev) => (prev ?? []).filter((c) => c.id !== commentId))
  }

  return (
    <div className="border-t border-border-soft px-4 pb-4 pt-3">
      <div className="flex items-center gap-2">
        <Avatar src={user?.profilePhotoUrl} name={user?.fullName ?? '?'} size="sm" />
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSubmit() } }}
          placeholder="Add a comment…"
          className="h-10 flex-1 rounded-full border border-border bg-surface px-4 text-sm text-text-primary placeholder:text-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        />
        <button
          onClick={handleSubmit}
          disabled={!input.trim() || submitting}
          className="rounded-full p-2 text-accent hover:bg-accent-soft disabled:opacity-40"
          aria-label="Post comment"
        >
          <Send className="size-4" />
        </button>
      </div>

      {comments === null && <div className="flex justify-center py-3"><Spinner size="sm" /></div>}

      <div className="mt-3 flex flex-col gap-3">
        {(comments ?? []).map((c) => (
          <div key={c.id} className="flex gap-2">
            <Avatar src={c.author?.profilePhotoUrl} name={c.author?.fullName ?? '?'} size="sm" />
            <div className="min-w-0 flex-1 rounded-lg rounded-tl-none bg-surface-raised px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-text-primary">{c.author?.fullName}</span>
                <span className="flex items-center gap-2 text-xs text-text-tertiary">
                  {formatRelative(c.createdAt)}
                  {c.author?.id === user?.id && (
                    <button onClick={() => handleDelete(c.id)} className="hover:text-danger" aria-label="Delete comment">
                      <X className="size-3.5" />
                    </button>
                  )}
                </span>
              </div>
              {c.author?.headline && <p className="truncate text-xs text-text-tertiary">{c.author.headline}</p>}
              <p className="mt-1 whitespace-pre-wrap text-sm text-text-primary">{c.content}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── PostCard ─────────────────────────────────────────────────────────────────

function ActionButton({ active, onClick, icon: Icon, children, activeClass = 'text-accent' }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-2 rounded-md py-2.5 text-sm font-medium transition-colors hover:bg-surface-raised ${
        active ? activeClass : 'text-text-secondary'
      }`}
    >
      <Icon className="size-[18px]" fill={active ? 'currentColor' : 'none'} />
      {children}
    </button>
  )
}

function PostCard({ post, currentUserId, onDelete }) {
  const [liked, setLiked] = useState(post.likedByViewer ?? false)
  const [likeCount, setLikeCount] = useState(post.likeCount ?? 0)
  const [showComments, setShowComments] = useState(false)
  const [toggling, setToggling] = useState(false)
  const image = assetUrl(post.imageUrl)

  const handleLike = async () => {
    if (toggling) return
    setToggling(true)
    const wasLiked = liked
    setLiked(!wasLiked)
    setLikeCount((c) => c + (wasLiked ? -1 : 1))
    try {
      const res = wasLiked ? await feedApi.unlike(post.id) : await feedApi.like(post.id)
      setLiked(res.liked)
      setLikeCount(res.likeCount)
    } catch {
      setLiked(wasLiked)
      setLikeCount((c) => c + (wasLiked ? 1 : -1))
    } finally {
      setToggling(false)
    }
  }

  return (
    <article className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="flex items-start gap-3 px-4 pt-4">
        <Avatar src={post.author?.profilePhotoUrl} name={post.author?.fullName ?? '?'} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-text-primary">
            {post.author?.fullName}
            {post.author?.role && (
              <span className="ml-2 rounded bg-accent-soft px-1.5 py-0.5 align-middle font-mono text-[10px] font-medium uppercase text-accent">
                {post.author.role}
              </span>
            )}
          </p>
          {post.author?.headline && <p className="truncate text-xs text-text-secondary">{post.author.headline}</p>}
          <p className="flex items-center gap-1 text-xs text-text-tertiary">
            {formatRelative(post.createdAt)} · <Globe className="size-3" />
            {post.visibility !== 'PUBLIC' && <span>{VISIBILITY_LABELS[post.visibility] ?? post.visibility}</span>}
          </p>
        </div>
        {post.author?.id === currentUserId && (
          <button onClick={() => onDelete(post.id)} className="rounded-full p-2 text-text-tertiary hover:bg-surface-raised hover:text-danger" aria-label="Delete post">
            <Trash2 className="size-4" />
          </button>
        )}
      </div>

      {post.content && (
        <p className="whitespace-pre-wrap px-4 pt-3 text-sm leading-relaxed text-text-primary">{post.content}</p>
      )}

      {image && (
        <img src={image} alt="Post attachment" loading="lazy" className="mt-3 max-h-[32rem] w-full bg-surface-sunken object-contain" />
      )}

      {(likeCount > 0 || post.commentCount > 0) && (
        <div className="flex items-center justify-between px-4 pt-3 text-xs text-text-tertiary">
          <span className="flex items-center gap-1">
            {likeCount > 0 && (<><Heart className="size-3.5 fill-red-500 text-red-500" /> {likeCount}</>)}
          </span>
          {post.commentCount > 0 && (
            <button onClick={() => setShowComments((v) => !v)} className="hover:underline">
              {post.commentCount} comment{post.commentCount === 1 ? '' : 's'}
            </button>
          )}
        </div>
      )}

      <div className="mx-2 mt-2 flex border-t border-border-soft py-1">
        <ActionButton active={liked} onClick={handleLike} icon={Heart} activeClass="text-red-500">Like</ActionButton>
        <ActionButton active={showComments} onClick={() => setShowComments((v) => !v)} icon={MessageCircle}>Comment</ActionButton>
      </div>

      {showComments && <CommentSection postId={post.id} />}
    </article>
  )
}

// ─── CreatePostCard ───────────────────────────────────────────────────────────

function CreatePostCard({ user, onCreated }) {
  const [open, setOpen] = useState(false)
  const [content, setContent] = useState('')
  const [visibility, setVisibility] = useState('PUBLIC')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const textareaRef = useRef(null)
  const fileRef = useRef(null)

  const reset = () => {
    setOpen(false); setContent(''); setVisibility('PUBLIC'); setFile(null); setError(null)
    if (preview) URL.revokeObjectURL(preview)
    setPreview(null)
  }

  const openComposer = () => {
    setOpen(true)
    setTimeout(() => textareaRef.current?.focus(), 50)
  }

  const pickFile = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) { setError('Please choose an image file.'); return }
    if (preview) URL.revokeObjectURL(preview)
    setFile(f)
    setPreview(URL.createObjectURL(f))
    setError(null)
    setOpen(true)
  }

  const handleSubmit = async () => {
    const text = content.trim()
    if ((!text && !file) || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      let imageUrl
      if (file) imageUrl = (await feedApi.uploadImage(file)).url
      const post = await feedApi.createPost({ content: text, visibility, ...(imageUrl ? { imageUrl } : {}) })
      onCreated(post)
      reset()
    } catch (e) {
      setError(apiErrorMessage(e, 'Failed to post. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="flex items-center gap-3">
        <Avatar src={user?.profilePhotoUrl} name={user?.fullName ?? '?'} size="lg" />
        {!open ? (
          <button
            onClick={openComposer}
            className="h-12 flex-1 rounded-full border border-border px-5 text-left text-sm font-medium text-text-secondary hover:bg-surface-raised"
          >
            Start a post
          </button>
        ) : (
          <div>
            <p className="text-sm font-semibold text-text-primary">{user?.fullName}</p>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
              className="mt-0.5 rounded-md border border-border bg-surface-sunken px-2 py-0.5 text-xs text-text-secondary focus-visible:outline-none"
            >
              {Object.entries(VISIBILITY_LABELS).map(([v, label]) => (
                <option key={v} value={v}>{label}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {open && (
        <div className="mt-3">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="What do you want to talk about?"
            rows={4}
            className="w-full resize-none rounded-md border border-border bg-surface-sunken px-4 py-3 text-sm text-text-primary placeholder:text-text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          />
          {preview && (
            <div className="relative mt-3">
              <img src={preview} alt="Selected" className="max-h-80 w-full rounded-md bg-surface-sunken object-contain" />
              <button
                onClick={() => { URL.revokeObjectURL(preview); setPreview(null); setFile(null) }}
                className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80"
                aria-label="Remove photo"
              >
                <X className="size-4" />
              </button>
            </div>
          )}
          {error && <p className="mt-2 text-xs text-danger">{error}</p>}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between">
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickFile} />
        <button
          onClick={() => fileRef.current?.click()}
          className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-text-secondary hover:bg-surface-raised"
        >
          <ImageIcon className="size-5 text-accent" /> Photo
        </button>
        {open && (
          <div className="flex items-center gap-2">
            <button onClick={reset} className="rounded-full px-4 py-1.5 text-sm text-text-secondary hover:bg-surface-raised">Cancel</button>
            <button
              onClick={handleSubmit}
              disabled={(!content.trim() && !file) || submitting}
              className="flex items-center gap-2 rounded-full bg-accent px-5 py-1.5 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-40"
            >
              {submitting && <Spinner size="xs" />}
              Post
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── FeedPage ─────────────────────────────────────────────────────────────────

export function FeedPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()

  const authorId = searchParams.get('author') || undefined
  const departmentId = searchParams.get('departmentId') || undefined

  const [posts, setPosts] = useState([])
  const [nextBefore, setNextBefore] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(null)

  const loadFeed = useCallback(async (reset = false) => {
    if (reset) {
      setLoading(true)
      setNextBefore(null)
    } else {
      setLoadingMore(true)
    }
    setError(null)
    try {
      const res = await feedApi.feed({
        limit: 20,
        ...(reset ? {} : { before: nextBefore }),
        ...(authorId ? { authorId } : {}),
        ...(departmentId ? { departmentId } : {}),
      })
      const items = res.items ?? []
      setPosts((prev) => (reset ? items : [...prev, ...items]))
      setNextBefore(res.nextBefore ?? null)
    } catch {
      setError('Failed to load feed. Please try again.')
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [nextBefore, authorId, departmentId]) // eslint-disable-line react-hooks/exhaustive-deps

  // initial load and on filter change
  useEffect(() => {
    loadFeed(true)
  }, [authorId, departmentId]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleCreated = (post) => {
    setPosts((prev) => [post, ...prev])
  }

  const handleDelete = async (postId) => {
    await feedApi.deletePost(postId).catch(() => {})
    setPosts((prev) => prev.filter((p) => p.id !== postId))
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-6">
      {/* title */}
      <div className="mb-4">
        <h1 className="font-display text-2xl font-medium text-text-primary">
          {authorId ? 'Posts' : departmentId ? 'Department Feed' : 'Feed'}
        </h1>
      </div>

      {/* composer — not shown on author-filtered view */}
      {!authorId && (
        <div className="mb-4">
          <CreatePostCard user={user} onCreated={handleCreated} />
        </div>
      )}

      {/* posts */}
      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : error ? (
        <div className="text-center py-16">
          <p className="text-red-500 text-sm mb-4">{error}</p>
          <button
            onClick={() => loadFeed(true)}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      ) : posts.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-text-tertiary text-sm">No posts yet. Be the first to share something!</p>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={user?.id}
              onDelete={handleDelete}
            />
          ))}

          {nextBefore && (
            <div className="flex justify-center pt-2">
              <button
                onClick={() => loadFeed(false)}
                disabled={loadingMore}
                className="px-6 py-2 rounded-xl border border-border text-sm text-text-secondary hover:bg-surface-raised disabled:opacity-50 flex items-center gap-2 transition-colors"
              >
                {loadingMore && <Spinner size="xs" />}
                Load older posts
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
