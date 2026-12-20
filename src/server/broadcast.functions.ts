import { createServerFn } from '@tanstack/react-start'
import { and, asc, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from './db.server'
import { broadcasts, contacts, messages, templates } from './schema'

const SENDABLE = ['ACTIVE', 'APPROVED']

const render = (body: string, params: string[]) =>
  body.replace(/\{\{(\d+)\}\}/g, (m, n) => params[Number(n) - 1] || m)

export const listBroadcasts = createServerFn().handler(() =>
  db.select({
    id: broadcasts.id,
    name: broadcasts.name,
    template: broadcasts.template,
    language: broadcasts.language,
    createdAt: broadcasts.createdAt,
    total: sql<number>`count(${messages.id})::int`,
    queued: sql<number>`count(*) filter (where ${messages.status} = 'queued')::int`,
    skipped: sql<number>`count(*) filter (where ${messages.status} = 'skipped')::int`,
    lastSentAt: sql<string | null>`max(${messages.createdAt}) filter (where ${messages.status} not in ('queued','skipped'))`,
  }).from(broadcasts)
    .leftJoin(messages, eq(messages.broadcastId, broadcasts.id))
    .groupBy(broadcasts.id)
    .orderBy(desc(broadcasts.id)))

export const createBroadcast = createServerFn({ method: 'POST' })
  .validator(z.object({
    name: z.string().trim().min(1).max(80),
    template: z.string(),
    language: z.string(),
    contactIds: z.array(z.number()).min(1, 'Pilih minimal satu penerima.').max(1000),
    // per variabel {{n}}: isi dari nama kontak, atau teks yang sama untuk semua
    vars: z.array(z.object({ source: z.enum(['name', 'text']), value: z.string() })),
  }))
  .handler(async ({ data }) => {
    const [tpl] = await db.select().from(templates)
      .where(and(eq(templates.name, data.template), eq(templates.language, data.language)))
    if (!tpl || !SENDABLE.includes(tpl.status)) throw new Error('Template tidak ditemukan atau belum aktif.')
    if (data.vars.some((v) => v.source === 'text' && !v.value.trim())) throw new Error('Lengkapi semua variabel.')

    const targets = await db.select().from(contacts)
      .where(and(inArray(contacts.id, data.contactIds), isNotNull(contacts.optedInAt)))
    if (!targets.length) throw new Error('Tidak ada penerima yang sudah opt-in.')

    return db.transaction(async (tx) => {
      const [b] = await tx.insert(broadcasts)
        .values({ name: data.name, template: tpl.name, language: tpl.language }).returning()
      await tx.insert(messages).values(targets.map((c) => ({
        contactId: c.id,
        broadcastId: b.id,
        idemKey: crypto.randomUUID(),
        template: tpl.name,
        params: data.vars.map((v) => (v.source === 'name' ? c.name : v.value.trim())),
        status: 'queued',
      })))
      return { id: b.id, recipients: targets.length }
    })
  })

export const listBroadcastQueue = createServerFn()
  .validator(z.object({ id: z.number() }))
  .handler(({ data }) =>
    db.select({
      id: messages.id, status: messages.status, params: messages.params,
      name: contacts.name, phone: contacts.phone,
    }).from(messages).innerJoin(contacts, eq(contacts.id, messages.contactId))
      .where(eq(messages.broadcastId, data.id))
      .orderBy(asc(messages.id)))

/** Kirim (buka WA Web) atau lewati satu penerima dalam antrean broadcast. */
export const broadcastStep = createServerFn({ method: 'POST' })
  .validator(z.object({ messageId: z.number(), action: z.enum(['send', 'skip']) }))
  .handler(async ({ data }) => {
    const [row] = await db.select({ m: messages, c: contacts, b: broadcasts })
      .from(messages)
      .innerJoin(contacts, eq(contacts.id, messages.contactId))
      .innerJoin(broadcasts, eq(broadcasts.id, messages.broadcastId))
      .where(eq(messages.id, data.messageId))
    if (!row) throw new Error('Penerima tidak ditemukan.')
    if (row.m.status !== 'queued') throw new Error('Penerima ini sudah diproses.')

    if (data.action === 'skip') {
      await db.update(messages).set({ status: 'skipped' }).where(eq(messages.id, row.m.id))
      return { waUrl: null }
    }
    if (!row.c.optedInAt) throw new Error(`${row.c.name} sudah berhenti berlangganan. Lewati penerima ini.`)

    const [tpl] = await db.select().from(templates)
      .where(and(eq(templates.name, row.b.template), eq(templates.language, row.b.language)))
    const body = tpl?.components.find((c) => c.type === 'BODY')?.text
    if (!body) throw new Error('Template broadcast sudah dihapus.')

    await db.update(messages).set({ status: 'wa_web', createdAt: new Date() }).where(eq(messages.id, row.m.id))
    return { waUrl: `https://wa.me/${row.c.phone}?text=${encodeURIComponent(render(body, row.m.params))}` }
  })

/** Hapus broadcast. Pesan yang sudah terkirim tetap ada di riwayat. */
export const deleteBroadcast = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.number() }))
  .handler(({ data }) =>
    db.transaction(async (tx) => {
      await tx.delete(messages).where(and(
        eq(messages.broadcastId, data.id), inArray(messages.status, ['queued', 'skipped']),
      ))
      await tx.update(messages).set({ broadcastId: null }).where(eq(messages.broadcastId, data.id))
      await tx.delete(broadcasts).where(eq(broadcasts.id, data.id))
    }))
