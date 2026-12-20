import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import * as api from '../../server/crm.functions'
import {
  Empty,
  Err,
  Icon,
  Label,
  SearchInput,
  SidePanel,
  StatusBadge,
  btnPrimary,
  btnSecondary,
  card,
  field,
  formatDate,
  useAction,
} from './ui'

const PAGE_SIZE = 20

type ImportResult = Awaited<ReturnType<typeof api.importContacts>>

export function Contacts() {
  const list = useQuery({ queryKey: ['contacts'], queryFn: () => api.listContacts() })
  const [panel, setPanel] = useState(false)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'in' | 'out'>('all')
  const [page, setPage] = useState(0)

  const toggle = useAction((data: { id: number; optIn: boolean }) => api.setOptIn({ data }))
  const closePanel = useCallback(() => setPanel(false), [])

  const all = list.data ?? []
  const optedIn = all.filter((c) => c.optedInAt).length
  const q = search.toLowerCase()
  const filtered = all.filter(
    (c) =>
      (c.name.toLowerCase().includes(q) || c.phone.includes(search)) &&
      (filter === 'all' || (filter === 'in' ? !!c.optedInAt : !c.optedInAt)),
  )
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)
  const rows = filtered.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  return (
    <>
      <section className={`${card} overflow-hidden`}>
        {/* Header tabel */}
        <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <Icon name="users" className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Daftar Kontak
                <span className="ml-2 text-sm font-semibold text-slate-400">{all.length}</span>
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {optedIn} opt-in · {all.length - optedIn} non-aktif
              </p>
            </div>
          </div>
          <button type="button" onClick={() => setPanel(true)} className={btnPrimary}>
            <Icon name="plus" className="h-5 w-5" />
            Tambah Kontak
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-y border-slate-100 bg-slate-50/50 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/30 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v)
              setPage(0)
            }}
            placeholder="Cari nama atau nomor..."
            className="sm:w-80"
          />
          <div className="flex rounded-2xl bg-slate-100 p-1 text-sm font-semibold dark:bg-slate-800">
            {(
              [
                ['all', 'Semua', all.length],
                ['in', 'Opt-in', optedIn],
                ['out', 'Non-aktif', all.length - optedIn],
              ] as const
            ).map(([v, l, n]) => (
              <button
                key={v}
                type="button"
                aria-pressed={filter === v}
                onClick={() => {
                  setFilter(v)
                  setPage(0)
                }}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 transition cursor-pointer ${
                  filter === v
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                {l}
                <span className="text-xs tabular-nums text-slate-400">{n}</span>
              </button>
            ))}
          </div>
        </div>

        {(notice || toggle.error || list.error) && (
          <div className="space-y-3 px-6 pt-4 sm:px-7">
            {notice && (
              <div
                role="status"
                className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-semibold ${
                  notice.ok
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                    : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon name={notice.ok ? 'check' : 'info'} className="h-5 w-5 shrink-0" />
                  {notice.text}
                </span>
                <button type="button" aria-label="Tutup" onClick={() => setNotice(null)} className="cursor-pointer">
                  <Icon name="x" className="h-4 w-4" />
                </button>
              </div>
            )}
            <Err e={toggle.error ?? list.error} />
          </div>
        )}

        {/* Tabel */}
        {list.isLoading ? (
          <div className="space-y-2 p-6 sm:p-7">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : !rows.length ? (
          <div className="p-6 sm:p-7">
            <Empty icon="users" title={all.length ? 'Tidak ada kontak yang cocok' : 'Belum ada kontak'}>
              {all.length ? 'Ubah kata kunci atau filter pencarian.' : 'Klik “Tambah Kontak” untuk mengimpor kontak pertama Anda.'}
            </Empty>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  <th scope="col" className="px-6 py-3.5 sm:pl-7">Kontak</th>
                  <th scope="col" className="px-6 py-3.5">Nomor WhatsApp</th>
                  <th scope="col" className="px-6 py-3.5">Status</th>
                  <th scope="col" className="hidden px-6 py-3.5 md:table-cell">Ditambahkan</th>
                  <th scope="col" className="px-6 py-3.5 text-right sm:pr-7">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((c) => (
                  <tr key={c.id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-6 py-3.5 sm:pl-7">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                          {c.name.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">{c.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 tabular-nums text-slate-600 dark:text-slate-300">+{c.phone}</td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={c.optedInAt ? 'Opt-in' : 'Non-aktif'} />
                    </td>
                    <td className="hidden px-6 py-3.5 text-slate-500 dark:text-slate-400 md:table-cell">{formatDate(c.createdAt)}</td>
                    <td className="px-6 py-3.5 text-right sm:pr-7">
                      <button
                        type="button"
                        disabled={toggle.isPending}
                        onClick={() => toggle.mutate({ id: c.id, optIn: !c.optedInAt })}
                        className={`${btnSecondary} whitespace-nowrap px-3 py-1.5 text-xs ${
                          c.optedInAt
                            ? ''
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-300'
                        }`}
                      >
                        {c.optedInAt ? 'Hentikan kiriman' : 'Tandai setuju'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer / paginasi */}
        {filtered.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-6 py-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row sm:px-7">
            <span className="tabular-nums">
              Menampilkan {current * PAGE_SIZE + 1}–{current * PAGE_SIZE + rows.length} dari {filtered.length} kontak
            </span>
            {pages > 1 && (
              <div className="flex items-center gap-2">
                <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)} className={`${btnSecondary} px-3 py-1.5 text-xs`}>
                  Sebelumnya
                </button>
                <span className="tabular-nums">
                  {current + 1} / {pages}
                </span>
                <button type="button" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} className={`${btnSecondary} px-3 py-1.5 text-xs`}>
                  Berikutnya
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      <ImportPanel
        open={panel}
        onClose={closePanel}
        onDone={(r) => {
          const parts = [`${r.added} kontak baru ditambahkan`]
          if (r.duplicate) parts.push(`${r.duplicate} sudah terdaftar (dilewati)`)
          if (r.invalid.length) parts.push(`${r.invalid.length} baris tidak valid`)
          setNotice({ ok: r.added > 0, text: parts.join(' · ') + '.' })
          setPanel(false)
          setFilter('all')
          setSearch('')
          setPage(0)
        }}
      />
    </>
  )
}

function ImportPanel({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (r: ImportResult) => void }) {
  const qc = useQueryClient()
  const [csv, setCsv] = useState('')
  const [optIn, setOptIn] = useState(false)
  const lines = csv.split('\n').filter((l) => l.trim()).length

  const add = useAction(async () => {
    const r = await api.importContacts({ data: { csv, optIn } })
    // Tampilkan kontak baru seketika, sebelum refetch selesai.
    qc.setQueryData<Awaited<ReturnType<typeof api.listContacts>>>(['contacts'], (old) => [...r.rows, ...(old ?? [])])
    setCsv('')
    setOptIn(false)
    onDone(r)
  })

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      icon="upload"
      title="Tambah Kontak"
      subtitle="Impor satu atau banyak kontak sekaligus"
      footer={
        <div className="flex gap-3">
          <button type="button" onClick={onClose} className={`${btnSecondary} py-3`}>
            Batal
          </button>
          <button type="button" disabled={add.isPending || !csv.trim()} onClick={() => add.mutate(undefined)} className={`${btnPrimary} flex-1`}>
            <Icon name="plus" className="h-5 w-5" />
            {add.isPending ? 'Menambahkan...' : `Tambah${lines ? ` ${lines}` : ''} Kontak`}
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <Label icon="users" htmlFor="csv">
            Daftar Kontak
          </Label>
          <textarea
            id="csv"
            rows={10}
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            placeholder={'Budi,08123456789\nSiti,08987654321'}
            className={`${field} font-mono text-sm leading-relaxed`}
          />
          <p className="mt-1.5 flex justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              Satu kontak per baris: <code className="font-mono">Nama,Nomor</code>. Bisa tempel dari Excel.
            </span>
            <span className="tabular-nums">{lines} baris</span>
          </p>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-4 transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50">
          <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} className="mt-0.5 h-4.5 w-4.5 accent-emerald-600" />
          <span>
            <span className="block text-sm font-semibold text-slate-800 dark:text-slate-200">Kontak sudah setuju menerima pesan</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">Hanya kontak opt-in yang bisa dikirimi pesan.</span>
          </span>
        </label>

        <div className="flex items-start gap-3 rounded-2xl bg-sky-50 p-4 text-sm text-sky-800 dark:bg-sky-500/10 dark:text-sky-200">
          <Icon name="info" className="mt-0.5 h-4.5 w-4.5 shrink-0" />
          <p>Nomor berawalan 0 otomatis diubah ke format 62. Nomor yang sudah ada tidak akan ditimpa.</p>
        </div>

        <Err e={add.error} />
      </div>
    </SidePanel>
  )
}
