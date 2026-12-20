import { createFileRoute } from '@tanstack/react-router'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import * as api from '../server/crm.functions'
import * as fbApi from '../server/fb.functions'
import * as bApi from '../server/broadcast.functions'
import ThemeToggle from '../components/ThemeToggle'
import { TemplateWorkspace } from '../components/crm/Templates'
import { FacebookAutoPost, Send } from '../components/crm/Pages'
import { Contacts } from '../components/crm/Contacts'
import { Icon, StatCard, btnPrimary, card, formatDate, statGrid, templateStatus, type IconName, type Tone } from '../components/crm/ui'
import { Broadcast } from '../components/crm/Broadcast'

const client = new QueryClient()
export const Route = createFileRoute('/')({
  component: () => (
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>
  ),
})

/* ------------------------------------------------------------------ */
/* Information architecture — satu sumber untuk sidebar & judul halaman */
/* ------------------------------------------------------------------ */

type PageId = 'dashboard' | 'kontak' | 'inbox' | 'template' | 'kirim' | 'broadcast' | 'automation' | 'facebook'

type NavItem = { id: PageId; label: string; icon: IconName; title: string; subtitle: string; soon?: boolean }

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'Utama',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: 'home', title: 'Dashboard', subtitle: 'Kelola kontak, sinkronkan template, dan kirim pesan WhatsApp.' },
    ],
  },
  {
    group: 'Pelanggan',
    items: [
      { id: 'kontak', label: 'Kontak', icon: 'users', title: 'Kontak', subtitle: 'Impor kontak dan kelola persetujuan menerima pesan.' },
      { id: 'inbox', label: 'Inbox', icon: 'message', title: 'Inbox', subtitle: 'Balas percakapan pelanggan dari satu tempat.', soon: true },
    ],
  },
  {
    group: 'Pesan',
    items: [
      { id: 'template', label: 'Template', icon: 'file', title: 'Template', subtitle: 'Buat, cari, dan kelola template pesan WhatsApp.' },
      { id: 'kirim', label: 'Kirim Pesan', icon: 'send', title: 'Kirim Pesan', subtitle: 'Kirim template ke kontak yang sudah opt-in.' },
      { id: 'broadcast', label: 'Broadcast', icon: 'megaphone', title: 'Broadcast', subtitle: 'Kirim satu template ke banyak kontak sekaligus.' },
    ],
  },
  {
    group: 'Otomasi',
    items: [
      { id: 'automation', label: 'Automation', icon: 'zap', title: 'Automation', subtitle: 'Balasan otomatis dan alur pesan berbasis pemicu.', soon: true },
      { id: 'facebook', label: 'FB Auto Post', icon: 'facebook', title: 'FB Auto Post', subtitle: 'Buat postingan dengan AI dan jadwalkan ke Facebook Page.' },
    ],
  },
]

const ALL = NAV.flatMap((g) => g.items)

/* ------------------------------------------------------------------ */

