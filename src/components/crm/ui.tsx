import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/* ------------------------------------------------------------------ */
/* Icons (stroke, 24x24) — tanpa dependensi tambahan                    */
/* ------------------------------------------------------------------ */

const PATHS = {
  home: (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  send: (
    <>
      <path d="M22 2 11 13" />
      <path d="M22 2 15 22l-4-9-9-4z" />
    </>
  ),
  file: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h5" />
    </>
  ),
  facebook: <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  pencil: (
    <>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  message: (
    <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" />
  ),
  layers: (
    <>
      <path d="m12 2 10 5-10 5L2 7z" />
      <path d="m2 17 10 5 10-5M2 12l10 5 10-5" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  more: (
    <>
      <circle cx="12" cy="5" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="12" cy="19" r="1" />
    </>
  ),
  megaphone: (
    <>
      <path d="m3 11 18-5v12L3 14z" />
      <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
    </>
  ),
  gift: (
    <>
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
      <path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4M12 8h.01" />
    </>
  ),
  bell: (
    <>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m8.5 12 2.5 2.5 4.5-5" />
    </>
  ),
  arrowUp: <path d="M12 19V5M5 12l7-7 7 7" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </>
  ),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  refresh: (
    <>
      <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" />
      <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" />
      <path d="M21 3v5h-5M3 21v-5h5" />
    </>
  ),
  upload: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m17 8-5-5-5 5M12 3v12" />
    </>
  ),
  trash: (
    <>
      <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
      <path d="M19 15v4M17 17h4" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" />
    </>
  ),
  braces: (
    <path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1M16 21h1a2 2 0 0 0 2-2v-5a2 2 0 0 1 2-2 2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1" />
  ),
  shield: (
    <>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" />
    </>
  ),
  zap: <path d="M13 2 3 14h9l-1 8 10-12h-9z" />,
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, className = 'h-5 w-5' }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Data helpers                                                         */
/* ------------------------------------------------------------------ */

export function useAction<V>(fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSettled: async () => {
      // Tandai semua data basi lalu ambil ulang yang sedang tampil, supaya tabel/daftar langsung terbarui.
      await qc.invalidateQueries({ refetchType: 'none' })
      await qc.refetchQueries({ type: 'active' })
    },
  })
}

export type Tone = 'emerald' | 'sky' | 'violet' | 'amber' | 'rose' | 'slate'

export const TONE: Record<Tone, { chip: string; tile: string; text: string }> = {
  emerald: {
    chip: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
    tile: 'bg-emerald-100/80 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
    text: 'text-emerald-600 dark:text-emerald-400',
  },
  sky: {
    chip: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
    tile: 'bg-sky-100/80 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
    text: 'text-sky-600 dark:text-sky-400',
  },
  violet: {
    chip: 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300',
    tile: 'bg-violet-100/80 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300',
    text: 'text-violet-600 dark:text-violet-400',
  },
  amber: {
    chip: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
    tile: 'bg-amber-100/80 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
    text: 'text-amber-600 dark:text-amber-400',
  },
  rose: {
    chip: 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300',
    tile: 'bg-rose-100/80 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
    text: 'text-rose-600 dark:text-rose-400',
  },
  slate: {
    chip: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    text: 'text-slate-500 dark:text-slate-400',
  },
}

/** Status template: Draft (lokal), Aktif (lokal, siap kirim), Approved (disetujui Meta). */
export function templateStatus(status: string): { label: string; tone: Tone; sendable: boolean } {
  switch (status.toUpperCase()) {
    case 'ACTIVE':
      return { label: 'Aktif', tone: 'emerald', sendable: true }
    case 'APPROVED':
      return { label: 'Approved', tone: 'sky', sendable: true }
    case 'DRAFT':
      return { label: 'Draft', tone: 'slate', sendable: false }
    case 'PENDING':
    case 'IN_APPEAL':
      return { label: 'Menunggu', tone: 'amber', sendable: false }
    default:
      return { label: status.charAt(0) + status.slice(1).toLowerCase(), tone: 'rose', sendable: false }
  }
}

/** Status umum (pesan, FB post, kontak). */
export function genericTone(status: string): Tone {
  const s = status.toUpperCase()
  if (s.includes('FAIL') || s.includes('ERR') || s === 'REJECTED' || s === 'DEAD') return 'rose'
  if (['READ', 'DELIVERED', 'SENT', 'PUBLISHED', 'OPT-IN', 'WA_WEB'].includes(s)) return 'emerald'
  if (['PENDING', 'QUEUED', 'SCHEDULED'].includes(s)) return 'amber'
  if (s === 'SKIPPED') return 'slate'
  return 'slate'
}

const STATUS_LABEL: Record<string, string> = {
  WA_WEB: 'Dibuka di WA Web',
  PUBLISHED: 'Terbit',
  SCHEDULED: 'Terjadwal',
  DRAFT: 'Draft',
  FAILED: 'Gagal',
  READ: 'Dibaca',
  DELIVERED: 'Terkirim',
  SENT: 'Dikirim',
  QUEUED: 'Antre',
  SKIPPED: 'Dilewati',
}

/* ------------------------------------------------------------------ */
/* Primitives                                                           */
/* ------------------------------------------------------------------ */

