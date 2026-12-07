# Email Draft

An email an agent wrote, for a person to check before it goes out: pick the recipient and the tone, edit the text in place, drop or re-add the attachment, then send or discard it, with Undo.

Add: `npx ochreui@latest add email-draft`
Import: `import { UiEmailDraft, UiEmailDraftButton, UiEmailDraftTo } from './ui/email-draft';`
Selector: `<ui-email-draft>`
Docs: /components/email-draft

## When to use
- An agent wrote an email and a person approves it: payment reminders, renewals, follow-ups.
- A review queue of outreach, one card per invoice, deal or ticket.

## When not to use
- Writing a long email from scratch: use a full editor.
- Messages sent without review: an activity row is enough.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { DraftContact, DraftTone, EmailDraftPayload, EmailDraftState, UiEmailDraft } from './ui/email-draft';

const hi = (c: DraftContact) => c.greeting ?? c.name.split(' ')[0];

@Component({
  selector: 'app-invoice-reminder',
  imports: [UiEmailDraft],
  template: `
    <ui-email-draft
      reference="INV-2041"
      status="Due in 3 days"
      amount="€1,240"
      account="Harbor & Co"
      agent="Billing agent"
      [contacts]="contacts"
      [tones]="tones"
      [(attachment)]="file"
      [link]="{ label: 'View invoice', href: '/invoices/2041' }"
      [(state)]="state"
      [error]="error()"
      (send)="deliver($event)"
    />
  `,
})
export class InvoiceReminder {
  protected readonly contacts: DraftContact[] = [
    { name: 'Maya Chen', email: 'maya@harborco.com' },
    { name: 'Accounts payable', email: 'ap@harborco.com', greeting: 'team', initials: 'AP' },
  ];
  protected readonly tones: DraftTone[] = [
    { id: 'friendly', label: 'Friendly', body: (c) => `Hi ${hi(c)}, a quick note that invoice 2041 for €1,240 is due this Friday:` },
    { id: 'brief', label: 'Brief', body: (c) => `Hi ${hi(c)}, invoice 2041 is due on Friday:` },
    { id: 'formal', label: 'Formal', body: (c) => `Dear ${c.name}, payment of €1,240 for invoice 2041 is due on Friday:` },
  ];
  protected readonly file = signal<string | null>('Invoice-2041.pdf');
  protected readonly state = signal<EmailDraftState>('draft');
  protected readonly error = signal<string | null>(null);

