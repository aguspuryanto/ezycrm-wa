import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import * as api from '../../server/crm.functions'
import * as bApi from '../../server/broadcast.functions'
import { Chevron } from './Templates'
import {
  Empty,
  Err,
  Icon,
  KebabMenu,
  Label,
  SearchInput,
  SectionHeader,
  StatCard,
  StatusBadge,
  TONE,
  btnPrimary,
  btnSecondary,
  card,
  field,
  formatDate,
  statGrid,
  templateStatus,
  useAction,
  type Tone,
} from './ui'

type Var = { source: 'name' | 'text'; value: string }
type BroadcastRow = Awaited<ReturnType<typeof bApi.listBroadcasts>>[number]

const bodyOf = (t?: { components: { type: string; text?: string }[] }) =>
  t?.components.find((c) => c.type === 'BODY')?.text ?? ''
const render = (body: string, params: string[]) =>
  body.replace(/\{\{(\d+)\}\}/g, (m, n) => params[Number(n) - 1] || m)

function progressOf(b: BroadcastRow) {
  const done = b.total - b.queued
  const sent = done - b.skipped
  const pct = b.total ? Math.round((done / b.total) * 100) : 0
  const state: { label: string; tone: Tone } =
    b.queued === 0 ? { label: 'Selesai', tone: 'emerald' } : done === 0 ? { label: 'Siap dikirim', tone: 'sky' } : { label: 'Berjalan', tone: 'amber' }
  return { done, sent, pct, state }
}