export const card =
  'rounded-3xl border border-slate-200/70 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)] dark:border-slate-800 dark:bg-slate-900/80'

export const field =
  'w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 transition focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white dark:disabled:bg-slate-900'

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-[15px] font-semibold text-white shadow-[0_8px_20px_-8px_rgba(5,150,105,0.6)] transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none cursor-pointer'

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-400/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer'

export function Chip({ tone, icon, children }: { tone: Tone; icon?: IconName; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${TONE[tone].chip}`}
    >
      {icon && <Icon name={icon} className="h-3.5 w-3.5" />}
      {children}
    </span>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const tone = genericTone(status)
  const label = STATUS_LABEL[status.toUpperCase()] ?? status
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[tone].chip}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  )
}

export function Err({ e }: { e: Error | null }) {
  if (!e) return null
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
    >
      {e.message}
    </div>
  )
}

export function Label({ icon, htmlFor, children }: { icon: IconName; htmlFor?: string; children: ReactNode }) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200"
    >
      <Icon name={icon} className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
      {children}
    </label>
  )
}

export function SectionHeader({
  icon,
  title,
  subtitle,
  solid = false,
  action,
}: {
  icon: IconName
  title: string
  subtitle?: string
  solid?: boolean
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-4">
        <span
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
            solid
              ? 'bg-emerald-600 text-white shadow-[0_8px_20px_-8px_rgba(5,150,105,0.7)]'
              : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
          }`}
        >
          <Icon name={icon} className="h-6 w-6" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">{title}</h2>
          {subtitle && <p className="text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

export function Empty({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 px-6 py-12 text-center dark:border-slate-800">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <p className="font-semibold text-slate-700 dark:text-slate-200">{title}</p>
      {children && <p className="mt-1 max-w-xs text-sm text-slate-500 dark:text-slate-400">{children}</p>}
    </div>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  className = '',
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  className?: string
}) {
  return (
    <div className={`relative ${className}`}>
      <Icon
        name="search"
        className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-400"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={`${field} pl-11`}
      />
    </div>
  )
}

/** Menu titik-tiga sederhana yang tertutup saat klik di luar / Escape. */
export function KebabMenu({
  label,
  items,
}: {
  label: string
  items: { label: string; icon: IconName; onClick: () => void; danger?: boolean; disabled?: boolean }[]
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white cursor-pointer"
      >
        <Icon name="more" className="h-5 w-5" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-2 w-44 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              disabled={it.disabled}
              onClick={() => {
                setOpen(false)
                it.onClick()
              }}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${
                it.danger
                  ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50'
                  : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Icon name={it.icon} className="h-4 w-4" />
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const STAT_BG: Partial<Record<Tone, string>> = {
  emerald: 'from-emerald-50 to-white border-emerald-100 dark:from-emerald-500/10 dark:to-slate-900 dark:border-emerald-900/50',
  sky: 'from-sky-50 to-white border-sky-100 dark:from-sky-500/10 dark:to-slate-900 dark:border-sky-900/50',
  violet: 'from-violet-50 to-white border-violet-100 dark:from-violet-500/10 dark:to-slate-900 dark:border-violet-900/50',
  amber: 'from-amber-50 to-white border-amber-100 dark:from-amber-500/10 dark:to-slate-900 dark:border-amber-900/50',
}

/** Kartu statistik berwarna — dipakai di Dashboard dan halaman lain. */
export function StatCard({ label, value, icon, tone, sub }: { label: string; value: number | string; icon: IconName; tone: Tone; sub: ReactNode }) {
  return (
    <div className={`flex items-center gap-4 rounded-3xl border bg-gradient-to-br p-5 ${STAT_BG[tone] ?? 'border-slate-200 from-white to-white'}`}>
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${TONE[tone].tile}`}>
        <Icon name={icon} className="h-7 w-7" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">{label}</p>
        <p className="text-3xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-white">{value}</p>
        <p className="truncate text-sm text-slate-500 dark:text-slate-400">{sub}</p>
      </div>
    </div>
  )
}

export const statGrid = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'

export function formatDate(d: Date | string | null | undefined) {
  if (!d) return '—'
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(d),
  )
}

/** Panel geser dari kanan untuk form tambah/edit. Tutup lewat overlay, tombol X, atau Escape. */
export function SidePanel({
  open,
  onClose,
  icon,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  icon: IconName
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>('input, textarea, select')?.focus())
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  // Portal ke <body>: elemen fixed di dalam induk ber-transform (mis. animasi .rise-in)
  // akan terkunci ke induknya, sehingga footer panel bisa terdorong keluar layar.
  if (!mounted) return null
  return createPortal(
    <div className={`fixed inset-0 z-50 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-300 ease-out dark:bg-slate-900 sm:inset-y-3 sm:right-3 sm:rounded-3xl ${
          open ? 'translate-x-0' : 'translate-x-[110%]'
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-6 dark:border-slate-800">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-[0_8px_20px_-8px_rgba(5,150,105,0.7)]">
              <Icon name={icon} className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">{title}</h2>
              {subtitle && <p className="text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <Icon name="x" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-6">{open && children}</div>
        {footer && <div className="shrink-0 border-t border-slate-100 p-6 dark:border-slate-800">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
