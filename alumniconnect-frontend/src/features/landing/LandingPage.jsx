import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  GraduationCap,
  ArrowRight,
  Database,
  FileSpreadsheet,
  Users2,
  Handshake,
  CalendarDays,
  Briefcase,
  MessageSquare,
  ShieldCheck,
  BarChart3,
  Heart,
  MessageCircle,
  CheckCheck,
  Check,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { publicApi } from '@/api/publicApi'
import { formatCount } from '@/utils/formatters'
import { ROUTES } from '@/utils/constants'

const NAV = [
  { href: '#features', label: 'Features' },
  { href: '#how', label: 'How it works' },
  { href: '#audiences', label: "Who it's for" },
]

const FEATURES = [
  { icon: Database, title: 'One record per alumnus', text: 'Institutions import graduates in bulk. Each alumnus then claims and maintains a single profile, with no duplicates.' },
  { icon: Users2, title: 'Searchable directory', text: 'Find alumni by department, batch, company or skill, with profiles that stay current because their owners update them.' },
  { icon: Handshake, title: 'Mentorship', text: 'Students request guidance, alumni accept, and the whole relationship is tracked from request to completion.' },
  { icon: Briefcase, title: 'Jobs and referrals', text: 'Alumni post openings that go through admin moderation before students see and apply to them.' },
  { icon: CalendarDays, title: 'Events', text: 'Reunions, talks and workshops with registration, so attendance is counted instead of guessed.' },
  { icon: MessageSquare, title: 'Chat and community feed', text: 'Direct messages with sent and seen status, department rooms, and a feed for photos and updates.' },
  { icon: FileSpreadsheet, title: 'Bulk CSV import', text: 'Upload, map columns, preview errors and duplicates, then confirm. Every import is kept in a history.' },
  { icon: BarChart3, title: 'Analytics for the office', text: 'Claimed versus unclaimed profiles, alumni by department and graduation year, and engagement at a glance.' },
  { icon: ShieldCheck, title: 'Role-based and auditable', text: 'Separate access for students, alumni and admins, with an audit log of administrative actions.' },
]

const STEPS = [
  { title: 'Institution imports records', text: 'The alumni office uploads a CSV. Duplicates and bad rows are flagged before anything is saved.' },
  { title: 'Alumnus claims their profile', text: 'They confirm their name, enrollment number, email and graduation year, then set a password.' },
  { title: 'Everyone stays connected', text: 'Alumni update their details, mentor students, post jobs and join events. The record stays alive.' },
]

const AUDIENCES = [
  { who: 'Students', points: ['Find alumni mentors in your field', 'Apply to alumni-posted jobs', 'Join events and department rooms'], cta: 'Create student account', to: ROUTES.REGISTER },
  { who: 'Alumni', points: ['Claim the record your university already holds', 'Keep your career details current', 'Mentor, hire and reconnect'], cta: 'Claim your profile', to: ROUTES.CLAIM_PROFILE },
  { who: 'Alumni office', points: ['Replace spreadsheets with one source of truth', 'Moderate jobs and posts', 'Track engagement with live analytics'], cta: 'Admin sign in', to: ROUTES.LOGIN },
]

function Logo() {
  return (
    <Link to={ROUTES.HOME} className="flex items-center gap-2" aria-label="AlumniConnect home">
      <span className="flex size-8 items-center justify-center rounded-md bg-accent text-white">
        <GraduationCap className="size-5" aria-hidden />
      </span>
      <span className="text-lg leading-none">
        <span className="font-medium text-text-primary">Alumni</span>
        <span className="font-semibold text-accent">Connect</span>
      </span>
    </Link>
  )
}

