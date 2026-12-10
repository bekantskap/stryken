'use client'

import { useActionState } from 'react'
import { logPlay } from './actions.ts'

/** "Jag spelade det här": sparar aktuellt tips till Mina spel. */
export function PlayLog({ product, drawNumber, val }: { product: string; drawNumber: number; val: string }) {
  const [msg, action, pending] = useActionState(logPlay, null)
  return (
    <form action={action} className="playlog">
      <input type="hidden" name="produkt" value={product} />
      <input type="hidden" name="draw" value={drawNumber} />
      <input type="hidden" name="val" value={val} />
      <input
        type="password"
        name="nyckel"
        placeholder="Kod"
        autoComplete="current-password"
        aria-label="Kod för att spara"
        required
      />
      <button
        type="submit"
        disabled={pending}
        className="tip"
        data-tip="Spara exakt det här tipset som spelat. När omgången är avgjord räknas din riktiga vinst eller förlust fram under Mina spel."
      >
        {pending ? 'Sparar…' : 'Jag spelade det här'}
      </button>
      {msg && <span className="playlog-msg">{msg}</span>}
    </form>
  )
}
