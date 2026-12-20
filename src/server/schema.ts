import { jsonb, pgTable, primaryKey, serial, integer, text, timestamp } from 'drizzle-orm/pg-core'

const time = (n: string) => timestamp(n, { withTimezone: true })

export const contacts = pgTable('contacts', {
  id: serial().primaryKey(),
  name: text().notNull(),
  phone: text().notNull().unique(),
  optedInAt: time('opted_in_at'), // null = belum setuju / berhenti
  createdAt: time('created_at').defaultNow().notNull(),
})

export const templates = pgTable('templates', {
  name: text().notNull(),
  language: text().notNull(),
  category: text().notNull(),
  status: text().notNull(),
  components: jsonb().$type<{ type: string; text?: string }[]>().notNull(),
}, (t) => [primaryKey({ columns: [t.name, t.language] })])

export const broadcasts = pgTable('broadcasts', {
  id: serial().primaryKey(),
  name: text().notNull(),
  template: text().notNull(),
  language: text().notNull(),
  createdAt: time('created_at').defaultNow().notNull(),
})

export const messages = pgTable('messages', {
  id: serial().primaryKey(),
  contactId: integer('contact_id').references(() => contacts.id).notNull(),
  // null = pesan satuan; terisi = bagian dari broadcast (status 'queued' / 'skipped' sampai dikirim)
  broadcastId: integer('broadcast_id').references(() => broadcasts.id),
  idemKey: text('idem_key').notNull().unique(),
  template: text().notNull(),
  params: jsonb().$type<string[]>().notNull(),
  providerId: text('provider_id'),
  status: text().notNull(),
  error: text(),
  createdAt: time('created_at').defaultNow().notNull(),
})

export const fbPosts = pgTable('fb_posts', {
  id: serial().primaryKey(),
  topic: text().notNull(),
  title: text().notNull(),
  description: text().notNull(),
  hashtags: jsonb().$type<string[]>().notNull(),
  imageUrl: text('image_url'),
  status: text().notNull(),
  scheduledAt: time('scheduled_at'),
  publishedAt: time('published_at'),
  fbPostId: text('fb_post_id'),
  error: text(),
  createdAt: time('created_at').defaultNow().notNull(),
})
