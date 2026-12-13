# OTP Input

A verification code drawn as a row of boxes over one real input, so paste and SMS autofill fill it at once. A focus ring glides between the boxes; verifying shimmers, an error shakes and clears, and success turns into a Verified chip. A resend countdown is built in.

Add: `npx ochreui@latest add otp-input`
Import: `import { UiOtpInput, UiOtp, UiOtpBoxes } from './ui/otp-input';`
Selector: `<ui-otp-input>`
Docs: /components/otp-input

## When to use
- Two-step sign-in, email or phone verification, confirming a sensitive change.
- Short codes copied from an email or SMS: paste and autofill fill every box.

## When not to use
- Codes over about 8 characters, or free text: use Text Field.
- Secrets that must stay hidden: the boxes show what is typed.

## Usage

```ts
import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { FormField, form } from '@angular/forms/signals';
import { OtpStatus, UiOtp, UiOtpInput } from './ui/otp-input';

@Component({
  selector: 'app-verify-email',
  imports: [UiOtpInput, UiOtp, FormField],
  template: `
    <h2>Check your inbox</h2>
    <p>We sent a six-digit code to {{ email }}.</p>
    <ui-otp-input separator align="center" [status]="status()" [error]="error()" [resendIn]="30"
                  (completed)="verify($event)" (resend)="sendCode()">
      <input uiOtp [formField]="f.code" autofocus />
    </ui-otp-input>
  `,
})
export class VerifyEmail {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly email = 'jo@fernhill.studio';
  protected readonly status = signal<OtpStatus>('idle');
  protected readonly error = signal('');
  private readonly model = signal({ code: '' });
  protected readonly f = form(this.model);
  private triesLeft = 3;

  protected verify(code: string) {
    this.status.set('verifying');
    this.http.post('/api/verify-email', { code }).subscribe({
      next: () => {
        this.status.set('success');
        setTimeout(() => this.router.navigate(['/welcome']), 1200);
      },
      error: () => {
        this.triesLeft--;
        this.error.set(this.triesLeft > 0 ? `That code didn't work. ${this.triesLeft} left.` : 'Request a new code.');
        this.status.set('error');
      },
    });
  }

  protected sendCode() {
    this.triesLeft = 3;
    this.http.post('/api/send-email-code', {}).subscribe();
  }
}
```

## Rules
- Put <input uiOtp> inside <ui-otp-input>; bind it with [formField], formControl, formControlName or ngModel.
- The app owns status: on (completed) set verifying, then success or error. The field goes quiet on the next keystroke by itself.
- Set resendIn to show the resend line; (resend) fires when the button is pressed.
- The input is named by label (or labels.name) plus the count; or set aria-label on the input.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `length` | `number` | 6 | How many boxes. |
| `mode` | `'numeric' \| 'alphanumeric'` | 'numeric' | Digits with the number pad, or letters and digits stored in capitals. |
| `separator` | `boolean \| number` | false | A dash between groups: bare = middle, a number = after that many boxes. |
| `status` | `'idle' \| 'verifying' \| 'error' \| 'success'` | 'idle' | Set by the app. verifying locks and shimmers; error shakes and shows the message; success morphs into the Verified chip. |
| `error` | `string \| null \| undefined` | labels.error | Message while status is error, until the user types. |
| `clearOnError` | `boolean` | true | Empties the boxes about 1 s after an error; typing cancels it. |
| `resendIn` | `number` | none | Seconds before resend. Set it to show the countdown and the Resend button. |
| `align` | `'start' \| 'center'` | 'start' | Where the boxes and the lines under them sit. |
| `label` | `string` | none | Visible label above the boxes; the input is named by it plus the count ("Backup code, 8 characters"), otherwise "Verification code, 6 digits". |
| `hint` | `string` | none | Quiet line under the boxes; the error replaces it. |
| `labels` | `Partial<OtpInputLabels>` | English | Translations: name, digits, characters, verifying, verified, error, noCode, resendIn, resend, canResend, resent. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `completed` | `string` | The user filled the last box (typing, paste or autofill). Not for values written by code. |
| `resend` | `void` | Resend pressed; the countdown restarted and focus is back on the input. |

## OtpInputLabels

| Field | Type | Description |
| --- | --- | --- |
| `name` | `string` | Accessible name without a label. Default "Verification code". |
| `digits` | `(n: number) => string` | Count added to the name in numeric mode: "6 digits". |
| `characters` | `(n: number) => string` | Count in alphanumeric mode: "8 characters". |
| `verifying` | `string` | Announced while verifying. |
| `verified` | `string` | Success chip text, also announced. |
| `error` | `string` | Default error message. |
| `noCode` | `string` | Start of the resend line. |
| `resendIn` | `string` | Before the countdown: "Resend in". |
| `resend` | `string` | Resend button. |
| `canResend` | `string` | Announced when the countdown ends. |
| `resent` | `string` | Announced after Resend. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-otp-input-box` | `40px (Classic 48px)` | Widest box; boxes shrink to fit, digits stay ≥ 12px. |
| `--ui-otp-input-radius` | `box width / 5` | Box corners. |
| `--ui-otp-input-ring` | `var(--ui-focus-ring)` | Focus ring and caret, ≥ 3:1. |
| `--ui-text-field-edge` | `var(--ui-hairline)` | Resting box edge, shared with Text Field. |

## Keyboard

| Keys | Action |
| --- | --- |
| 0–9 | Fills the active box and moves on; replaces a filled box. Other keys ignored. |
| Backspace | Empty box: deletes the previous one and moves back. Filled box: deletes it, later characters shift left. |
| Delete | Deletes the active character; later ones shift left. |
| ← → | Between filled boxes and the first empty one. |
| Home / End | First box / first empty box. |
| ⌘V or Ctrl+V | Pastes from the active box; spaces, dashes and overflow dropped. |
| Tab | One stop for the whole field; then Resend when shown. |

## Accessibility
- One real input, one name ("Verification code, 6 digits"); the boxes are aria-hidden.
- autocomplete="one-time-code" and the number pad for SMS autofill.
- One polite live region: verifying, the error, success, can resend, resent. Countdown ticks are silent.
- Error: aria-invalid and aria-describedby to the message. Read-only while verifying and on success; focus stays on the input, also after Resend.
- Ring and caret ≥ 3:1, text ≥ 4.5:1; forced colors keep box edges and the ring.
