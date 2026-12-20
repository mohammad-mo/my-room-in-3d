import { createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { guestbookMessage, MAIL_TO, type Note, paperColors } from '../src/mail.js'

type MailConfig = { RESEND_API_KEY?: string; GUESTBOOK_FROM?: string }
const last = new Map<string, number>()

async function readNote(req: IncomingMessage & { body?: unknown }): Promise<Note | null> {
  let body = req.body
  if (body === undefined) {
    let raw = ''
    req.setEncoding('utf8')
    for await (const part of req) {
      raw += part
      if (raw.length > 2048) return null
    }
    body = JSON.parse(raw)
  }
  if (!body || typeof body !== 'object' || 'ink' in body || 'image' in body) return null
  const { name, text, color, date } = body as Note
  if (
    typeof name !== 'string' ||
    name.length > 22 ||
    typeof text !== 'string' ||
    !text.trim() ||
    text.length > 100 ||
    !Number.isInteger(color) ||
    !paperColors[color] ||
    !Number.isSafeInteger(date) ||
    date < 0 ||
    date > 8640000000000000
  )
    return null
  return { name: name.trim() || 'Anonymous', text: text.trim(), color, date }
}

export async function guestbook(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
  config: MailConfig = process.env,
) {
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  function send(status: number) {
    res.statusCode = status
    res.end(JSON.stringify({ accepted: status === 200 }))
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return send(405)
  }
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415)
  const note = await readNote(req).catch(() => null)
  if (!note) return send(400)
  // Only signal the browser to use FormSubmit before any delivery attempt.
  if (!config.RESEND_API_KEY || !config.GUESTBOOK_FROM) return send(501)
  const now = Date.now()
  const id = String(req.headers['x-vercel-forwarded-for'] ?? req.socket.remoteAddress)
  for (const [key, until] of last) if (now >= until) last.delete(key)
  if (last.has(id)) return send(429)
  last.set(id, now + 2500)
  const { subject, message } = guestbookMessage(note)
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': createHash('sha256')
          .update(JSON.stringify(note))
          .digest('hex'),
      },
      body: JSON.stringify({
        from: config.GUESTBOOK_FROM,
        to: [MAIL_TO],
        subject,
        text: message,
      }),
      signal: AbortSignal.timeout(10000),
    })
    if (response.ok && (await response.json()).id) return send(200)
  } catch {
    // Never return the note, provider errors or credentials to a visitor.
  }
  return send(502)
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return guestbook(req, res)
}