/** A static, illustrative mock of the product. The names and numbers are sample content, not real data. */
function ProductPreview() {
  return (
    <div className="relative mx-auto w-full max-w-lg" aria-hidden>
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-br from-accent/15 via-transparent to-accent/5 blur-2xl" />
      <div className="rounded-xl border border-border bg-surface p-4 shadow-xl shadow-slate-900/10">
        <div className="flex items-center gap-1.5 border-b border-border-soft pb-3">
          <span className="size-2.5 rounded-full bg-red-300" />
          <span className="size-2.5 rounded-full bg-amber-300" />
          <span className="size-2.5 rounded-full bg-emerald-300" />
          <span className="ml-3 rounded bg-surface-raised px-3 py-0.5 text-[11px] text-text-tertiary">alumniconnect / feed</span>
          <span className="ml-auto text-[10px] font-medium uppercase tracking-wide text-text-tertiary">Sample data</span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {[['Alumni records', '1,248'], ['Claimed', '732'], ['Mentorships', '64']].map(([l, v]) => (
            <div key={l} className="rounded-lg border border-border-soft bg-surface-sunken px-3 py-2">
              <p className="text-[10px] uppercase tracking-wide text-text-tertiary">{l}</p>
              <p className="font-mono text-lg font-semibold text-text-primary">{v}</p>
            </div>
          ))}
        </div>

        <div className="mt-3 rounded-lg border border-border-soft p-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">RS</span>
            <div>
              <p className="text-sm font-semibold text-text-primary">Rahul Sharma</p>
              <p className="text-[11px] text-text-tertiary">Software Engineer · CSE 2019</p>
            </div>
          </div>
          <p className="mt-2.5 text-[13px] leading-relaxed text-text-secondary">
            Hiring two interns for our Indore team. Happy to refer students from SVVV. Reach out through mentorship.
          </p>
          <div className="mt-2.5 flex items-center gap-4 border-t border-border-soft pt-2 text-xs text-text-tertiary">
            <span className="flex items-center gap-1"><Heart className="size-3.5 fill-red-500 text-red-500" /> 24</span>
            <span className="flex items-center gap-1"><MessageCircle className="size-3.5" /> 6</span>
          </div>
        </div>

        <div className="mt-3 space-y-1.5 rounded-lg bg-surface-raised p-3">
          <div className="ml-auto w-fit max-w-[80%] rounded-lg rounded-br-sm bg-accent px-3 py-1.5 text-[13px] text-white">
            Hi! Could we talk about interview prep?
            <span className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-white/80"><CheckCheck className="size-3.5" /> 10:42</span>
          </div>
          <div className="w-fit max-w-[80%] rounded-lg rounded-bl-sm bg-surface px-3 py-1.5 text-[13px] text-text-primary">
            Of course. Let's set up a mentorship session.
          </div>
        </div>
      </div>
    </div>
  )
}

