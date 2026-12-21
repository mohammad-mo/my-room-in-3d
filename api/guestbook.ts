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
  function send(status: number, error?: 'rejected' | 'uncertain') {
    res.statusCode = status
    res.end(JSON.stringify({ accepted: status === 200, error }))
  }
  const key = config.RESEND_API_KEY?.trim()
  const from = config.GUESTBOOK_FROM?.trim()
  if (req.method === 'GET') {
    res.statusCode = 200
    res.end(
      JSON.stringify({
        available: Boolean(MAIL_TO),
        provider: key && from ? 'resend' : 'formsubmit',
      }),
    )
    return
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST')
    return send(405)
  }
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415)
  const note = await readNote(req).catch(() => null)
  if (!note) return send(400)
  const now = Date.now()
  const id = String(req.headers['x-vercel-forwarded-for'] ?? req.socket.remoteAddress)
  for (const [key, until] of last) if (now >= until) last.delete(key)
  if (last.has(id)) return send(429)
  last.set(id, now + 2500)
  // Only hand delivery to the browser before any Resend attempt.
  if (!key || !from) {
    res.statusCode = 200
    res.end(JSON.stringify({ accepted: false, provider: 'formsubmit' }))
    return
  }
  const { subject, message } = guestbookMessage(note)
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': createHash('sha256')
          .update(JSON.stringify(note))
          .digest('hex'),
      },
      body: JSON.stringify({
        from,
        to: [MAIL_TO],
        subject,
        text: message,
      }),
      signal: AbortSignal.timeout(30000),
    })
    if (response.status === 429) return send(429)
    if ([400, 401, 403, 422].includes(response.status)) {
      console.error('Resend rejected a guestbook submission (HTTP %d)', response.status)
      return send(502, 'rejected')
    }
    if (response.ok) {
      const { id } = await response.json()
      if (typeof id === 'string' && id.trim()) return send(200)
    }
  } catch {
    // Never return the note, provider errors or credentials to a visitor.
  }
  return send(502, 'uncertain')
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return guestbook(req, res)
}
