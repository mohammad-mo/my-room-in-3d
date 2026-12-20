export const MAIL_TO = 'mohammadmahone@gmail.com'

export type RoomEmail = {
  subject: string
  message: string
  timeout?: number
}

export async function sendRoomEmail({
  subject,
  message,
  timeout = 65000,
}: RoomEmail): Promise<{ ok: true } | { error: string }> {
  const fields = {
    _subject: subject,
    _template: 'box',
    _captcha: 'false',
    message,
  }
  try {
    const response = await fetch(`https://formsubmit.co/ajax/${MAIL_TO}`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(fields),
      signal: AbortSignal.timeout(timeout),
    })
    const result = (await response.json()) as { success?: boolean | string }
    if (response.ok && (result.success === true || result.success === 'true')) {
      return { ok: true }
    }
  } catch {
    // Network failures and invalid responses both need a visible retry.
  }
  return { error: 'The email could not be sent. Try again.' }
}

export const paperColors = ['Honey', 'Mint', 'Lilac', 'Rose']
export type Note = { name: string; text: string; color: number; date: number }

export function guestbookMessage({ name, text, color, date }: Note) {
  return {
    subject: `Desk guestbook · ${name.replace(/[\r\n]/g, ' ')}`,
    message: [
      text,
      '',
      `From: ${name}`,
      `Paper: ${paperColors[color]}`,
      `Date: ${new Date(date).toISOString()}`,
    ].join('\n'),
  }
}