export function Broadcast() {
  const broadcasts = useQuery({ queryKey: ['broadcasts'], queryFn: () => bApi.listBroadcasts() })
  const list = broadcasts.data ?? []
  const [openId, setOpenId] = useState<number | null>(null)
  const [search, setSearch] = useState('')

  const totals = list.reduce(
    (a, b) => {
      const p = progressOf(b)
      return { recipients: a.recipients + b.total, sent: a.sent + p.sent, queued: a.queued + b.queued }
    },
    { recipients: 0, sent: 0, queued: 0 },
  )
  const running = list.filter((b) => b.queued > 0).length

  const remove = useAction((id: number) => bApi.deleteBroadcast({ data: { id } }))
  const q = search.trim().toLowerCase()
  const filtered = list.filter((b) => !q || b.name.toLowerCase().includes(q) || b.template.includes(q))

  return (
    <div className="space-y-6">
      <section aria-label="Ringkasan broadcast" className={statGrid}>
        <StatCard label="Total Broadcast" value={list.length} icon="megaphone" tone="emerald" sub={`${running} masih berjalan`} />
        <StatCard label="Total Penerima" value={totals.recipients} icon="users" tone="sky" sub="Dari semua broadcast" />
        <StatCard
          label="Terkirim"
          value={totals.sent}
          icon="send"
          tone="violet"
          sub={totals.recipients ? `${Math.round((totals.sent / totals.recipients) * 100)}% dari penerima` : 'Belum ada pengiriman'}
        />
        <StatCard label="Dalam Antrean" value={totals.queued} icon="clock" tone="amber" sub="Menunggu dikirim" />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <BroadcastForm onCreated={(id) => setOpenId(id)} />

        <section className={`${card} p-6 sm:p-7`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                <Icon name="layers" className="h-6 w-6" />
              </span>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  Daftar Broadcast
                  <span className="ml-2 text-sm font-semibold text-slate-400">{list.length}</span>
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">Pantau dan lanjutkan pengiriman</p>
              </div>
            </div>
            <SearchInput value={search} onChange={setSearch} placeholder="Cari broadcast..." className="sm:w-56" />
          </div>

          <div className="mt-5 space-y-3">
            <Err e={remove.error ?? broadcasts.error} />
            {broadcasts.isLoading ? (
              [0, 1].map((i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />)
            ) : !filtered.length ? (
              <Empty icon={q ? 'search' : 'megaphone'} title={q ? 'Broadcast tidak ditemukan' : 'Belum ada broadcast'}>
                {q ? `Tidak ada broadcast yang cocok dengan “${search}”.` : 'Buat broadcast pertama Anda lewat form di samping.'}
              </Empty>
            ) : (
              filtered.map((b) => (
                <BroadcastCard
                  key={b.id}
                  b={b}
                  open={openId === b.id}
                  onToggle={() => setOpenId(openId === b.id ? null : b.id)}
                  onDelete={() => {
                    if (confirm(`Hapus broadcast "${b.name}"? Penerima yang belum dikirim akan dibatalkan.`)) {
                      if (openId === b.id) setOpenId(null)
                      remove.mutate(b.id)
                    }
                  }}
                />
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Form                                                                 */
/* ------------------------------------------------------------------ */

function BroadcastForm({ onCreated }: { onCreated: (id: number) => void }) {
  const contacts = useQuery({ queryKey: ['contacts'], queryFn: () => api.listContacts() })
  const templates = useQuery({ queryKey: ['templates'], queryFn: () => api.listTemplates() })

  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [mode, setMode] = useState<'all' | 'pick'>('all')
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const [pickSearch, setPickSearch] = useState('')
  const [vars, setVars] = useState<Var[]>([])

  const optedIn = contacts.data?.filter((c) => c.optedInAt) ?? []
  const sendable = templates.data?.filter((t) => templateStatus(t.status).sendable) ?? []
  const tpl = sendable.find((t) => `${t.name}|${t.language}` === key)
  const body = bodyOf(tpl)
  const count = new Set(body.match(/\{\{\d+\}\}/g)).size
  const values: Var[] = Array.from({ length: count }, (_, i) => vars[i] ?? { source: i === 0 ? 'name' : 'text', value: '' })

  const recipients = mode === 'all' ? optedIn : optedIn.filter((c) => picked.has(c.id))
  const sample = recipients[0]?.name ?? 'Budi'
  const preview = render(body, values.map((v) => (v.source === 'name' ? sample : v.value)))

  const pq = pickSearch.toLowerCase()
  const pickList = optedIn.filter((c) => c.name.toLowerCase().includes(pq) || c.phone.includes(pickSearch))
  const allPicked = pickList.length > 0 && pickList.every((c) => picked.has(c.id))

  const setVar = (i: number, v: Partial<Var>) => {
    const next = [...values]
    next[i] = { ...next[i], ...v }
    setVars(next)
  }

  const create = useAction(async () => {
    const res = await bApi.createBroadcast({
      data: {
        name: name.trim(),
        template: tpl!.name,
        language: tpl!.language,
        contactIds: recipients.map((c) => c.id),
        vars: values,
      },
    })
    setName('')
    setKey('')
    setVars([])
    setPicked(new Set())
    setMode('all')
    onCreated(res.id)
  })

  const ready =
    name.trim() && tpl && recipients.length > 0 && values.every((v) => v.source === 'name' || v.value.trim()) && !create.isPending

  return (
    <section className={`${card} h-fit p-6 sm:p-7`}>
      <SectionHeader icon="megaphone" solid title="Buat Broadcast" subtitle="Kirim satu template ke banyak kontak" />

      <div className="mt-7 space-y-5">
        <div>
          <Label icon="pencil" htmlFor="bc-name">
            Nama Broadcast
          </Label>
          <input
            id="bc-name"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            placeholder="contoh: Promo Akhir Tahun"
            className={field}
          />
        </div>

        <div>
          <Label icon="file" htmlFor="bc-tpl">
            Template
          </Label>
          <div className="relative">
            <select
              id="bc-tpl"
              value={key}
              onChange={(e) => {
                setKey(e.target.value)
                setVars([])
              }}
              className={`${field} cursor-pointer appearance-none pr-10`}
            >
              <option value="">{sendable.length ? 'Pilih template' : 'Belum ada template aktif'}</option>
              {sendable.map((t) => (
                <option key={t.name + t.language} value={`${t.name}|${t.language}`}>
                  {t.name} ({t.language})
                </option>
              ))}
            </select>
            <Chevron />
          </div>
        </div>

        {/* Penerima */}
        <div>
          <Label icon="users">Penerima</Label>
          <div role="radiogroup" aria-label="Penerima" className="grid grid-cols-2 gap-3">
            {(
              [
                ['all', 'Semua opt-in', `${optedIn.length} kontak`],
                ['pick', 'Pilih manual', `${picked.size} dipilih`],
              ] as const
            ).map(([v, l, d]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={mode === v}
                onClick={() => setMode(v)}
                className={`rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                  mode === v
                    ? 'border-emerald-500 bg-emerald-50/60 ring-4 ring-emerald-500/10 dark:bg-emerald-500/10'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                }`}
              >
                <span className="block text-sm font-semibold text-slate-900 dark:text-white">{l}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">{d}</span>
              </button>
            ))}
          </div>

          {mode === 'pick' && (
            <div className="mt-3 rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
              <div className="flex gap-2">
                <SearchInput value={pickSearch} onChange={setPickSearch} placeholder="Cari kontak..." className="flex-1" />
                <button
                  type="button"
                  disabled={!pickList.length}
                  onClick={() => {
                    const next = new Set(picked)
                    pickList.forEach((c) => (allPicked ? next.delete(c.id) : next.add(c.id)))
                    setPicked(next)
                  }}
                  className={`${btnSecondary} shrink-0 px-3 text-xs`}
                >
                  {allPicked ? 'Kosongkan' : 'Pilih semua'}
                </button>
              </div>
              <ul className="mt-2 max-h-56 overflow-y-auto">
                {!pickList.length ? (
                  <li className="px-2 py-6 text-center text-sm text-slate-500">Tidak ada kontak opt-in yang cocok.</li>
                ) : (
                  pickList.map((c) => (
                    <li key={c.id}>
                      <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                        <input
                          type="checkbox"
                          checked={picked.has(c.id)}
                          onChange={(e) => {
                            const next = new Set(picked)
                            if (e.target.checked) next.add(c.id)
                            else next.delete(c.id)
                            setPicked(next)
                          }}
                          className="h-4.5 w-4.5 accent-emerald-600"
                        />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800 dark:text-slate-200">{c.name}</span>
                        <span className="text-xs tabular-nums text-slate-400">+{c.phone}</span>
                      </label>
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}
        </div>

        {/* Variabel */}
        {values.map((v, i) => (
          <div key={i}>
            <Label icon="braces" htmlFor={`bc-var-${i}`}>
              Variabel {`{{${i + 1}}}`}
            </Label>
            <div className="flex gap-2">
              <div className="relative w-40 shrink-0">
                <select
                  aria-label={`Sumber variabel ${i + 1}`}
                  value={v.source}
                  onChange={(e) => setVar(i, { source: e.target.value as Var['source'] })}
                  className={`${field} cursor-pointer appearance-none pr-9 text-sm`}
                >
                  <option value="name">Nama kontak</option>
                  <option value="text">Teks tetap</option>
                </select>
                <Chevron />
              </div>
              <input
                id={`bc-var-${i}`}
                disabled={v.source === 'name'}
                value={v.source === 'name' ? 'Diisi otomatis per kontak' : v.value}
                onChange={(e) => setVar(i, { value: e.target.value })}
                placeholder={`Isi untuk {{${i + 1}}}`}
                className={`${field} flex-1`}
              />
            </div>
          </div>
        ))}

        {tpl && (
          <div className="rounded-2xl bg-[#efeae2] p-4 dark:bg-slate-950">
            <span className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Pratinjau untuk {sample}
            </span>
            <blockquote className="ml-auto max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-[#d9fdd3] px-4 py-3 text-sm leading-relaxed text-slate-800 shadow-sm dark:bg-emerald-900/60 dark:text-emerald-50">
              {preview}
            </blockquote>
          </div>
        )}

        <div className="flex items-start gap-3 rounded-2xl bg-sky-50 p-4 text-sm text-sky-800 dark:bg-sky-500/10 dark:text-sky-200">
          <Icon name="info" className="mt-0.5 h-4.5 w-4.5 shrink-0" />
          <p>
            Pesan dikirim lewat WhatsApp Web, satu penerima per klik. Broadcast menyusun antrean dan mencatat progresnya.
          </p>
        </div>

        <button type="button" disabled={!ready} onClick={() => create.mutate(undefined)} className={`${btnPrimary} w-full`}>
          <Icon name="megaphone" className="h-5 w-5" />
          {create.isPending ? 'Menyiapkan...' : `Buat Broadcast${recipients.length ? ` · ${recipients.length} penerima` : ''}`}
        </button>
        <Err e={create.error} />
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Kartu broadcast + runner pengiriman                                   */
/* ------------------------------------------------------------------ */

function BroadcastCard({ b, open, onToggle, onDelete }: { b: BroadcastRow; open: boolean; onToggle: () => void; onDelete: () => void }) {
  const p = progressOf(b)
  return (
    <article
      className={`rounded-2xl border bg-white transition dark:bg-slate-900/40 ${
        open ? 'border-emerald-300 shadow-[0_8px_24px_-12px_rgba(5,150,105,0.35)] dark:border-emerald-800' : 'border-slate-200/70 hover:border-emerald-200 dark:border-slate-800'
      }`}
    >
      <div className="flex gap-4 p-4 sm:p-5">
        <span className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl ${TONE.emerald.tile}`}>
          <Icon name="megaphone" className="h-8 w-8" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-slate-900 dark:text-white sm:text-lg">{b.name}</h3>
              <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                {b.template} · {formatDate(b.createdAt)}
              </p>
            </div>
            <KebabMenu
              label={`Aksi untuk ${b.name}`}
              items={[
                { label: open ? 'Tutup detail' : 'Lihat penerima', icon: 'users', onClick: onToggle },
                { label: 'Hapus', icon: 'trash', onClick: onDelete, danger: true },
              ]}
            />
          </div>

          <div className="mt-3">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className={`inline-flex items-center gap-1.5 ${TONE[p.state.tone].text}`}>
                <Icon name={p.state.tone === 'emerald' ? 'check' : p.state.tone === 'amber' ? 'clock' : 'send'} className="h-4 w-4" />
                {p.state.label}
              </span>
              <span className="tabular-nums text-slate-500 dark:text-slate-400">
                {p.done}/{b.total} diproses{b.skipped ? ` · ${b.skipped} dilewati` : ''}
              </span>
            </div>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
              role="progressbar"
              aria-valuenow={p.pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Progres ${b.name}`}
            >
              <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${p.pct}%` }} />
            </div>
          </div>

          {b.queued > 0 && !open && (
            <button type="button" onClick={onToggle} className={`${btnPrimary} mt-4 px-4 py-2 text-sm`}>
              <Icon name="send" className="h-4 w-4" />
              {p.done ? 'Lanjutkan kirim' : 'Mulai kirim'}
            </button>
          )}
        </div>
      </div>

      {open && <Runner b={b} />}
    </article>
  )
}

function Runner({ b }: { b: BroadcastRow }) {
  const queue = useQuery({ queryKey: ['broadcast-queue', b.id], queryFn: () => bApi.listBroadcastQueue({ data: { id: b.id } }) })
  const templates = useQuery({ queryKey: ['templates'], queryFn: () => api.listTemplates() })
  const body = bodyOf(templates.data?.find((t) => t.name === b.template && t.language === b.language))

  const step = useAction(async ({ messageId, action }: { messageId: number; action: 'send' | 'skip' }) => {
    // Buka tab sinkron dengan klik agar tidak diblokir popup blocker.
    const win = action === 'send' ? window.open('', '_blank') : null
    try {
      const res = await bApi.broadcastStep({ data: { messageId, action } })
      if (win && res.waUrl) {
        win.opener = null
        win.location.href = res.waUrl
      }
    } catch (e) {
      win?.close()
      throw e
    }
  })

  const rows = queue.data ?? []
  const next = rows.find((r) => r.status === 'queued')
  const position = next ? rows.indexOf(next) + 1 : rows.length

  return (
    <div className="border-t border-slate-100 p-4 dark:border-slate-800 sm:p-5">
      {next ? (
        <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Berikutnya · {position} dari {rows.length}
          </p>
          <div className="mt-3 flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              {next.name.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-900 dark:text-white">{next.name}</p>
              <p className="text-sm tabular-nums text-slate-500">+{next.phone}</p>
            </div>
          </div>
          {body && (
            <p className="mt-3 line-clamp-3 whitespace-pre-wrap rounded-xl bg-[#d9fdd3] px-3.5 py-2.5 text-sm text-slate-800 dark:bg-emerald-900/50 dark:text-emerald-50">
              {render(body, next.params)}
            </p>
          )}
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              disabled={step.isPending}
              onClick={() => step.mutate({ messageId: next.id, action: 'skip' })}
              className={btnSecondary}
            >
              Lewati
            </button>
            <button
              type="button"
              disabled={step.isPending}
              onClick={() => step.mutate({ messageId: next.id, action: 'send' })}
              className={`${btnPrimary} flex-1 py-2.5`}
            >
              <Icon name="send" className="h-4.5 w-4.5" />
              {step.isPending ? 'Membuka...' : 'Buka di WhatsApp'}
            </button>
          </div>
          <div className="mt-3">
            <Err e={step.error} />
          </div>
        </div>
      ) : (
        !queue.isLoading && (
          <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
            <Icon name="check" className="h-5 w-5" />
            Semua penerima sudah diproses.
          </div>
        )
      )}

      <Err e={queue.error} />
      {rows.length > 0 && (
        <ul className="mt-4 max-h-60 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
          {rows.map((r) => (
            <li key={r.id} className={`flex items-center justify-between gap-3 py-2.5 ${r.id === next?.id ? 'font-semibold' : ''}`}>
              <span className="min-w-0 truncate text-sm text-slate-700 dark:text-slate-300">
                {r.name} <span className="font-normal tabular-nums text-slate-400">+{r.phone}</span>
              </span>
              <StatusBadge status={r.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
