import { createServerFn } from '@tanstack/react-start'
import { and, desc, eq, lte } from 'drizzle-orm'
import { z } from 'zod'
import { db } from './db.server'
import { fbPosts } from './schema'

const PHOTO_STYLE =
  'single subject, professional photograph, natural light, shallow depth of field, high detail, no text, no watermark'

function buildPollinationsUrl(topic: string) {
  const seed = Math.floor(Math.random() * 1_000_000)
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(`${topic}, ${PHOTO_STYLE}`)}?width=1200&height=1200&nologo=true&seed=${seed}`
}

function fallbackCopy(topic: string) {
  const clean = topic.trim()
  const words = clean.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 4)
  return {
    title: `${clean} — layak dicoba hari ini`,
    description: `Kami merangkum beberapa ide menarik seputar ${clean.toLowerCase()} yang praktis untuk langsung diterapkan. Menurut Anda, mana yang paling menarik untuk dicoba duluan?`,
    hashtags: [...new Set(words)].concat(['tips']).slice(0, 5),
  }
}

async function generateAiCopy(topic: string) {
  const prompt = `Write a single engaging Facebook Page post in Indonesian about "${topic}". Return ONLY valid JSON: {"title": string (<=80 chars), "description": string (2-3 short sentences <=400 chars ending with a question), "hashtags": string[] (3-5 lowercase words without #)}.`

  const groqKey = process.env.GROQ_API_KEY
  if (groqKey) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${groqKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
        }),
        signal: AbortSignal.timeout(20_000),
      })
      if (res.ok) {
        const data = await res.json()
        const text: string = data.choices?.[0]?.message?.content ?? ''
        const start = text.indexOf('{')
        const end = text.lastIndexOf('}')
        if (start !== -1 && end > start) {
          return JSON.parse(text.slice(start, end + 1)) as {
            title: string
            description: string
            hashtags: string[]
          }
        }
      }
    } catch {
      // fallback below
    }
  }

  const geminiKey = process.env.GEMINI_API_KEY
  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
          signal: AbortSignal.timeout(20_000),
        },
      )
      if (res.ok) {
        const data = await res.json()
        const text: string =
          data.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
        const start = text.indexOf('{')
        const end = text.lastIndexOf('}')
        if (start !== -1 && end > start) {
          return JSON.parse(text.slice(start, end + 1)) as {
            title: string
            description: string
            hashtags: string[]
          }
        }
      }
    } catch {
      // fallback below
    }
  }

  return fallbackCopy(topic)
}

export const listFbPosts = createServerFn().handler(() =>
  db.select().from(fbPosts).orderBy(desc(fbPosts.id)),
)

export const generateFbPost = createServerFn({ method: 'POST' })
  .validator(z.object({ topic: z.string().min(2) }))
  .handler(async ({ data }) => {
    const copy = await generateAiCopy(data.topic)
    const imageUrl = buildPollinationsUrl(data.topic)
    return {
      title: copy.title,
      description: copy.description,
      hashtags: copy.hashtags,
      imageUrl,
    }
  })

export const saveFbPost = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      topic: z.string().min(1),
      title: z.string().min(1),
      description: z.string().min(1),
      hashtags: z.array(z.string()),
      imageUrl: z.string().optional(),
      scheduledAt: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const isScheduled = Boolean(data.scheduledAt)
    const [row] = await db
      .insert(fbPosts)
      .values({
        topic: data.topic,
        title: data.title,
        description: data.description,
        hashtags: data.hashtags,
        imageUrl: data.imageUrl || null,
        status: isScheduled ? 'scheduled' : 'draft',
        scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
      })
      .returning()
    return row
  })

async function publishToFacebook(post: typeof fbPosts.$inferSelect) {
  const pageId = process.env.FB_PAGE_ID
  const token = process.env.FB_PAGE_ACCESS_TOKEN
  if (!pageId || !token) {
    throw new Error(
      'FB_PAGE_ID atau FB_PAGE_ACCESS_TOKEN belum diatur di .env',
    )
  }

  const caption = [
    post.title,
    '',
    post.description,
    '',
    post.hashtags.map((h) => `#${h.replace(/^#/, '')}`).join(' '),
  ].join('\n')

  const endpoint = post.imageUrl
    ? `https://graph.facebook.com/v21.0/${pageId}/photos`
    : `https://graph.facebook.com/v21.0/${pageId}/feed`

  const params = new URLSearchParams({
    access_token: token,
    ...(post.imageUrl
      ? { url: post.imageUrl, caption }
      : { message: caption }),
  })

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
    signal: AbortSignal.timeout(30_000),
  })

  const body = await res.json().catch(() => null)
  if (!res.ok || body?.error) {
    throw new Error(
      body?.error?.message ?? `Facebook API gagal (${res.status})`,
    )
  }

  return (body.post_id ?? body.id ?? null) as string | null
}

export const publishFbPost = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.number() }))
  .handler(async ({ data }) => {
    const [post] = await db
      .select()
      .from(fbPosts)
      .where(eq(fbPosts.id, data.id))
    if (!post) throw new Error('Postingan tidak ditemukan.')

    try {
      const fbPostId = await publishToFacebook(post)
      await db
        .update(fbPosts)
        .set({
          status: 'published',
          fbPostId,
          publishedAt: new Date(),
          error: null,
        })
        .where(eq(fbPosts.id, post.id))
    } catch (e) {
      await db
        .update(fbPosts)
        .set({ status: 'failed', error: (e as Error).message })
        .where(eq(fbPosts.id, post.id))
      throw e
    }
  })

export const runFbAutopilot = createServerFn({ method: 'POST' }).handler(
  async () => {
    const due = await db
      .select()
      .from(fbPosts)
      .where(
        and(
          eq(fbPosts.status, 'scheduled'),
          lte(fbPosts.scheduledAt, new Date()),
        ),
      )

    let published = 0
    for (const post of due) {
      try {
        const fbPostId = await publishToFacebook(post)
        await db
          .update(fbPosts)
          .set({
            status: 'published',
            fbPostId,
            publishedAt: new Date(),
            error: null,
          })
          .where(eq(fbPosts.id, post.id))
        published++
      } catch (e) {
        await db
          .update(fbPosts)
          .set({ status: 'failed', error: (e as Error).message })
          .where(eq(fbPosts.id, post.id))
      }
    }
    return { checked: due.length, published }
  },
)

export const deleteFbPost = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.number() }))
  .handler(async ({ data }) => {
    await db.delete(fbPosts).where(eq(fbPosts.id, data.id))
  })