export function LandingPage() {
  const [stats, setStats] = useState(null)

  useEffect(() => {
    let cancelled = false
    publicApi.stats()
      .then((data) => {
        if (cancelled || !data) return
        const next = [
          { label: 'Alumni records', value: data.alumniRecords ?? data.totalAlumni ?? 0 },
          { label: 'Claimed profiles', value: data.alumniMembers ?? data.claimedProfiles ?? 0 },
          { label: 'Active mentorships', value: data.activeMentorships ?? 0 },
        ]
        if (next.some((s) => s.value > 0)) setStats(next)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  return (
    <div className="scroll-smooth bg-bg text-text-primary">
      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-border-soft bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm font-medium text-text-secondary md:flex" aria-label="Sections">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="hover:text-text-primary">{n.label}</a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Button as={Link} to={ROUTES.LOGIN} variant="ghost" size="sm" className="whitespace-nowrap">Sign in</Button>
            <span className="hidden sm:inline-flex">
              <Button as={Link} to={ROUTES.CLAIM_PROFILE} size="sm" className="whitespace-nowrap">Claim profile</Button>
            </span>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-14 px-6 py-16 lg:grid-cols-2 lg:py-24">
        <div>
          <p className="inline-flex max-w-full items-center gap-2 rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
            <span className="size-1.5 rounded-full bg-accent" /> Shri Vaishnav Vidyapeeth Vishwavidyalaya, Indore
          </p>
          <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            Keep every graduate connected to the university, <span className="text-accent">for life</span>.
          </h1>
          <p className="mt-5 max-w-xl text-balance text-base leading-relaxed text-text-secondary sm:text-lg">
            AlumniConnect replaces scattered spreadsheets and WhatsApp groups with one verified record for each
            alumnus, plus mentorship, jobs, events and chat that give them a reason to stay.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button as={Link} to={ROUTES.CLAIM_PROFILE} size="lg" rightIcon={<ArrowRight className="size-4" />}>
              I'm an alumnus
            </Button>
            <Button as={Link} to={ROUTES.REGISTER} variant="secondary" size="lg">
              I'm a current student
            </Button>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-text-secondary">
            {['Free for students and alumni', 'Verified against university records', 'Your data stays with the institution'].map((t) => (
              <li key={t} className="flex items-center gap-1.5"><Check className="size-4 text-success" /> {t}</li>
            ))}
          </ul>
        </div>
        <ProductPreview />
      </section>

      {/* Live numbers, only shown when the service is reachable */}
      {stats && (
        <section className="border-y border-border-soft bg-surface">
          <dl className="mx-auto grid max-w-4xl grid-cols-3 divide-x divide-border-soft px-6 py-8 text-center">
            {stats.map((s) => (
              <div key={s.label} className="px-2">
                <dd className="font-mono text-3xl font-semibold tabular-nums text-text-primary">{formatCount(s.value)}</dd>
                <dt className="mt-1 text-xs uppercase tracking-wider text-text-tertiary">{s.label}</dt>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold text-accent">Features</p>
          <h2 className="mt-2 text-balance text-3xl font-semibold tracking-tight">Everything an alumni office needs in one place</h2>
          <p className="mt-3 text-text-secondary">From the first CSV upload to a thriving community, without juggling five different tools.</p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <article key={title} className="rounded-xl border border-border bg-surface p-6 transition-shadow hover:shadow-md">
              <span className="flex size-10 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <Icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 border-y border-border-soft bg-surface py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-accent">How it works</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">From spreadsheet to community in three steps</h2>
          </div>
          <ol className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative rounded-xl border border-border-soft bg-surface-sunken p-6">
                <span className="flex size-9 items-center justify-center rounded-full bg-accent font-mono text-sm font-semibold text-white">{i + 1}</span>
                <h3 className="mt-4 font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Audiences */}
      <section id="audiences" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold text-accent">Who it's for</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">Built for three groups</h2>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {AUDIENCES.map((a) => (
            <div key={a.who} className="flex flex-col rounded-xl border border-border bg-surface p-7">
              <h3 className="text-lg font-semibold">{a.who}</h3>
              <ul className="mt-4 flex-1 space-y-2.5 text-sm text-text-secondary">
                {a.points.map((p) => (
                  <li key={p} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-success" /> {p}</li>
                ))}
              </ul>
              <Button as={Link} to={a.to} variant="secondary" className="mt-6 w-full justify-center">{a.cta}</Button>
            </div>
          ))}
        </div>
      </section>

      {/* Closing call to action */}
      <section className="px-6 pb-20">
        <div className="mx-auto max-w-5xl rounded-2xl bg-accent px-8 py-14 text-center text-white">
          <h2 className="text-balance text-3xl font-semibold tracking-tight">Your university already has your record. Claim it.</h2>
          <p className="mx-auto mt-3 max-w-xl text-white/85">It takes about a minute with your name, enrollment number, email and graduation year.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to={ROUTES.CLAIM_PROFILE} className="inline-flex items-center gap-2 rounded-md bg-white px-6 py-3 text-sm font-semibold text-accent hover:bg-white/90">
              Claim your profile <ArrowRight className="size-4" />
            </Link>
            <Link to={ROUTES.LOGIN} className="inline-flex items-center rounded-md border border-white/50 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">
              Sign in
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border-soft bg-surface">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Logo />
            <p className="mt-3 max-w-sm text-sm text-text-secondary">
              A platform for alumni data management and engagement, built as a final-year B.Tech project at
              Shri Vaishnav Vidyapeeth Vishwavidyalaya, Indore.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-semibold">Product</h4>
            <ul className="mt-3 space-y-2 text-sm text-text-secondary">
              {NAV.map((n) => <li key={n.href}><a href={n.href} className="hover:text-text-primary">{n.label}</a></li>)}
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold">Get started</h4>
            <ul className="mt-3 space-y-2 text-sm text-text-secondary">
              <li><Link to={ROUTES.LOGIN} className="hover:text-text-primary">Sign in</Link></li>
              <li><Link to={ROUTES.REGISTER} className="hover:text-text-primary">Student sign up</Link></li>
              <li><Link to={ROUTES.CLAIM_PROFILE} className="hover:text-text-primary">Claim alumni profile</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-border-soft px-6 py-5 text-center text-xs text-text-tertiary">
          © {new Date().getFullYear()} AlumniConnect. Made by{' '}
          <a
            href="https://aryan-gore.github.io/CodeCraft-Studio/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-accent hover:underline"
          >
            CodeCraft Studio
          </a>
          .
        </div>
      </footer>
    </div>
  )
}
