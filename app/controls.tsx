'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useTransition } from 'react'

/**
 * Dropdowns för omgång och systemstorlek. Navigerar via query-parametrar så
 * att servern räknar om — ingen logik dupliceras i klienten.
 */
export function Controls({
  products,
  draws,
  sizes,
  currentProduct,
  currentDraw,
  currentRows,
  currentMode,
}: {
  products: { value: string; label: string }[]
  draws: { drawNumber: number; label: string }[]
  sizes: number[]
  currentProduct: string
  currentDraw: number
  currentRows: number
  currentMode: string
}) {
  const router = useRouter()
  const params = useSearchParams()
  const [pending, startTransition] = useTransition()

  const go = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString())
    next.set(key, value)
    // Byte av produkt måste nolla omgångsvalet — omgångsnumren är olika
    // serier (Stryktipset ~4969, Europatipset ~2604), så ett kvarhängande
    // draw-värde ger ingen träff.
    if (key === 'produkt') next.delete('draw')
    // Egna ändringar gäller bara förslaget de gjordes på.
    next.delete('val')
    startTransition(() => router.push(`/?${next.toString()}`))
  }

  return (
    <div className="controls" style={{ opacity: pending ? 0.6 : 1 }}>
      <label className="field">
        Spel
        <select
          value={currentProduct}
          onChange={(e) => go('produkt', e.target.value)}
          disabled={pending}
        >
          {products.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span
          className="tip"
          tabIndex={0}
          data-tip="Varje vecka är en ny omgång med 13 matcher. Öppna omgångar kan fortfarande spelas, stängda visar facit."
        >
          Omgång
        </span>
        <select
          value={currentDraw}
          onChange={(e) => go('draw', e.target.value)}
          disabled={pending}
        >
          {draws.map((d) => (
            <option key={d.drawNumber} value={d.drawNumber}>
              {d.label}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span
          className="tip"
          tabIndex={0}
          data-tip="Hur många rader du vill spela. Varje rad kostar 1 kr. Fler rader = fler garderingar och större chans att träffa, men dyrare."
        >
          Antal rader (pris)
        </span>
        <select
          value={currentRows}
          onChange={(e) => go('rader', e.target.value)}
          disabled={pending}
        >
          {sizes.map((n) => (
            <option key={n} value={n}>
              {n} rader — {n} kr
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span
          className="tip"
          tabIndex={0}
          data-tip="Störst chans: tipset väljs för att träffa så ofta som möjligt. Större vinst: tipset undviker tecken som alla andra spelat, så du delar potten med färre om du vinner. Chansen blir högst 10 % lägre."
        >
          Vad vill du ha?
        </span>
        <select value={currentMode} onChange={(e) => go('lage', e.target.value)} disabled={pending}>
          <option value="traff">Störst chans att få 13 rätt</option>
          <option value="utdelning">Större vinst om du träffar</option>
        </select>
      </label>
    </div>
  )
}
