# Pricing

A pricing section: plan cards with a monthly or yearly switch that shows the saving, one-time and free plans, prices formatted for any currency and locale, and an optional comparison table, guarantee line and questions. The buttons hold no payment code: they emit the plan and period picked, with a busy state while your checkout opens.

Add: `npx ochreui@latest add pricing`
Import: `import { UiPricing } from './ui/pricing';`
Selector: `<ui-pricing>`
Docs: /components/pricing

## When to use
- A pricing page or pricing table with two to four plans side by side.
- Subscription plans with monthly and yearly prices, one-time licences, or a mix with a free plan.
- Plans that hand the purchase to Stripe, Paddle, Lemon Squeezy or a plain checkout link.

## When not to use
- Choosing a plan inside a form or sign-up step: use radio cards or a Segmented Control.
- Usage-based prices that depend on input: build a calculator.
- More than six plans: split them by audience first.

## Usage

```ts
import { Component, signal } from '@angular/core';
import { PricingBilling, PricingChoice, PricingPlan, UiPricing } from './ui/pricing';

@Component({
  selector: 'app-plans',
  imports: [UiPricing],
  template: `
    <ui-pricing [plans]="plans" highlight="team" [(billing)]="billing" [busy]="opening()" (choose)="checkout($event)" />
  `,
})
export class Plans {
  protected readonly billing = signal<PricingBilling>('year');
  protected readonly opening = signal<string | null>(null);
  protected readonly plans: PricingPlan[] = [
    { id: 'starter', name: 'Starter', description: 'For a founder answering every email', monthly: 12, yearly: 120,
      features: ['1 shared inbox', 'Up to 3 teammates', 'Saved replies', 'Email support'] },
    { id: 'team', name: 'Team', description: 'For a support team that shares the load', monthly: 29, yearly: 288,
      features: ['Everything in Starter', '5 shared inboxes', 'Up to 15 teammates', 'Rules and auto-assign', 'Weekly reports'] },
    { id: 'business', name: 'Business', description: 'For several teams and stricter IT', monthly: 59, yearly: 588, note: 'Billed per workspace',
      features: ['Everything in Team', 'Unlimited inboxes', 'Single sign-on', 'Audit log', 'Priority support'] },
  ];

  // Stripe, Paddle or Lemon Squeezy: your server creates the checkout for this plan and period.
  protected async checkout({ plan, billing }: PricingChoice) {
    this.opening.set(plan.id);
    try {
      const res = await fetch('/api/checkout', { method: 'POST', body: JSON.stringify({ plan: plan.id, billing }) });
      const { url } = await res.json();
      window.location.assign(url);
    } catch {
      this.opening.set(null);
    }
  }
}
```

## Rules
- Never put payment code in the block: handle choose, set busy to the plan id while your checkout opens, then back to null.
- Plan ids must be unique; highlight, busy, current and comparison values use them.
- Prices are numbers in major units; format comes from currency and locale.
- Set --ui-pricing-page to your page colour if it is not the canvas, so the pinned table column matches.
- Show checkout failures through error, with a message that says what to do next, never the raw error text.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `plans` | `readonly PricingPlan[]` | required | The plans, in order; none shows the empty note. |
| `highlight` | `string \| null` | null | Id of the plan set apart: raised card, accent button, badge, and "recommended" read after its name. |
| `billing` | `'month' \| 'year' (model)` | 'year' | Which prices show; the switch appears only when plans have both monthly and yearly prices. |
| `yearlyAs` | `'month' \| 'year'` | 'month' | A yearly price shown per month (with the yearly total and saving under it) or per year. |
| `currency` | `string` | 'USD' | ISO 4217 code; an unknown code shows the number followed by the code. |
| `locale` | `string \| null` | LOCALE_ID | Price format locale; a malformed one is mended (de_DE) or falls back to English. |
| `busy` | `string \| null` | null | Id of the plan whose checkout is opening: its button spins and is announced, every button is aria-disabled and ignores clicks until null. |
| `current` | `string \| readonly string[] \| null` | null | Id or ids of the visitor's plans: their buttons are disabled and read labels.current. |
| `error` | `PricingError \| null` | null | A message under one plan's button, such as a checkout that couldn't open; read out by the block's one polite live region. |
| `divider` | `boolean` | false | A fading hairline between the price and the features of each card, except wide ones. |
| `highlightFirst` | `boolean` | false | While the cards stack in one column, the highlighted plan comes first in the DOM too, so reading and Tab order match the screen; side by side the plans order is kept. |
| `spacious` | `boolean` | false | Roomier cards: larger badges, more space above the price, a tighter description, and a wider wide plan with more room between its features. |
| `comparison` | `readonly PricingRow[]` | [] | Comparison table rows; none leaves the table out. |
| `guarantee` | `PricingGuarantee \| null` | null | A line under the plans, such as a refund promise. |
| `faqs` | `readonly PricingFaq[]` | [] | Questions as native details at the end; the first starts open, one open at a time. |
| `labels` | `Partial<PricingLabels>` | English | Every visible and spoken string. |
| `headingLevel` | `number` | 3 | Level of the plan names and of the comparison and questions headings, 2 to 6: one below the heading that introduces the block. |

## Outputs

