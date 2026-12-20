import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import * as api from '../../server/crm.functions'
import {
  Chip,
  Empty,
  Err,
  Icon,
  KebabMenu,
  Label,
  SearchInput,
  SectionHeader,
  TONE,
  btnPrimary,
  btnSecondary,
  card,
  field,
  templateStatus,
  useAction,
  type IconName,
  type Tone,
} from './ui'

type WaCategory = 'MARKETING' | 'UTILITY' | 'AUTHENTICATION'
type Template = Awaited<ReturnType<typeof api.listTemplates>>[number]

const BODY_MAX = 1024

export const KATEGORI: Record<string, { icon: IconName; tone: Tone }> = {
  Promosi: { icon: 'megaphone', tone: 'emerald' },
  Ucapan: { icon: 'gift', tone: 'violet' },
  Informasi: { icon: 'info', tone: 'sky' },
  Pengingat: { icon: 'bell', tone: 'amber' },
  Lainnya: { icon: 'message', tone: 'slate' },
}

const TIPE: Record<WaCategory, string> = {
  UTILITY: 'Utility',
  MARKETING: 'Marketing',
  AUTHENTICATION: 'Autentikasi',
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60)

const comp = (t: Template, type: string) => t.components.find((c) => c.type === type)?.text

/** Kategori tampilan: dari metadata LABEL, atau ditebak dari kategori WhatsApp. */
export function kategoriOf(t: Template) {
  const label = comp(t, 'LABEL')
  if (label && KATEGORI[label]) return label
  return t.category === 'MARKETING' ? 'Promosi' : t.category === 'UTILITY' ? 'Informasi' : 'Lainnya'
}

