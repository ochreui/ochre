# Number Ticker

Odometer numbers: every digit rolls to its new value, up or down, and the figure counts in from zero the first time it scrolls into view. Formatted with Intl.NumberFormat; size, weight and colour come from the text around it.

Add: `npx ochreui@latest add number-ticker`
Import: `import { UiNumberTicker } from './ui/number-ticker';`
Selector: `<ui-number-ticker>`
Docs: /components/number-ticker

## When to use
- KPIs, prices and counters that change while people watch: dashboards, live stats.
- Headline figures that should count in as they scroll into view.

## When not to use
- Dense tables of numbers: rolling digits everywhere is noise.
- Values that change several times a second: the roll never settles.

## Usage

```ts
import { Component, input } from '@angular/core';
import { UiNumberTicker } from './ui/number-ticker';

@Component({
  selector: 'app-revenue-kpi',
  imports: [UiNumberTicker],
  template: `
    <p class="label">Net revenue</p>
    <p class="kpi">
      <ui-number-ticker [value]="revenue()" [format]="{ style: 'currency', currency: 'USD', maximumFractionDigits: 0 }" />
    </p>
  `,
  styles: `
    .label { margin: 0; color: var(--ui-text-muted); font-size: 13px; }
    .kpi { margin: 4px 0 0; font-size: 36px; font-weight: 600; letter-spacing: -0.03em; }
  `,
})
export class RevenueKpi {
  readonly revenue = input.required<number>();
}
```

## Rules
- Size, weight and colour come from the parent: style the element around it.
- Use live="off" when many tickers update together.
- Not a form control: bind value with a plain input.

## Inputs

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `number` | required | The number shown; changes roll to the new value. |
| `format` | `Intl.NumberFormatOptions` | {} | Currency, percent, compact, fraction digits, sign display. |
| `locale` | `string` | LOCALE_ID | Locale for Intl.NumberFormat, e.g. en-US or de-DE. |
| `duration` | `number` | 900 | Length of one roll in ms. |
| `delay` | `number` | 0 | Wait before the first count-in in ms. |
| `live` | `'polite' \| 'off'` | 'polite' | Announce the final value once per change, or stay quiet (dashboards). |

## NumberTickerLive

`type NumberTickerLive = 'polite' | 'off'`

## CSS variables

| Variable | Default | Description |
| --- | --- | --- |
| `--ui-number-ticker-fade` | `20%` | Soft fade at the top and bottom of each digit window. |

## Accessibility
- Hidden text with the formatted value in a polite live region, announced once per change.
- The digit columns are aria-hidden.
- Digits stay left to right in RTL pages; right-to-left formatted output falls back to plain text.
- Inherits the text colour, also in forced colors.
