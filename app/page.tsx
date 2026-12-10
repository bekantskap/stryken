import { loadDrawView, systemFor, customSystem, payoutIfHitKr, listDraws } from '../src/lib/draw-view.ts'
import { validSystemSizes, expandRows, MOVE_STRONG_PP, type Mode, type Sign } from '../src/lib/system.ts'
import { BASE_PAYOUT_RATIO } from '../src/lib/payout.ts'
import Link from 'next/link'
import type { Route } from 'next'
import { Controls } from './controls.tsx'

export const dynamic = 'force-dynamic'

const PRODUCTS = [
  { value: 'stryktipset', label: 'Stryktipset' },
  { value: 'europatipset', label: 'Europatipset' },
] as const
const SIZES = validSystemSizes(1200).filter((n) => n >= 8)

function fmtPct(v: number, digits = 0) {
  return `${(v * 100).toFixed(digits)} %`
}

/** Egna tecken ur ?val=1-X2-12-…, ett led per match. null = använd förslaget. */
function parseVal(val: string | undefined, n: number): Sign[][] | null {
  const parts = val?.split('-') ?? []
  if (parts.length !== n) return null
  const out = parts.map((p) => (['1', 'X', '2'] as Sign[]).filter((s) => p.includes(s)))
  return out.every((o) => o.length > 0) ? out : null
}