export function TemplateWorkspace({ onSend }: { onSend: (key: string) => void }) {
  const list = useQuery({ queryKey: ['templates'], queryFn: () => api.listTemplates() })
  const sync = useAction(() => api.syncTemplates())
  const remove = useAction((d: { name: string; language: string }) => api.deleteTemplate({ data: d }))

  const [title, setTitle] = useState('')
  const [editName, setEditName] = useState<string | null>(null)
  const [language, setLanguage] = useState('id')
  const [kategori, setKategori] = useState('Promosi')
  const [category, setCategory] = useState<WaCategory>('UTILITY')
  const [body, setBody] = useState('')
  const [search, setSearch] = useState('')
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const formRef = useRef<HTMLDivElement>(null)

  const name = editName ?? slugify(title)

  const resetForm = () => {
    setTitle('')
    setEditName(null)
    setLanguage('id')
    setKategori('Promosi')
    setCategory('UTILITY')
    setBody('')
  }

  const save = useAction(async (status: 'ACTIVE' | 'DRAFT') => {
    await api.createTemplate({
      data: {
        name,
        language,
        category,
        body: body.trim(),
        title: title.trim() || undefined,
        label: kategori,
        status,
      },
    })
    resetForm()
  })

  const startEdit = (t: Template) => {
    setEditName(t.name)
    setTitle(comp(t, 'TITLE') ?? '')
    setLanguage(t.language)
    setKategori(kategoriOf(t))
    setCategory((['MARKETING', 'UTILITY', 'AUTHENTICATION'].includes(t.category) ? t.category : 'UTILITY') as WaCategory)
    setBody(comp(t, 'BODY') ?? '')
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const insertVariable = () => {
    const n = new Set(body.match(/\{\{\d+\}\}/g)).size + 1
    const token = `{{${n}}}`
    const el = bodyRef.current
    const pos = el?.selectionStart ?? body.length
    const next = body.slice(0, pos) + token + body.slice(el?.selectionEnd ?? pos)
    if (next.length > BODY_MAX) return
    setBody(next)
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(pos + token.length, pos + token.length)
    })
  }

  const q = search.trim().toLowerCase()
  const filtered =
    list.data?.filter(
      (t) =>
        !q ||
        t.name.includes(q) ||
        (comp(t, 'TITLE') ?? '').toLowerCase().includes(q) ||
        (comp(t, 'BODY') ?? '').toLowerCase().includes(q),
    ) ?? []

  const canSave = name.length > 0 && body.trim().length > 0 && !save.isPending

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* ---------------- Form ---------------- */}
      <section ref={formRef} className={`${card} scroll-mt-6 p-6 sm:p-7`}>
        <SectionHeader
          icon={editName ? 'pencil' : 'plus'}
          solid
          title={editName ? 'Edit Template' : 'Buat Template Baru'}
          subtitle={editName ? `Mengubah ${editName}` : 'Buat template pesan WhatsApp dengan mudah'}
          action={
            editName && (
              <button type="button" onClick={resetForm} className={btnSecondary}>
                Batal
              </button>
            )
          }
        />

        <div className="mt-7 space-y-5">
          <div>
            <Label icon="pencil" htmlFor="tpl-title">
              Judul Template
            </Label>
            <input
              id="tpl-title"
              type="text"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="contoh: Promo Spesial Desember"
              className={field}
            />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              ID template:{' '}
              <code className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {name || 'otomatis_dari_judul'}
              </code>
              {editName && ' · tidak bisa diubah'}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label icon="grid" htmlFor="tpl-kategori">
                Kategori
              </Label>
              <div className="relative">
                <Icon
                  name={KATEGORI[kategori].icon}
                  className={`pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 ${TONE[KATEGORI[kategori].tone].text}`}
                />
                <select
                  id="tpl-kategori"
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value)}
                  className={`${field} cursor-pointer appearance-none pl-11 pr-10`}
                >
                  {Object.keys(KATEGORI).map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <Chevron />
              </div>
            </div>
            <div>
              <Label icon="message" htmlFor="tpl-tipe">
                Tipe Pesan
              </Label>
              <div className="relative">
                <select
                  id="tpl-tipe"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as WaCategory)}
                  className={`${field} cursor-pointer appearance-none pr-10`}
                >
                  {Object.entries(TIPE).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
                <Chevron />
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-start justify-between gap-3">
              <Label icon="message" htmlFor="tpl-body">
                Isi Pesan
              </Label>
              <div
                role="radiogroup"
                aria-label="Bahasa"
                className="flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold dark:bg-slate-800"
              >
                {[
                  ['id', 'ID'],
                  ['en_US', 'EN'],
                ].map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={language === v}
                    disabled={!!editName}
                    onClick={() => setLanguage(v)}
                    className={`rounded-lg px-2.5 py-1 transition disabled:cursor-not-allowed cursor-pointer ${
                      language === v
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div className="relative">
              <textarea
                id="tpl-body"
                ref={bodyRef}
                rows={5}
                value={body}
                maxLength={BODY_MAX}
                onChange={(e) => setBody(e.target.value)}
                placeholder={'Halo {{1}},\nKami punya promo spesial untuk Anda bulan ini. Jangan lewatkan!'}
                className={`${field} resize-y pb-8 pr-14 leading-relaxed`}
              />
              <button
                type="button"
                onClick={insertVariable}
                title="Sisipkan variabel {{n}}"
                aria-label="Sisipkan variabel"
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-500/10 cursor-pointer"
              >
                <Icon name="braces" className="h-4.5 w-4.5" />
              </button>
              <span className="pointer-events-none absolute bottom-3 right-4 text-xs tabular-nums text-slate-400">
                {body.length}/{BODY_MAX}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Gunakan <code className="font-mono">{'{{1}}'}</code>, <code className="font-mono">{'{{2}}'}</code>{' '}
              untuk data yang diisi saat mengirim (mis. nama pelanggan).
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              disabled={!canSave}
              onClick={() => save.mutate('DRAFT')}
              className={`${btnSecondary} py-3 sm:w-auto`}
            >
              Simpan Draft
            </button>
            <button
              type="button"
              disabled={!canSave}
              onClick={() => save.mutate('ACTIVE')}
              className={`${btnPrimary} flex-1`}
            >
              <Icon name="send" className="h-5 w-5" />
              {save.isPending ? 'Menyimpan...' : editName ? 'Perbarui Template' : 'Simpan Template'}
            </button>
          </div>

          <Err e={save.error} />
        </div>
      </section>

      {/* ---------------- List ---------------- */}
      <section className={`${card} flex min-h-0 flex-col p-6 sm:p-7`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <Icon name="layers" className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Daftar Template
                <span className="ml-2 text-sm font-semibold text-slate-400">{list.data?.length ?? 0}</span>
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">Kelola template yang sudah Anda buat</p>
            </div>
          </div>
          <div className="flex gap-2 sm:w-auto">
            <SearchInput value={search} onChange={setSearch} placeholder="Cari template..." className="flex-1 sm:w-56" />
            <button
              type="button"
              disabled={sync.isPending}
              onClick={() => sync.mutate(undefined)}
              title="Sinkronkan template dari akun WhatsApp"
              aria-label="Sinkronkan template"
              className={`${btnSecondary} px-3`}
            >
              <Icon name="refresh" className={`h-4.5 w-4.5 ${sync.isPending ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          <Err e={sync.error ?? remove.error ?? list.error} />
        </div>

        <div className="mt-1 flex-1 space-y-3 xl:max-h-[640px] xl:overflow-y-auto xl:pr-1">
          {list.isLoading ? (
            [0, 1].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />)
          ) : !filtered.length ? (
            <Empty icon={q ? 'search' : 'layers'} title={q ? 'Template tidak ditemukan' : 'Belum ada template'}>
              {q
                ? `Tidak ada template yang cocok dengan “${search}”.`
                : 'Buat template baru di form, atau klik tombol sinkron untuk mengambil dari WhatsApp.'}
            </Empty>
          ) : (
            filtered.map((t) => (
              <TemplateCard
                key={t.name + t.language}
                t={t}
                onEdit={() => startEdit(t)}
                onSend={() => onSend(`${t.name}|${t.language}`)}
                onDelete={() => {
                  if (confirm(`Hapus template "${t.name}"?`)) remove.mutate({ name: t.name, language: t.language })
                }}
              />
            ))
          )}
        </div>
      </section>
    </div>
  )
}

function TemplateCard({
  t,
  onEdit,
  onSend,
  onDelete,
}: {
  t: Template
  onEdit: () => void
  onSend: () => void
  onDelete: () => void
}) {
  const kat = kategoriOf(t)
  const meta = KATEGORI[kat]
  const status = templateStatus(t.status)
  const subtitle = comp(t, 'TITLE') ?? (comp(t, 'BODY') ?? '').split('\n')[0]

  return (
    <article className="group flex gap-4 rounded-2xl border border-slate-200/70 bg-white p-4 transition hover:border-emerald-200 hover:shadow-[0_8px_24px_-12px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900/40 dark:hover:border-emerald-900 sm:p-5">
      <span className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl sm:h-20 sm:w-20 ${TONE[meta.tone].tile}`}>
        <Icon name={meta.icon} className="h-8 w-8 sm:h-9 sm:w-9" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-slate-900 dark:text-white sm:text-lg">{t.name}</h3>
            <p className="mt-0.5 line-clamp-1 text-sm text-slate-600 dark:text-slate-300">
              {subtitle || 'Tidak ada isi pesan.'}
            </p>
          </div>
          <KebabMenu
            label={`Aksi untuk ${t.name}`}
            items={[
              { label: 'Edit', icon: 'pencil', onClick: onEdit },
              { label: 'Kirim pesan', icon: 'send', onClick: onSend, disabled: !status.sendable },
              { label: 'Hapus', icon: 'trash', onClick: onDelete, danger: true },
            ]}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Chip tone={meta.tone} icon={meta.icon}>
            {kat}
          </Chip>
          <Chip tone="sky" icon="message">
            {TIPE[t.category as WaCategory] ?? t.category}
          </Chip>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-semibold uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            {t.language}
          </span>
          <span className={`ml-1 inline-flex items-center gap-1.5 text-sm font-semibold ${TONE[status.tone].text}`}>
            <Icon name={status.tone === 'slate' ? 'pencil' : status.tone === 'amber' ? 'clock' : 'check'} className="h-4.5 w-4.5" />
            {status.label}
          </span>
        </div>
      </div>
    </article>
  )
}

export function Chevron() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}