  protected async deliver(email: EmailDraftPayload) {
    this.error.set(null);
    const res = await fetch('/api/emails', { method: 'POST', body: JSON.stringify(email) }).catch(() => null);
    if (res?.ok) {
      this.state.set('sent');
    } else {
      this.state.set('draft');
      this.error.set('The email could not be sent. Check your connection and try again.');
    }
  }
}
```

## Rules
- Send sets state to 'sending' and emits; you set 'sent' after delivery, or 'draft' plus error on failure.
- Bind [(state)] (or update state yourself), otherwise the card stays on 'sending'.
- Undo is never time-limited; delay real delivery and cancel on (undo) if Undo must stop the email.
- Ship your own tone texts; there are no defaults.
- Not a form control: read the payload from (send) or bind [(body)], [(to)] and [(attachment)].

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `reference` | `string` | none | What the email is about; also names the card. |
| `account` | `string` | none | Account or company under the reference. |
| `amount` | `string` | none | Formatted amount at the end of the header. |
| `status` | `string` | none | Chip after the reference. |
| `statusTone` | `'neutral' \| 'info' \| 'success' \| 'warning' \| 'danger'` | 'warning' | Chip colour. |
| `agent` | `string` | none | Who wrote the draft, in the last row. |
| `contacts` | `DraftContact[]` | required | People the email can go to. |
| `to` | `DraftContact \| null` | null | Two-way. The recipient; null means the first contact. |
| `tones` | `DraftTone[]` | [] | Text versions; the tone buttons hide when empty. |
| `tone` | `string \| null` | null | Two-way. Pressed tone; the first when there is no body; null after a hand edit. |
| `body` | `string` | '' | Two-way. The email text; a pressed tone rewrites it when the recipient changes. |
| `attachment` | `string \| null` | null | Two-way. Attached file name; removing keeps the name to add it back. |
| `attachable` | `string \| null` | null | A file that can be attached when the draft starts without one. |
| `link` | `DraftLink \| null` | null | Link after the text; sent in the payload, not in body. |
| `state` | `'draft' \| 'sending' \| 'sent' \| 'discarded'` | 'draft' | Two-way. Send sets 'sending'; set 'sent' on success or 'draft' with error on failure. |
| `error` | `string \| null` | null | Failed-send message with Retry; cleared by the next edit or send. |
| `submitShortcut` | `boolean` | true | ⌘ Enter / Ctrl Enter in the text sends. |
| `labels` | `Partial<EmailDraftLabels>` | English | Every visible and spoken string. |
| `aria-label` | `string` | none | Card name when there is no reference. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `send` | `EmailDraftPayload` | Send, Retry or the shortcut. state is now 'sending'. |
| `discard` | `void` | Discard pressed; the card shows the discarded receipt with Undo. |
| `undo` | `'sent' \| 'discarded'` | Undo pressed; recipient, text, tone and attachment are restored. |

## DraftContact

| Field | Type | Description |
| --- | --- | --- |
| `name` | `string` | Shown in the recipient button and list. |
| `email` | `string` | Address. |
| `initials` | `string?` | Avatar letters; default from the name. |
| `greeting` | `string?` | How tone bodies address them ("team"). Not read by the component. |

## DraftTone

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Unique id. |
| `label` | `string` | Button text. |
| `body` | `(to: DraftContact) => string` | The text written for that recipient. |

## DraftLink

| Field | Type | Description |
| --- | --- | --- |
| `label` | `string` | Link text. |
| `href` | `string` | Target. |

## EmailDraftPayload

| Field | Type | Description |
| --- | --- | --- |
| `to` | `DraftContact` | Recipient. |
| `body` | `string` | Final text. |
| `attachment` | `string \| null` | Attached file, if any. |
| `tone` | `string \| null` | Pressed tone; null when edited by hand. |
| `link` | `DraftLink \| null` | The link input. |

## EmailDraftLabels

| Field | Type | Description |
| --- | --- | --- |
| `to, recipient, tone, edit, body, clickToEdit` | `string` | "To", list name, tone group name, Edit button, field name, text tooltip. |
| `attach, remove` | `(file: string) => string` | "Attach {file}", "Remove {file}". |
| `shortcut` | `(key: string) => string` | Hint; key is ⌘ on Apple devices, Ctrl elsewhere. |
| `emptyHint` | `string` | Replaces the hint while the text is empty: "Write the email to send it". |
| `discard, send, sending, undo, retry` | `string` | Button texts. |
| `sentTo, with, discarded, restored` | `string` | Receipt and announcement pieces. |
| `ready, sentChip, discardedChip` | `string` | State chip texts. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-email-draft-max` | `calc(480px + 40px * var(--ui-look-tray))` | Widest the card grows (Classic 520px). |

## Keyboard

| Keys | Action |
| --- | --- |
| Enter Space ↓ ↑ | On the recipient: opens the list on the current person (↑ starts at the last). |
| ↓ ↑ Home End, letters | In the list: move; typing jumps to a name. |
| Enter Space | In the list: pick and return to the recipient button. |
| Esc | Closes the list, or leaves the text and focuses Edit. |
| ⌘ Enter / Ctrl Enter | In the text: sends. |
| Tab | Recipient, attachment, link, tones, Edit, Discard, Send; Undo after sending. |

## Accessibility
- role=group named by reference and account; the recipient button is named "To" plus the person.
- Recipient: aria-haspopup=listbox button and a listbox with aria-activedescendant, arrows, Home/End and typeahead.
- Tones are aria-pressed toggles in a named group; Edit is a separate aria-pressed toggle; the field has aria-keyshortcuts.
- Focus moves deliberately on every swap: list close, edit exit, attachment remove/add, send, discard, undo.
- While the text is empty, Send is aria-disabled and described by the hint, which says why.
- One persistent role=status region announces sending, sent, discarded, restored and errors.
- Forced colors: buttons keep edges; pressed tone and highlighted person use Highlight.