function App() {
  const [page, setPage] = useState<PageId>('dashboard')
  const [sendKey, setSendKey] = useState('')
  const [drawer, setDrawer] = useState(false)

  const contacts = useQuery({ queryKey: ['contacts'], queryFn: () => api.listContacts() })
  const templates = useQuery({ queryKey: ['templates'], queryFn: () => api.listTemplates() })
  const history = useQuery({ queryKey: ['messages'], queryFn: () => api.listMessages() })
  const fbPosts = useQuery({ queryKey: ['fb-posts'], queryFn: () => fbApi.listFbPosts() })
  const broadcasts = useQuery({ queryKey: ['broadcasts'], queryFn: () => bApi.listBroadcasts() })

  const counts: Partial<Record<PageId, number>> = {
    broadcast: broadcasts.data?.length ?? 0,
    kontak: contacts.data?.length ?? 0,
    template: templates.data?.length ?? 0,
    kirim: history.data?.length ?? 0,
    facebook: fbPosts.data?.length ?? 0,
  }

  const go = (id: PageId) => {
    setPage(id)
    setDrawer(false)
    window.scrollTo({ top: 0 })
  }
  const goSend = (key: string) => {
    setSendKey(key)
    go('kirim')
  }

  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : ''
  }, [drawer])

  const current = ALL.find((i) => i.id === page)!
  const notifications = [
    ...(history.data ?? []).filter((m) => m.error).map((m) => ({ id: `m${m.id}`, text: `Pesan ke ${m.name} gagal`, detail: m.error! })),
    ...(fbPosts.data ?? []).filter((p) => p.error).map((p) => ({ id: `f${p.id}`, text: `Postingan "${p.title}" gagal`, detail: p.error! })),
  ]

  const sidebar = <Sidebar page={page} counts={counts} onGo={go} />

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop sidebar */}
      <aside className="hidden w-[288px] shrink-0 p-4 pr-0 lg:block">
        <div className="sticky top-4 h-[calc(100vh-2rem)]">{sidebar}</div>
      </aside>

      {/* Mobile top bar + drawer */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/70 bg-white/85 px-4 py-3 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/85 lg:hidden">
        <Brand compact />
        <button
          type="button"
          aria-label="Buka menu"
          onClick={() => setDrawer(true)}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <Icon name="menu" />
        </button>
      </div>
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-[288px] max-w-[85vw] p-3">
            {sidebar}
            <button
              type="button"
              aria-label="Tutup menu"
              onClick={() => setDrawer(false)}
              className="absolute right-6 top-7 flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Icon name="x" />
            </button>
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1 px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pt-8">
        <div className="mx-auto max-w-[1400px]">
          <PageHeader
            title={current.title}
            subtitle={current.subtitle}
            actions={
              <>
                <Notifications items={notifications} />
                <HelpButton />
              </>
            }
          />

          <div key={page} className="rise-in">
            {page === 'dashboard' && (
              <div className="space-y-6">
                <Stats contacts={contacts.data} templates={templates.data} history={history.data} />
                <TemplateWorkspace onSend={goSend} />
              </div>
            )}
            {page === 'kontak' && <Contacts />}
            {page === 'template' && <TemplateWorkspace onSend={goSend} />}
            {page === 'kirim' && <Send key={sendKey} initialKey={sendKey} />}
            {page === 'broadcast' && <Broadcast />}
            {page === 'facebook' && <FacebookAutoPost />}
            {current.soon && <ComingSoon item={current} />}
          </div>
        </div>
      </main>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Shell components                                                     */
/* ------------------------------------------------------------------ */

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`flex shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-[0_8px_20px_-8px_rgba(5,150,105,0.7)] ${compact ? 'h-10 w-10' : 'h-12 w-12'}`}>
        <Icon name="grid" className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
      </span>
      <div className="min-w-0">
        <p className="text-lg font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white">EzyTemplate</p>
        {!compact && (
          <p className="text-xs leading-snug text-slate-500 dark:text-slate-400">Kelola template pesan WhatsApp dengan mudah</p>
        )}
      </div>
    </div>
  )
}

