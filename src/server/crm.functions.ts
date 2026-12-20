import { createServerFn } from '@tanstack/react-start'
import { and, desc, eq, notInArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from './db.server'
import { contacts, messages, templates } from './schema'
import { tk } from './tokenkoding.server'

const normalize = (p: string) => p.replace(/\D/g, '').replace(/^0/, '62')

export const listContacts = createServerFn().handler(() =>
  db.select().from(contacts).orderBy(desc(contacts.id)))

export const importContacts = createServerFn({ method: 'POST' })
  .validator(z.object({ csv: z.string().max(200_000), optIn: z.boolean() }))
  .handler(async ({ data }) => {
    const invalid: string[] = []
    const seen = new Map<string, { name: string; phone: string; optedInAt: Date | null }>()
    for (const line of data.csv.split(/\r?\n/)) {
      if (!line.trim()) continue
      // Pemisah: koma, titik koma, atau tab (salinan Excel/Sheets).
      // Nomor = kolom terakhir, nama = sisanya, jadi nama boleh mengandung koma.
      const parts = line.split(/[,;\t]/).map((s) => s.trim()).filter(Boolean)
      const phone = normalize(parts.pop() ?? '')
      const name = parts.join(', ').replace(/^["']|["']$/g, '')
      if (name && /^[1-9]\d{7,14}$/.test(phone)) seen.set(phone, { name, phone, optedInAt: data.optIn ? new Date() : null })
      else invalid.push(line.trim())
    }
    const rows = [...seen.values()]
    if (!rows.length) {
      throw new Error(`Tidak ada baris valid. Format per baris: Nama,08123456789${invalid.length ? ` (contoh baris salah: "${invalid[0].slice(0, 60)}")` : ''}`)
    }
    // kontak lama tidak ditimpa, supaya opt-out tidak batal
    const added = await db.insert(contacts).values(rows).onConflictDoNothing().returning()
    return { added: added.length, duplicate: rows.length - added.length, invalid, rows: added }
  })

export const setOptIn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.number(), optIn: z.boolean() }))
  .handler(async ({ data }) => {
    await db.update(contacts).set({ optedInAt: data.optIn ? new Date() : null })
      .where(eq(contacts.id, data.id))
  })

export const listTemplates = createServerFn().handler(() => db.select().from(templates))

export const createTemplate = createServerFn({ method: 'POST' })
  .validator(z.object({
    name: z.string().min(1).regex(/^[a-z0-9_]+$/, 'Gunakan huruf kecil, angka, atau underscore'),
    language: z.string().min(1).default('id'),
    category: z.enum(['MARKETING', 'UTILITY', 'AUTHENTICATION']).default('UTILITY'),
    body: z.string().min(1).max(1024),
    // Metadata tampilan, disimpan sebagai komponen tambahan agar tidak perlu migrasi DB.
    title: z.string().max(120).optional(),
    label: z.string().max(40).optional(),
    status: z.enum(['ACTIVE', 'DRAFT']).default('ACTIVE'),
  }))
  .handler(async ({ data }) => {
    const components = [
      { type: 'BODY', text: data.body },
      ...(data.title ? [{ type: 'TITLE', text: data.title }] : []),
      ...(data.label ? [{ type: 'LABEL', text: data.label }] : []),
    ]
    await db.insert(templates).values({
      name: data.name,
      language: data.language,
      category: data.category,
      status: data.status,
      components,
    }).onConflictDoUpdate({
      target: [templates.name, templates.language],
      set: { category: data.category, status: data.status, components },
    })
  })

export const deleteTemplate = createServerFn({ method: 'POST' })
  .validator(z.object({ name: z.string(), language: z.string() }))
  .handler(async ({ data }) => {
    await db.delete(templates)
      .where(and(eq(templates.name, data.name), eq(templates.language, data.language)))
  })

export const syncTemplates = createServerFn({ method: 'POST' }).handler(async () => {
  const { data } = await tk<{ data: (typeof templates.$inferInsert)[] }>('/api/wa/templates')
  await db.transaction(async (tx) => {
    await tx.delete(templates)
    if (data.length) await tx.insert(templates).values(data.map((t) => ({
      name: t.name, language: t.language, category: t.category,
      status: t.status, components: t.components,
    })))
  })
  return data.length
})

export const sendTemplate = createServerFn({ method: 'POST' })
  .validator(z.object({
    contactId: z.number(), name: z.string(), language: z.string(),
    params: z.array(z.string().min(1)), idemKey: z.uuid(),
  }))
  .handler(async ({ data }) => {
    const [c] = await db.select().from(contacts).where(eq(contacts.id, data.contactId))
    if (!c?.optedInAt) throw new Error('Kontak belum opt-in.')

    const [tpl] = await db.select().from(templates)
      .where(and(eq(templates.name, data.name), eq(templates.language, data.language)))
    if (tpl?.status === 'DRAFT') throw new Error('Template masih Draft. Aktifkan dulu sebelum dikirim.')
    const bodyText = tpl?.components.find((comp) => comp.type === 'BODY')?.text ?? data.name
    const rendered = bodyText.replace(/\{\{(\d+)\}\}/g, (m, n) => data.params[Number(n) - 1] || m)
    const waUrl = `https://wa.me/${c.phone}?text=${encodeURIComponent(rendered)}`

    await db.insert(messages).values({
      contactId: c.id, idemKey: data.idemKey, template: data.name,
      params: data.params, status: 'wa_web',
    }).onConflictDoNothing()

    return { waUrl }
  })

export const listMessages = createServerFn().handler(() =>
  db.select({
    id: messages.id, name: contacts.name, template: messages.template,
    status: messages.status, error: messages.error, createdAt: messages.createdAt,
  }).from(messages).innerJoin(contacts, eq(contacts.id, messages.contactId))
    .where(notInArray(messages.status, ['queued', 'skipped']))
    .orderBy(desc(messages.id)).limit(20))

// sementara, sampai webhook dipasang di tahap 2
export const refreshStatuses = createServerFn({ method: 'POST' }).handler(async () => {
  const pending = await db.select().from(messages)
    .where(sql`provider_id is not null and status not in ('read','failed','dead')`)
    .orderBy(desc(messages.id)).limit(20)
  for (const m of pending) {
    const r = await tk<{ status: string }>(`/api/wa/messages/${m.providerId}`)
    if (r.status) await db.update(messages).set({ status: r.status }).where(eq(messages.id, m.id))
  }
})