/** Färgklass för värdekvot. */
function vClass(v: number) {
  if (v >= 1.15) return 'v-hi'
  if (v <= 0.87) return 'v-lo'
  return 'v-mid'
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ draw?: string; rader?: string; produkt?: string; lage?: string; val?: string }>
}) {
  const sp = await searchParams
  const product = PRODUCTS.some((p) => p.value === sp.produkt)
    ? sp.produkt!
    : PRODUCTS[0].value
  const drawNumber = sp.draw ? Number(sp.draw) : undefined
  const wantRows = sp.rader ? Number(sp.rader) : 48
  const targetRows = SIZES.includes(wantRows) ? wantRows : 48
  const mode: Mode = sp.lage === 'utdelning' ? 'utdelning' : 'traff'

  const [view, all] = await Promise.all([
    loadDrawView(product, drawNumber),
    listDraws(product, 30),
  ])

  if (!view) {
    return (
      <main className="wrap">
        <h1>Edge</h1>
        <div className="panel">
          <p className="empty">
            Ingen omgång med snapshots hittad för {product}. Kör <code>npm run capture</code>.
          </p>
        </div>
      </main>
    )
  }

  const suggested = systemFor(view, targetRows, mode)
  const custom = parseVal(sp.val, view.matches.length)
  const sys = custom ? customSystem(view, custom) : suggested
  // Jämförelsen är hela poängen: visa vad ändringen eller utdelningsläget kostar.
  const base = custom ? suggested : mode === 'utdelning' ? systemFor(view, targetRows) : sys
  const baseLabel = custom ? 'förslaget' : 'max träffchans'

  const href = (val: string | null) => {
    const q = new URLSearchParams(
      Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === 'string'),
    )
    if (val === null) q.delete('val')
    else q.set('val', val)
    return `/?${q.toString()}` as Route
  }
  /** Länk som slår på/av ett tecken. null om det är matchens sista tecken. */
  const toggleHref = (i: number, s: Sign) => {
    const next = sys.picks.map((p, j) =>
      j !== i ? p.signs : p.signs.includes(s) ? p.signs.filter((x) => x !== s) : [...p.signs, s],
    )
    return next[i]!.length === 0 ? null : href(next.map((x) => x.join('')).join('-'))
  }
  const payout = payoutIfHitKr(view, sys)
  const basePayout = payoutIfHitKr(view, base)
  const pickByNum = new Map(sys.picks.map((p) => [p.eventNumber, p]))
  const moved = view.matches
    .filter((m) => m.move)
    .map((m) => ({ m, spiked: (pickByNum.get(m.eventNumber)?.signs.length ?? 3) === 1 }))
    .sort((a, b) => Math.abs(b.m.move!.deltaPp) - Math.abs(a.m.move!.deltaPp))

  const correct = view.settled
    ? sys.picks.filter((p) => {
        const m = view.matches.find((x) => x.eventNumber === p.eventNumber)
        return m?.outcome && p.signs.includes(m.outcome)
      }).length
    : null

  const drawOptions = all.map((d) => ({
    drawNumber: d.drawNumber,
    label: `#${d.drawNumber} — ${d.closeAt.toLocaleDateString('sv-SE')}${
      d.closeAt > new Date() ? ' (öppen)' : ''
    }`,
  }))

  const character =
    view.avgFavourite > 0.52
      ? 'favorittyngd'
      : view.avgFavourite < 0.45
        ? 'öppen / skrällvänlig'
        : 'normal'

  return (
    <main className="wrap">
      <header className="top">
        <div>
          <h1>
            {PRODUCTS.find((p) => p.value === product)?.label ?? product} #{view.drawNumber}
          </h1>
          <div className="sub">
            Spelstopp{' '}
            {view.closeAt.toLocaleString('sv-SE', {
              timeZone: 'Europe/Stockholm',
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
            {view.isOpen ? ` — om ${view.hoursLeft.toFixed(0)} h` : ' — stängd'}
          </div>
        </div>
        <div className="meta">
          {view.netSaleKr !== null && (
            <span>
              Omsättning <b>{view.netSaleKr.toLocaleString('sv-SE')} kr</b>
            </span>
          )}
          <span>
            Karaktär <b>{character}</b>
          </span>
          <span>
            Snapshots <b>{view.snapshotCount}</b>
          </span>
          <span className="nav">
            <Link href="/linjerorelse">Linjerörelse →</Link>
          </span>
        </div>
      </header>

      <div className="panel">
        <Controls
          products={PRODUCTS.map((p) => ({ value: p.value, label: p.label }))}
          draws={drawOptions}
          sizes={SIZES}
          currentProduct={product}
          currentDraw={view.drawNumber}
          currentRows={targetRows}
          currentMode={mode}
        />

        <div className="stats">
          <div className="stat">
            <div className="k">System</div>
            <div className="v">{sys.rows} rader</div>
            <div className="n">
              {(sys.costOre / 100).toLocaleString('sv-SE')} kr
              {sys.rows < targetRows && ` (av ${targetRows})`}
            </div>
          </div>
          <div className="stat">
            <div className="k">Träffchans 13 rätt</div>
            <div className="v">{fmtPct(sys.prob13, 2)}</div>
            <div className="n">
              1 på {Math.round(1 / sys.prob13).toLocaleString('sv-SE')} omgångar
              {sys !== base && ` (${fmtPct(sys.prob13 / base.prob13 - 1)} mot ${baseLabel})`}
            </div>
          </div>
          {payout !== null && (
            <div className="stat">
              <div className="k">Utdelning vid 13 rätt</div>
              <div className="v">≈ {Math.round(payout).toLocaleString('sv-SE')} kr</div>
              <div className="n">
                {sys !== base && basePayout
                  ? `×${(payout / basePayout).toFixed(1)} mot ${baseLabel}`
                  : 'uppskattad, utan extrapott'}
              </div>
            </div>
          )}
          <div className="stat">
            <div className="k">Förväntat antal rätt</div>
            <div className="v">{sys.expectedCorrect.toFixed(1)}</div>
            <div className="n">av 13, bästa raden</div>
          </div>
          <div className="stat">
            <div className="k">Garderingar</div>
            <div className="v">
              {sys.picks.filter((p) => p.signs.length === 1).length}/
              {sys.picks.filter((p) => p.signs.length === 2).length}/
              {sys.picks.filter((p) => p.signs.length === 3).length}
            </div>
            <div className="n">spik / halv / hel</div>
          </div>
          {correct !== null && (
            <div className="stat">
              <div className="k">Facit</div>
              <div className="v">{correct} rätt</div>
              <div className="n">av 13</div>
            </div>
          )}
        </div>
      </div>

      {view.rollover && (
        <div className="panel">
          <div className="notice">
            <div className="h">Rullpott: #{view.drawNumber - 1} fick ingen 13-rättare</div>
            Potten rullar över till den här omgången. I Stryktipset-arkivet har alla 14 sådana
            omgångar fått extrapott, och återbetalningen har i snitt varit ~82 % mot 65 % normalt.
            Det är det bästa läget att spela, men förväntad avkastning är fortfarande negativ.
          </div>
        </div>
      )}

      {moved.length > 0 && (
        <div className="panel">
          <h2>Streckrörelse sedan omgången öppnade</h2>
          <div className="notice">
            <div className="h">
              {moved.length} {moved.length === 1 ? 'match har' : 'matcher har'} rört sig ovanligt
              mycket
            </div>
            {moved.map(({ m, spiked }) => (
              <div key={m.eventNumber} className="num">
                match {m.eventNumber} · {m.home}–{m.away} · {m.move!.sign}
                {m.move!.deltaPp >= 0 ? '+' : ''}
                {m.move!.deltaPp.toFixed(0)} pp
                {Math.abs(m.move!.deltaPp) >= MOVE_STRONG_PP && ' · kraftig'}
                {spiked && ' · SPIKAD i systemet'}
              </div>
            ))}
            <div style={{ marginTop: 8, color: 'var(--muted)' }}>
              Stora rörelser betyder ofta ny information (laguppställning, skada). Värt att kolla
              innan spelstopp — särskilt de matcher systemet spikar.
            </div>
          </div>
        </div>
      )}

      <div className="panel">
        <h2>Värdetabell och systemförslag</h2>
        <p className="hint">
          {custom ? (
            <>
              Du har ändrat tipset. <Link href={href(null)}>Återställ förslaget</Link>
            </>
          ) : (
            'Klicka på 1, X eller 2 i systemkolumnen för att ändra tipset.'
          )}
        </p>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th className="l">#</th>
                <th className="l">Match</th>
                <th>Streck 1/X/2</th>
                <th>Marknad 1/X/2</th>
                <th>Värde 1/X/2</th>
                <th className="l">System</th>
                <th className="l">Noteringar</th>
              </tr>
            </thead>
            <tbody>
              {view.matches.map((m, mi) => {
                const pick = pickByNum.get(m.eventNumber)
                const tags: React.ReactNode[] = []
                for (const [sign, v, p] of [
                  ['1', m.value.one, m.model.one],
                  ['X', m.value.x, m.model.x],
                  ['2', m.value.two, m.model.two],
                ] as const) {
                  if (v >= 1.25) {
                    tags.push(
                      <span key={`u${sign}`} className="tag under">
                        {sign} understreckad{p >= 0.4 ? ' FAV' : ''}
                      </span>,
                    )
                  } else if (v <= 0.8) {
                    tags.push(
                      <span key={`o${sign}`} className="tag over">
                        {sign} överstreckad
                      </span>,
                    )
                  }
                }
                if (m.move) {
                  tags.push(
                    <span key="mv" className="tag move">
                      {m.move.sign}
                      {m.move.deltaPp >= 0 ? '+' : ''}
                      {m.move.deltaPp.toFixed(0)} pp
                    </span>,
                  )
                }
                return (
                  <tr key={m.eventNumber}>
                    <td className="l num">{m.eventNumber}</td>
                    <td className="l">
                      <span className="match">
                        {m.home}–{m.away}
                      </span>
                      {m.outcome && (
                        <span className="num" style={{ color: 'var(--muted)' }}>
                          {' '}
                          [{m.outcome}]
                        </span>
                      )}
                      {m.league && <span className="league">{m.league}</span>}
                    </td>
                    <td className="num">
                      {fmtPct(m.crowd.one)} {fmtPct(m.crowd.x)} {fmtPct(m.crowd.two)}
                    </td>
                    <td className="num">
                      {fmtPct(m.model.one)} {fmtPct(m.model.x)} {fmtPct(m.model.two)}
                    </td>
                    <td className="num">
                      <span className={vClass(m.value.one)}>{m.value.one.toFixed(2)}</span>{' '}
                      <span className={vClass(m.value.x)}>{m.value.x.toFixed(2)}</span>{' '}
                      <span className={vClass(m.value.two)}>{m.value.two.toFixed(2)}</span>
                    </td>
                    <td className="l">
                      <span className="picks">
                        {(['1', 'X', '2'] as const).map((s) => {
                          const on = pick?.signs.includes(s)
                          const hit = on && m.outcome === s
                          const cls = `pick${on ? (hit ? ' hit' : ' on') : ''}`
                          const to = toggleHref(mi, s)
                          return to ? (
                            <Link key={s} href={to} scroll={false} className={cls}>
                              {s}
                            </Link>
                          ) : (
                            <span key={s} className={cls}>
                              {s}
                            </span>
                          )
                        })}
                      </span>
                    </td>
                    <td className="l notes">{tags}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Egna system kan bli 1,6 M rader — för många att rendera. */}
        {sys.rows <= 5000 && (
          <details style={{ marginTop: 14 }}>
            <summary style={{ cursor: 'pointer', fontSize: 13, color: 'var(--muted)' }}>
              Visa alla {sys.rows} rader
            </summary>
            <div className="rows">
              {expandRows(sys.picks).map((r, i) => (
                <div key={i}>{r.join('')}</div>
              ))}
            </div>
          </details>
        )}
      </div>

      <div className="honesty">
        <b>Så här är systemet valt:</b>{' '}
        {mode === 'traff'
          ? 'garderingarna placeras så att sannolikheten att systemet innehåller den rätta raden maximeras, enligt marknadsodds. Alltså störst träffchans för budgeten.'
          : 'högst 10 % lägre träffchans än max, i utbyte mot mindre streckade tecken så att potten delas med färre om du träffar. Det gör förväntad avkastning mindre negativ, inte positiv.'}
        <br />
        <br />
        <b>Men:</b> utbetalningen är {fmtPct(BASE_PAYOUT_RATIO, 1)} av omsättningen (avdrag{' '}
        {fmtPct(1 - BASE_PAYOUT_RATIO, 1)}), och backtesten över 147 omgångar visade{' '}
        <b>ingen edge</b> i radurval — trimmad ROI −94 till −98 % vid alla testade trösklar.
        Förväntad avkastning är negativ oavsett hur systemet väljs. Detta är ett analysverktyg,
        inte ett vinstsystem. Spela belopp du är bekväm med att förlora.
      </div>
    </main>
  )
}
