import { Check, MailCheck, Send, X } from 'lucide-react'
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
import { guestbookMessage, type Note, paperColors, sendRoomEmail } from '../mail'

const papers = ['#ffe59c', '#c9eddb', '#dbccff', '#ffcabc']
const limit = 100

type Delivery = 'sent' | 'uncertain' | 'failed' | 'busy'

async function deliver(note: Note): Promise<Delivery> {
  if (!navigator.onLine) return 'failed'
  const result = await fetch('/api/guestbook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(note),
    signal: AbortSignal.timeout(35000),
  })
  if (result.status === 429) return 'busy'
  if (result.status >= 400 && result.status < 500 && result.status !== 408)
    return 'failed'
  const body = await result.json()
  if (result.ok && body.accepted === true) return 'sent'
  if (result.ok && body.accepted === false && body.provider === 'formsubmit') {
    const sent = await sendRoomEmail({ ...guestbookMessage(note), timeout: 180000 })
    if ('error' in sent) return sent.uncertain ? 'uncertain' : 'failed'
    return 'sent'
  }
  if (body.error === 'rejected') return 'failed'
  return 'uncertain'
}

const emptyDraft = { text: '', name: '', color: 0 }

function useNote() {
  const [sentColor, setSentColor] = useState(0)
  const [draft, setDraft] = useState(emptyDraft)
  const [status, setStatus] = useState<Delivery | 'idle' | 'sending' | 'waiting'>('idle')
  const attempt = useRef<Note | null>(null)
  const sending = status === 'sending' || status === 'waiting'
  const failed = status === 'failed' || status === 'busy'
  useEffect(() => {
    if (status !== 'sending') return
    const id = window.setTimeout(() => setStatus('waiting'), 8000)
    return () => clearTimeout(id)
  }, [status])
  function edit(change: Partial<typeof emptyDraft>) {
    setDraft({ ...draft, ...change })
    attempt.current = null
    setStatus('idle')
  }
  async function send() {
    const { text, name, color } = draft
    if (sending || !text.trim()) return
    const note = attempt.current ?? {
      text: text.trim(),
      name: name.trim() || 'Anonymous',
      color,
      date: Date.now(),
    }
    attempt.current = note
    setStatus('sending')
    const outcome = await deliver(note).catch(() => 'uncertain' as const)
    setStatus(outcome)
    if (outcome === 'sent') {
      attempt.current = null
      setSentColor(color)
      setDraft(emptyDraft)
    }
  }
  return { ...draft, sentColor, status, sending, failed, edit, send }
}

function NoteEditor({
  note,
  close,
}: {
  note: ReturnType<typeof useNote>
  close: () => void
}) {
  const { text, name, color, status, sending, failed, edit, send } = note
  if (status === 'sent')
    return (
      <div className="sent-note" role="status">
        <div
          className="flight"
          aria-hidden="true"
          style={{ color: papers[note.sentColor] }}
        >
          <div className="fold">
            <i />
            <i />
            <i />
            <i />
          </div>
          <MailCheck className="delivered-icon" />
        </div>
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
            onChange={(e) => edit({ text: e.target.value })}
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
            onChange={(e) => edit({ name: e.target.value })}
            placeholder="Your name (optional)"
          />
        </Field>
      </FieldGroup>
      {status === 'waiting' && (
        <p role="status" className="text-sm text-muted-foreground">
          Still sending… You can close the guestbook and keep this tab open.
        </p>
      )}
      {status === 'uncertain' && (
        <p role="status" className="text-sm text-muted-foreground">
          Your note may still arrive. Please wait before sending again.
        </p>
      )}
      {failed && (
        <FieldError>
          {status === 'busy'
            ? 'Please wait a few seconds before sending again.'
            : 'Your note couldn’t be sent. Please try again later.'}
        </FieldError>
      )}
      <div className="note-actions">
        <ToggleGroup
          type="single"
          aria-label="Paper color"
          spacing={1}
          value={String(color)}
          disabled={sending}
          onValueChange={(value) => {
            if (value) edit({ color: Number(value) })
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
          {sending
            ? 'Sending…'
            : failed || status === 'uncertain'
              ? 'Try again'
              : 'Send note'}
        </Button>
      </div>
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
  // The dialog and drawer unmount on close. Keep pending requests here.
  const note = useNote()
  function changeOpen(next: boolean) {
    if (!next && note.status === 'sent') note.edit(emptyDraft)
    onOpenChange(next)
  }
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
      <NoteEditor note={note} close={() => changeOpen(false)} />
    </ScrollArea>
  )
  if (mobile)
    return (
      <Drawer open={open} onOpenChange={changeOpen}>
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
    <Dialog open={open} onOpenChange={changeOpen}>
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
