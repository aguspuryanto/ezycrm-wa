import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import * as api from '../../server/crm.functions'
import * as fbApi from '../../server/fb.functions'
import { Chevron } from './Templates'
import {
  Empty,
  Err,
  Label,
  SectionHeader,
  StatusBadge,
  btnPrimary,
  btnSecondary,
  card,
  field,
  formatDate,
  Icon,
  templateStatus,
  useAction,
} from './ui'

const twoCol = 'grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]'

/* ================================================================== */
/* Kirim Pesan                                                          */
/* ================================================================== */

export function Send({ initialKey = '' }: { initialKey?: string }) {
  const contacts = useQuery({ queryKey: ['contacts'], queryFn: () => api.listContacts() })
  const templates = useQuery({ queryKey: ['templates'], queryFn: () => api.listTemplates() })
  const history = useQuery({ queryKey: ['messages'], queryFn: () => api.listMessages() })

  const [contactId, setContact] = useState(0)
  const [key, setKey] = useState(initialKey)
  const [params, setParams] = useState<string[]>([])
  const [idemKey, setIdem] = useState(() => crypto.randomUUID())

  const tpl = templates.data?.find((t) => `${t.name}|${t.language}` === key)
  const body = tpl?.components.find((c) => c.type === 'BODY')?.text ?? ''
  const count = new Set(body.match(/\{\{\d+\}\}/g)).size
  const values = Array.from({ length: count }, (_, i) => params[i] ?? '')
  const reset = () => setIdem(crypto.randomUUID())

  const send = useAction(async () => {
    const res = await api.sendTemplate({
      data: { contactId, name: tpl!.name, language: tpl!.language, params: values, idemKey },
    })
    if (res?.waUrl) window.open(res.waUrl, '_blank', 'noopener,noreferrer')
    reset()
  })
  const refresh = useAction(() => api.refreshStatuses())

  const previewText = body.replace(/\{\{(\d+)\}\}/g, (m, n) => values[Number(n) - 1] || m)
  const optedIn = contacts.data?.filter((c) => c.optedInAt) ?? []
  const sendable = templates.data?.filter((t) => templateStatus(t.status).sendable) ?? []

  return (
    <div className={twoCol}>
      <section className={`${card} h-fit p-6 sm:p-7`}>
        <SectionHeader icon="send" solid title="Kirim Pesan" subtitle="Kirim template ke kontak yang sudah opt-in" />
        <div className="mt-7 space-y-5">
          <div>
            <Label icon="users" htmlFor="send-contact">
              Kontak Tujuan
            </Label>
            <div className="relative">
              <select
                id="send-contact"
                value={contactId}
                onChange={(e) => {
                  setContact(+e.target.value)
                  reset()
                }}
                className={`${field} cursor-pointer appearance-none pr-10`}
              >
                <option value={0}>{optedIn.length ? 'Pilih kontak' : 'Belum ada kontak opt-in'}</option>
                {optedIn.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (+{c.phone})
                  </option>
                ))}
              </select>
              <Chevron />
            </div>
          </div>

          <div>
            <Label icon="file" htmlFor="send-tpl">
              Template
            </Label>
            <div className="relative">
              <select
                id="send-tpl"
                value={key}
                onChange={(e) => {
                  setKey(e.target.value)
                  setParams([])
                  reset()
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

          {values.map((v, i) => (
            <div key={i}>
              <Label icon="braces" htmlFor={`var-${i}`}>
                Variabel {`{{${i + 1}}}`}
              </Label>
              <input
                id={`var-${i}`}
                placeholder={`Isi untuk {{${i + 1}}}`}
                value={v}
                onChange={(e) => {
                  const next = [...values]
                  next[i] = e.target.value
                  setParams(next)
                  reset()
                }}
                className={field}
              />
            </div>
          ))}

          {tpl && (
            <div className="rounded-2xl bg-[#efeae2] p-4 dark:bg-slate-950">
              <span className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Pratinjau
              </span>
              <blockquote className="ml-auto max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-[#d9fdd3] px-4 py-3 text-sm leading-relaxed text-slate-800 shadow-sm dark:bg-emerald-900/60 dark:text-emerald-50">
                {previewText}
              </blockquote>
            </div>
          )}

          <button
            type="button"
            disabled={!contactId || !tpl || values.some((v) => !v) || send.isPending}
            onClick={() => send.mutate(undefined)}
            className={`${btnPrimary} w-full`}
          >
            <Icon name="send" className="h-5 w-5" />
            {send.isPending ? 'Membuka WhatsApp...' : 'Kirim via WhatsApp Web'}
          </button>
          <Err e={send.error} />
        </div>
      </section>

      <section className={`${card} p-6 sm:p-7`}>
        <SectionHeader
          icon="clock"
          title="Riwayat Pengiriman"
          subtitle="20 pesan terakhir"
          action={
            <button
              type="button"
              disabled={refresh.isPending}
              onClick={() => refresh.mutate(undefined)}
              className={btnSecondary}
            >
              <Icon name="refresh" className={`h-4 w-4 ${refresh.isPending ? 'animate-spin' : ''}`} />
              Perbarui
            </button>
          }
        />
        <div className="mt-5 space-y-3">
          <Err e={refresh.error ?? history.error} />
          {!history.data?.length ? (
            <Empty icon="send" title="Belum ada riwayat">
              Pesan yang Anda kirim akan muncul di sini.
            </Empty>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {history.data.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300">
                      <Icon name="send" className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">{m.name}</p>
                      <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                        {m.template} · {formatDate(m.createdAt)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={m.error ?? m.status} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}

/* ================================================================== */
/* FB Auto Post                                                         */
/* ================================================================== */

export function FacebookAutoPost() {
  const posts = useQuery({ queryKey: ['fb-posts'], queryFn: () => fbApi.listFbPosts() })
  const [topic, setTopic] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [hashtags, setHashtags] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [scheduledAt, setScheduledAt] = useState('')

  const generate = useAction(async () => {
    const res = await fbApi.generateFbPost({ data: { topic: topic.trim() } })
    setTitle(res.title)
    setDescription(res.description)
    setHashtags(res.hashtags.join(', '))
    setImageUrl(res.imageUrl)
  })

  const save = useAction(async () => {
    await fbApi.saveFbPost({
      data: {
        topic: topic.trim() || title.trim(),
        title: title.trim(),
        description: description.trim(),
        hashtags: hashtags
          .split(',')
          .map((h) => h.trim().replace(/^#/, ''))
          .filter(Boolean),
        imageUrl: imageUrl.trim() || undefined,
        scheduledAt: scheduledAt || undefined,
      },
    })
    setTopic('')
    setTitle('')
    setDescription('')
    setHashtags('')
    setImageUrl('')
    setScheduledAt('')
  })

  const publish = useAction((id: number) => fbApi.publishFbPost({ data: { id } }))
  const autopilot = useAction(() => fbApi.runFbAutopilot())
  const remove = useAction((id: number) => fbApi.deleteFbPost({ data: { id } }))

  return (
    <div className={twoCol}>
      <section className={`${card} h-fit p-6 sm:p-7`}>
        <SectionHeader icon="sparkles" solid title="Buat Postingan AI" subtitle="Generate caption & gambar untuk Facebook Page" />
        <div className="mt-7 space-y-5">
          <div>
            <Label icon="zap" htmlFor="fb-topic">
              Topik
            </Label>
            <div className="flex gap-2">
              <input
                id="fb-topic"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="mis. Tips hemat listrik rumah"
                className={`${field} flex-1`}
              />
              <button
                type="button"
                disabled={generate.isPending || topic.trim().length < 2}
                onClick={() => generate.mutate(undefined)}
                className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-slate-900 cursor-pointer"
              >
                <Icon name="sparkles" className={`h-4 w-4 ${generate.isPending ? 'animate-pulse' : ''}`} />
                {generate.isPending ? 'Membuat...' : 'Generate'}
              </button>
            </div>
          </div>

          <div>
            <Label icon="pencil" htmlFor="fb-title">
              Judul / Hook
            </Label>
            <input id="fb-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Judul pembuka postingan" className={field} />
          </div>

          <div>
            <Label icon="message" htmlFor="fb-desc">
              Caption
            </Label>
            <textarea id="fb-desc" rows={5} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Isi postingan Facebook..." className={`${field} leading-relaxed`} />
          </div>

          <div>
            <Label icon="grid" htmlFor="fb-tags">
              Hashtag
            </Label>
            <input id="fb-tags" type="text" value={hashtags} onChange={(e) => setHashtags(e.target.value)} placeholder="tips, hemat, rumah" className={field} />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Pisahkan dengan koma.</p>
          </div>

          {imageUrl && (
            <img src={imageUrl} alt="Pratinjau gambar AI" className="h-52 w-full rounded-2xl border border-slate-200 object-cover dark:border-slate-700" />
          )}

          <div>
            <Label icon="clock" htmlFor="fb-when">
              Jadwal Tayang
            </Label>
            <input id="fb-when" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} className={field} />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Kosongkan untuk menyimpan sebagai Draft.</p>
          </div>

          <button
            type="button"
            disabled={save.isPending || !title.trim() || !description.trim()}
            onClick={() => save.mutate(undefined)}
            className={`${btnPrimary} w-full`}
          >
            <Icon name={scheduledAt ? 'clock' : 'file'} className="h-5 w-5" />
            {save.isPending ? 'Menyimpan...' : scheduledAt ? 'Jadwalkan Postingan' : 'Simpan sebagai Draft'}
          </button>
          <Err e={generate.error ?? save.error} />
        </div>
      </section>

      <section className={`${card} p-6 sm:p-7`}>
        <SectionHeader
          icon="facebook"
          title="Antrian & Riwayat"
          subtitle={`${posts.data?.length ?? 0} postingan`}
          action={
            <button
              type="button"
              disabled={autopilot.isPending}
              onClick={() => autopilot.mutate(undefined)}
              title="Publish semua postingan terjadwal yang sudah jatuh tempo"
              className={btnSecondary}
            >
              <Icon name="zap" className="h-4 w-4" />
              {autopilot.isPending ? 'Memproses...' : 'Jalankan Autopilot'}
            </button>
          }
        />
        <div className="mt-5 space-y-3">
          <Err e={publish.error ?? autopilot.error ?? remove.error ?? posts.error} />
          {!posts.data?.length ? (
            <Empty icon="facebook" title="Belum ada postingan">
              Masukkan topik dan klik Generate untuk membuat postingan pertama.
            </Empty>
          ) : (
            posts.data.map((p) => (
              <article key={p.id} className="flex gap-4 rounded-2xl border border-slate-200/70 p-4 dark:border-slate-800">
                {p.imageUrl ? (
                  <img src={p.imageUrl} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
                ) : (
                  <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/10">
                    <Icon name="facebook" className="h-8 w-8" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="min-w-0 truncate font-bold text-slate-900 dark:text-white">{p.title}</h3>
                    <StatusBadge status={p.error ? 'FAILED' : p.status.toUpperCase()} />
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{p.description}</p>
                  {p.error && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{p.error}</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="mr-auto text-xs text-slate-500 dark:text-slate-400">
                      {p.status === 'published'
                        ? `Terbit ${formatDate(p.publishedAt)}`
                        : p.scheduledAt
                          ? `Jadwal ${formatDate(p.scheduledAt)}`
                          : `Dibuat ${formatDate(p.createdAt)}`}
                    </span>
                    {p.status !== 'published' && (
                      <button
                        type="button"
                        disabled={publish.isPending}
                        onClick={() => publish.mutate(p.id)}
                        className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                      >
                        Publish
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => confirm(`Hapus postingan "${p.title}"?`) && remove.mutate(p.id)}
                      className="rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  )
}