| Name | Payload | Description |
| --- | --- | --- |
| `choose` | `PricingChoice` | A plan's button or link was clicked: { plan, billing: 'month' \| 'year' \| 'once' \| null, amount, currency, event }. Once per double click or double tap; not while busy; not for modified clicks on links. |
| `billingChange` | `'month' \| 'year'` | The model's change event, for [(billing)]. |

## PricingPlan

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Unique; returned in choose and used as the key of comparison values. |
| `name` | `string` | The card heading. |
| `description` | `string` | Optional line under the name. |
| `monthly / yearly` | `number \| null` | Price of a month and of a whole year in major units; 0 is free; neither (and no once) reads Custom. |
| `once` | `number \| null` | One-time price; wins over monthly and yearly. |
| `badge / note` | `string` | A pill by the name; a chip under the price. |
| `tone / noteTone` | `PricingTone` | 'accent' \| 'info' \| 'success' \| 'warning' \| 'danger' \| 'purple': colour of the badge, checks and comparison column (accent on the highlighted plan by default), and of the note chip (grey by default). |
| `features` | `readonly string[]` | Ticked lines, shown in full. |
| `cta` | `string` | Button text; default labels.buy, labels.start (free) or labels.contact (no price). |
| `href` | `string \| null` | Makes the button a link; choose still fires on a plain click, and preventDefault() on its event keeps the page (to open a checkout or route in-app). |
| `wide` | `boolean` | Spans a whole row, laid out sideways from 700px. |

## PricingRow

| Field | Type | Description |
| --- | --- | --- |
| `label` | `string` | Row header. |
| `values` | `Record<string, boolean \| string \| number \| null \| undefined>` | By plan id: true is a check, false or missing a dash, read as Included / Not included; text shows as is. |

## PricingGuarantee

| Field | Type | Description |
| --- | --- | --- |
| `title` | `string` | Bold lead, names the line. |
| `text` | `string` | Optional sentence. |
| `href / link` | `string` | Optional link and its text. |

## PricingFaq

| Field | Type | Description |
| --- | --- | --- |
| `question / answer` | `string` | One question. |

## PricingError

| Field | Type | Description |
| --- | --- | --- |
| `plan` | `string` | Id of the plan the message belongs to. |
| `message` | `string` | Text shown under that plan's button. |

## PricingChoice

| Field | Type | Description |
| --- | --- | --- |
| `plan` | `PricingPlan` | The plan picked. |
| `billing` | `'month' \| 'year' \| 'once' \| null` | What is charged; null for a free plan or one without a price. |
| `amount` | `number \| null` | The amount for that period in major units (the yearly total for yearly). |
| `currency` | `string` | The upper-case currency code. |
| `event` | `MouseEvent` | The click; call preventDefault() on a link to stay on the page. |

## PricingLabels

| Field | Type | Description |
| --- | --- | --- |
| `plans, billing, monthly, yearly` | `string` | List name, switch name and options. |
| `save` | `(percent, upTo) => string` | Saving on the yearly option. |
| `perMonth, perYear, once, forever, custom` | `string` | Units after the price; custom replaces a missing price. |
| `spoken` | `(price, billing) => string` | The price as read aloud. |
| `billedYearly` | `(total, saved) => string` | Line under a yearly price shown per month. |
| `monthlyOnly` | `string` | Yearly is picked but the plan has only a monthly price. |
| `buy, start, contact` | `string \| (plan) => string` | Default button texts. |
| `action` | `(cta, plan) => string` | A button's accessible name; must start with its visible text. |
| `current, highlighted, popular` | `string` | The current plan's button, the word read after the highlighted name, its default badge. |
| `switched, opening` | `(billing) => string, (plan) => string` | Live announcements. |
| `compare, feature, included, excluded, faq, empty` | `string` | Table and section headings, mark texts, empty note. |

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-pricing-radius` | `14px (Classic 20px)` | Card corners. |
| `--ui-pricing-card` | `a step below the surface` | Card fill. |
| `--ui-pricing-highlight` | `the surface` | Fill of the highlighted card. |
| `--ui-pricing-page` | `var(--ui-bg-canvas)` | Opaque fill behind the pinned first table column. |

## Keyboard

| Keys | Action |
| --- | --- |
| Tab | The billing switch (one stop), each plan's button, the guarantee link, the table when it overflows, then each question. |
| ← / → | On the switch: monthly or yearly. In the focused table: scrolls sideways. |
| Enter / Space | Presses a plan's button, or opens and closes a question. |

## Accessibility
- The plans are a list named by labels.plans; each plan name is a heading at headingLevel, and the highlighted one is named "Team, recommended".
- Prices are read in words ("$24 per month"); the visual amount and unit are hidden from assistive technology.
- Each button's name starts with its visible text and includes the plan; a busy button is aria-busy and stays focusable, and while it is busy every plan button is aria-disabled.
- An error shows under its plan's button and is read out by the block's single polite live region, without moving focus.
- The billing switch is a radio group; one polite live region announces the price change once, and the checkout opening, cleared again when busy returns to null.
- The comparison is a table with column and row headers, named once by its heading: by the table, or by its scroll area when it overflows and becomes a focusable region. The guarantee is plain text, not a landmark.
- Questions are native details/summary: they work before hydration and open on find-in-page.
- Focus order follows the document. With highlightFirst the highlighted card is moved in the DOM, not only visually, while the cards stack, so visual, reading and Tab order stay the same; a focused button keeps focus when the cards reorder.