function Sidebar({
  page,
  counts,
  onGo,
}: {
  page: PageId
  counts: Partial<Record<PageId, number>>
  onGo: (id: PageId) => void
}) {
  return (
    <div className={`${card} flex h-full flex-col overflow-hidden`}>
      <div className="px-5 pb-4 pt-6">
        <Brand />
      </div>

      <nav aria-label="Navigasi utama" className="flex-1 space-y-5 overflow-y-auto px-3 py-2">
        {NAV.map((g) => (
          <div key={g.group}>
            <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {g.group}
            </p>
            <ul className="space-y-1">
              {g.items.map((it) => {
                const active = it.id === page
                const count = counts[it.id]
                return (
                  <li key={it.id}>
                    <button
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => onGo(it.id)}
                      className={`relative flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-[15px] font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white'
                      }`}
                    >
                      {active && <span className="absolute -left-3 top-2 bottom-2 w-1 rounded-r-full bg-emerald-600" />}
                      <Icon
                        name={it.icon}
                        className={`h-5 w-5 ${active ? 'text-emerald-600 dark:text-emerald-400' : it.soon ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400'}`}
                      />
                      <span className={`flex-1 text-left ${it.soon && !active ? 'text-slate-400 dark:text-slate-500' : ''}`}>{it.label}</span>
                      {it.soon ? (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
                          Segera
                        </span>
                      ) : count !== undefined ? (
                        <span
                          className={`min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-bold tabular-nums ${
                            active ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {count}
                        </span>
                      ) : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="m-3 flex items-center justify-between gap-2 rounded-2xl bg-emerald-50/70 px-4 py-3 dark:bg-emerald-500/5">
        <span className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          WhatsApp terhubung
        </span>
        <ThemeToggle />
      </div>
    </div>
  )
}

function PageHeader({ title, subtitle, actions }: { title: string; subtitle: string; actions?: ReactNode }) {
  return (
    <header className="mb-7 flex flex-col-reverse gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">{title}</h1>
        <p className="mt-2 text-base text-slate-500 dark:text-slate-400">{subtitle}</p>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-3">{actions}</div>
    </header>
  )
}

function Notifications({ items }: { items: { id: string; text: string; detail: string }[] }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Notifikasi (${items.length})`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200/70 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
      >
        <Icon name="bell" className="h-5.5 w-5.5" />
        {items.length > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white ring-2 ring-white dark:ring-slate-950">
            {items.length}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-30 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <p className="px-3 py-2 text-sm font-bold text-slate-900 dark:text-white">Notifikasi</p>
            {items.length === 0 ? (
              <p className="px-3 pb-3 text-sm text-slate-500">Semua berjalan lancar. Tidak ada kegagalan.</p>
            ) : (
              <ul className="max-h-80 overflow-y-auto">
                {items.map((n) => (
                  <li key={n.id} className="rounded-xl px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800">
                    <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">{n.text}</p>
                    <p className="line-clamp-2 text-xs text-slate-500">{n.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function HelpButton() {
  const [open, setOpen] = useState(false)
  const steps = [
    ['users', 'Impor kontak', 'Tempel daftar Nama,Nomor di menu Kontak dan tandai yang sudah setuju (opt-in).'],
    ['file', 'Buat template', 'Tulis isi pesan, gunakan {{1}} untuk data yang berubah. Simpan sebagai Aktif atau Draft.'],
    ['send', 'Kirim pesan', 'Pilih kontak & template aktif, isi variabel, lalu kirim lewat WhatsApp Web.'],
  ] as const
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${btnPrimary} h-12 rounded-2xl`}>
        <Icon name="help" className="h-5 w-5" />
        <span className="hidden sm:inline">Bantuan</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="help-title">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className={`${card} relative w-full max-w-md p-7`}>
            <h2 id="help-title" className="text-xl font-bold text-slate-900 dark:text-white">Mulai dalam 3 langkah</h2>
            <ol className="mt-5 space-y-4">
              {steps.map(([icon, t, d], i) => (
                <li key={t} className="flex gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                    <Icon name={icon} />
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{i + 1}. {t}</p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <button type="button" onClick={() => setOpen(false)} className={`${btnPrimary} mt-7 w-full`}>
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Dashboard stats                                                      */
/* ------------------------------------------------------------------ */

type Contacts = Awaited<ReturnType<typeof api.listContacts>>
type Templates = Awaited<ReturnType<typeof api.listTemplates>>
type Messages = Awaited<ReturnType<typeof api.listMessages>>

function Stats({ contacts, templates, history }: { contacts?: Contacts; templates?: Templates; history?: Messages }) {
  const weekAgo = Date.now() - 7 * 864e5
  const newContacts = contacts?.filter((c) => new Date(c.createdAt).getTime() > weekAgo).length ?? 0
  const optedIn = contacts?.filter((c) => c.optedInAt).length ?? 0
  const active = templates?.filter((t) => templateStatus(t.status).sendable).length ?? 0
  const drafts = templates?.filter((t) => t.status === 'DRAFT').length ?? 0

  const stats: { label: string; value: number; icon: IconName; tone: Tone; sub: ReactNode }[] = [
    {
      label: 'Total Kontak',
      value: contacts?.length ?? 0,
      icon: 'users',
      tone: 'emerald',
      sub: newContacts ? (
        <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
          <Icon name="arrowUp" className="h-4 w-4" />+{newContacts} baru minggu ini
        </span>
      ) : (
        'Tidak ada kontak baru'
      ),
    },
    { label: 'Siap Kirim', value: optedIn, icon: 'send', tone: 'sky', sub: 'Kontak sudah opt-in' },
    { label: 'Template Aktif', value: active, icon: 'file', tone: 'violet', sub: `Dari ${templates?.length ?? 0} template · Draft: ${drafts}` },
    {
      label: 'Riwayat Pesan',
      value: history?.length ?? 0,
      icon: 'clock',
      tone: 'amber',
      sub: history?.[0] ? `Terakhir: ${formatDate(history[0].createdAt)}` : 'Belum ada pesan',
    },
  ]

  return (
    <section aria-label="Ringkasan" className={statGrid}>
      {stats.map((s) => (
        <StatCard key={s.label} {...s} />
      ))}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Placeholder halaman yang belum dibangun — tetap memakai pola yang sama */
/* ------------------------------------------------------------------ */

const ROADMAP: Partial<Record<PageId, string[]>> = {
  inbox: ['Percakapan masuk dari semua kontak', 'Filter belum dibaca & ditugaskan', 'Balas cepat memakai template'],
  automation: ['Balasan otomatis berbasis kata kunci', 'Pesan sambutan untuk kontak baru', 'Pengingat terjadwal'],
}

function ComingSoon({ item }: { item: NavItem }) {
  return (
    <section className={`${card} flex flex-col items-center px-6 py-16 text-center`}>
      <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
        <Icon name={item.icon} className="h-8 w-8" />
      </span>
      <span className="mt-5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
        Segera hadir
      </span>
      <h2 className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">{item.title} sedang disiapkan</h2>
      <p className="mt-2 max-w-md text-slate-500 dark:text-slate-400">{item.subtitle}</p>
      <ul className="mt-6 space-y-2 text-left">
        {ROADMAP[item.id]?.map((r) => (
          <li key={r} className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
            <Icon name="check" className="h-4.5 w-4.5 text-emerald-500" />
            {r}
          </li>
        ))}
      </ul>
    </section>
  )
}
