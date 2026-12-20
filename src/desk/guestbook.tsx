import { Check, Mail, MailCheck, Send, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { guestbookMessage, MAIL_TO, type Note, paperColors, sendRoomEmail } from '../mail'

const papers = ['#ffe59c', '#c9eddb', '#dbccff', '#ffcabc']
const limit = 100

async function deliver(note: Note) {
  const result = await fetch('/api/guestbook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(note),
    signal: AbortSignal.timeout(14000),
  })
  // Static hosting or no Resend credentials. Never switch providers on a
  // timeout or an ambiguous delivery result, which could send two emails.
  if ([404, 405, 501].includes(result.status)) {
    const sent = await sendRoomEmail({ ...guestbookMessage(note), timeout: 12000 })
    if ('error' in sent) throw Error()
    return ''
  }
  if (result.status === 429) return 'Please wait a few seconds before sending again.'
  if (!result.ok || !(await result.json()).accepted) throw Error()
  return ''
}

function NoteEditor({ close }: { close: () => void }) {
  const [text, setText] = useState('')
  const [name, setName] = useState('')
  const [color, setColor] = useState(0)
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')
  const attempt = useRef<Note | null>(null)
  const sending = status === 'sending'
  function edit() {
    attempt.current = null
    setError('')
  }
  async function send() {
    if (sending || !text.trim()) return
    const note = attempt.current ?? {
      text: text.trim(),
      name: name.trim() || 'Anonymous',
      color,
      date: Date.now(),
    }
    attempt.current = note
    setStatus('sending')
    setError('')
    const problem = await deliver(note).catch(
      () => 'We couldn’t confirm delivery. Try again or use your email app.',
    )
    if (problem) {
      setError(problem)
      setStatus('idle')
    } else {
      attempt.current = null
      setStatus('sent')
      setText('')
      setName('')
    }
  }

  if (status === 'sent')
    return (
      <div className="sent-note" role="status">
        <MailCheck aria-hidden="true" />
        <p>Thanks! Your note is on its way.</p>
        <Button size="lg" type="button" onClick={close}>
          Done
        </Button>
      </div>
    )

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
      aria-busy={sending}
    >
      <FieldGroup className="note-paper" style={{ backgroundColor: papers[color] }}>
        <Field data-disabled={sending}>
          <FieldLabel className="sr-only" htmlFor="desk-note">
            Your note
          </FieldLabel>
          <Textarea
            id="desk-note"
            required
            value={text}
            dir="auto"
            maxLength={limit}
            disabled={sending}
            onChange={(e) => {
              edit()
              setText(e.target.value)
            }}
            placeholder="Leave a little note…"
          />
          <span className="note-count">
            {text.length} / {limit}
          </span>
        </Field>
        <Field data-disabled={sending}>
          <FieldLabel className="sr-only" htmlFor="desk-name">
            Your name (optional)
          </FieldLabel>
          <Input
            id="desk-name"
            value={name}
            dir="auto"
            maxLength={22}
            disabled={sending}
            onChange={(e) => {
              edit()
              setName(e.target.value)
            }}
            placeholder="Your name (optional)"
          />
        </Field>
      </FieldGroup>
      {error && <FieldError>{error}</FieldError>}
      <div className="note-actions">
        <ToggleGroup
          type="single"
          aria-label="Paper color"
          spacing={1}
          value={String(color)}
          disabled={sending}
          onValueChange={(value) => {
            if (value) {
              edit()
              setColor(Number(value))
            }
          }}
        >
          {paperColors.map((label, i) => (
            <ToggleGroupItem
              key={label}
              value={String(i)}
              aria-label={label}
              style={{ backgroundColor: papers[i] }}
            >
              {color === i && <Check aria-hidden="true" />}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Button size="lg" type="submit" disabled={sending || !text.trim()}>
          {sending ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <Send data-icon="inline-start" />
          )}
          {sending ? 'Sending…' : error ? 'Try again' : 'Send note'}
        </Button>
      </div>
      {error && (
        <Button asChild variant="link">
          <a
            href={`mailto:${MAIL_TO}?subject=Desk%20guestbook&body=${encodeURIComponent(`${text.trim()}\n\n— ${name.trim() || 'Anonymous'}`)}`}
          >
            <Mail data-icon="inline-start" />
            Open email app
          </a>
        </Button>
      )}
    </form>
  )
}

export function Guestbook({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 639px)').matches)
  useEffect(() => {
    // Keep an open draft mounted when the viewport changes orientation.
    if (open) return
    const query = matchMedia('(max-width: 639px)')
    const update = () => setMobile(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [open])
  const title = 'Desk guestbook'
  const description = 'Your note goes straight to Mohammad’s inbox.'
  const body = (
    <ScrollArea type="auto" className="note-scroll" data-vaul-no-drag>
      <NoteEditor close={() => onOpenChange(false)} />
    </ScrollArea>
  )
  if (mobile)
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="guestbook">
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <DrawerClose asChild>
            <Button
              type="button"
              aria-label="Close"
              variant="ghost"
              size="icon"
              className="absolute right-4 top-6"
            >
              <X />
            </Button>
          </DrawerClose>
          {body}
        </DrawerContent>
      </Drawer>
    )
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="guestbook"
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          document.getElementById('desk-note')?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  )
}
