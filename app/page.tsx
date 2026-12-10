import { loadDrawView, systemFor, customSystem, payoutIfHitKr, listDraws } from '../src/lib/draw-view.ts'
import {
  validSystemSizes,
  expandRows,
  parseSigns,
  formatSigns,
  MAX_FILE_ROWS,
  MOVE_STRONG_PP,
  type Mode,
  type Sign,
} from '../src/lib/system.ts'
import { BASE_PAYOUT_RATIO } from '../src/lib/payout.ts'
import Link from 'next/link'
import type { Route } from 'next'
import { Controls } from './controls.tsx'
import { PlayLog } from './play-log.tsx'

export const dynamic = 'force-dynamic'

const PRODUCTS = [
  { value: 'stryktipset', label: 'Stryktipset' },
  { value: 'europatipset', label: 'Europatipset' },
] as const
const SIZES = validSystemSizes(1200).filter((n) => n >= 8)

function fmtPct(v: number, digits = 0) {
  return `${(v * 100).toFixed(digits)} %`
}

/**
 * Förklaring vid mouse-over. Fokuserbar, så den även visas vid tap på mobil
 * och med tangentbord. `cls` = elementets egna klasser.
 */
function tip(text: string, cls = '') {
  return { className: `${cls} tip`.trim(), 'data-tip': text, tabIndex: 0 }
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
  const custom = parseSigns(sp.val, view.matches.length)
  const sys = custom ? customSystem(view, custom) : suggested
  // Jämförelsen är hela poängen: visa vad ändringen eller utdelningsläget kostar.
  const base = custom ? suggested : mode === 'utdelning' ? systemFor(view, targetRows) : sys
  const baseLabel = custom ? 'förslaget' : 'störst chans'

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
  const playedVal = formatSigns(sys.picks.map((p) => p.signs))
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
      ? 'favoriterna är säkra'
      : view.avgFavourite < 0.45
        ? 'öppen, skrällvänlig'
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
            <span
              {...tip(
                'Hur mycket alla har spelat för totalt i den här omgången. Vinstpotten är en fast andel av det, så mer insatt = större vinster.',
                'tip-r',
              )}
            >
              Insatt totalt <b>{view.netSaleKr.toLocaleString('sv-SE')} kr</b>
            </span>
          )}
          <span
            {...tip(
              `Hur säkra favoriterna är i snitt enligt oddsen (${fmtPct(view.avgFavourite)} chans). Över 52 % = favoriterna är säkra och många får 13 rätt, så vinsterna blir små. Under 45 % = fler skrällar väntas, färre träffar och större vinster.`,
              'tip-r',
            )}
          >
            Omgångens typ <b>{character}</b>
          </span>
          <span
            {...tip(
              'Hur många gånger verktyget har hämtat streck och odds för omgången. Fler mätningar = bättre koll på hur folket ändrar sig fram till spelstopp.',
              'tip-r',
            )}
          >
            Mätningar <b>{view.snapshotCount}</b>
          </span>
          <span className="nav">
            <Link href="/spelat">Mina spel →</Link>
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
          <div
            {...tip(
              'Ett system är många rader på samma kupong. Varje rad är en egen gissning på alla 13 matcher och kostar 1 kr.',
              'stat',
            )}
          >
            <div className="k">Ditt system</div>
            <div className="v">{sys.rows} rader</div>
            <div className="n">
              kostar {(sys.costOre / 100).toLocaleString('sv-SE')} kr
              {sys.rows < targetRows && ` (valde ${targetRows})`}
            </div>
          </div>
          <div
            {...tip(
              `Chansen att någon av dina rader får alla 13 matcher rätt, räknat från spelbolagens odds. ${fmtPct(sys.prob13, 2)} betyder att du i snitt träffar en gång på ${Math.round(1 / sys.prob13).toLocaleString('sv-SE')} omgångar.`,
              'stat',
            )}
          >
            <div className="k">Chans till 13 rätt</div>
            <div className="v">{fmtPct(sys.prob13, 2)}</div>
            <div className="n">
              1 gång på {Math.round(1 / sys.prob13).toLocaleString('sv-SE')} omgångar
              {sys !== base && ` (${fmtPct(sys.prob13 / base.prob13 - 1)} jämfört med ${baseLabel})`}
            </div>
          </div>
          {payout !== null && (
            <div
              {...tip(
                'Ungefär vad du vinner om du får 13 rätt. Potten delas mellan alla som har rätt rad, så ju färre som spelat som du, desto mer får du. Eventuell extrapott är inte medräknad.',
                'stat',
              )}
            >
              <div className="k">Vinst vid 13 rätt</div>
              <div className="v">≈ {Math.round(payout).toLocaleString('sv-SE')} kr</div>
              <div className="n">
                {sys !== base && basePayout
                  ? `×${(payout / basePayout).toFixed(1)} jämfört med ${baseLabel}`
                  : 'uppskattning, utan extrapott'}
              </div>
            </div>
          )}
          <div
            {...tip(
              'Hur många matcher din bästa rad får rätt i genomsnitt. Det mesta av vinstpengarna går till 10, 11 och 12 rätt, så det här säger hur nära du brukar komma.',
              'stat',
            )}
          >
            <div className="k">Väntat antal rätt</div>
            <div className="v">{sys.expectedCorrect.toFixed(1)}</div>
            <div className="n">av 13, bästa raden</div>
          </div>
          <div
            {...tip(
              'Spik = ett tecken (du satsar på ett utfall). Halvgardering = två tecken. Helgardering = alla tre, då kan matchen inte gå fel. Varje gardering fördubblar eller tredubblar antalet rader.',
              'stat',
            )}
          >
            <div className="k">Spik / halv / hel</div>
            <div className="v">
              {sys.picks.filter((p) => p.signs.length === 1).length}/
              {sys.picks.filter((p) => p.signs.length === 2).length}/
              {sys.picks.filter((p) => p.signs.length === 3).length}
            </div>
            <div className="n">antal matcher av varje sort</div>
          </div>
          {correct !== null && (
            <div {...tip('Hur många rätt systemets bästa rad fick när matcherna var spelade.', 'stat')}>
              <div className="k">Resultat</div>
              <div className="v">{correct} rätt</div>
              <div className="n">av 13</div>
            </div>
          )}
        </div>
      </div>

      {view.rollover && (
        <div className="panel">
          <div className="notice">
            <div className="h">Rullpott: ingen fick 13 rätt i förra omgången (#{view.drawNumber - 1})</div>
            Pengarna som ingen vann läggs på den här omgångens pott. Alla 14 gånger det hänt i
            Stryktipset sedan 2021 har vinnarna delat på extra pengar: i snitt gick ~82 öre per
            insatt krona tillbaka som vinster, mot ~65 öre en vanlig omgång. Det är det bästa läget
            att spela, men i snitt förlorar man fortfarande pengar.
          </div>
        </div>
      )}

      {moved.length > 0 && (
        <div className="panel">
          <h2>Där folket har ändrat sig</h2>
          <div className="notice">
            <div className="h">
              {moved.length} {moved.length === 1 ? 'match' : 'matcher'} där folkets spel har
              svängt kraftigt det senaste dygnet eller två
            </div>
            {moved.map(({ m, spiked }) => (
              <div key={m.eventNumber} className="num">
                match {m.eventNumber} · {m.home}–{m.away} · {m.move!.deltaPp >= 0 ? 'fler' : 'färre'}{' '}
                spelar {m.move!.sign} ({m.move!.deltaPp >= 0 ? '+' : ''}
                {m.move!.deltaPp.toFixed(0)} procentenheter)
                {Math.abs(m.move!.deltaPp) >= MOVE_STRONG_PP && ' · mycket stor svängning'}
                {spiked && ' · ditt system har bara ett tecken här'}
              </div>
            ))}
            <div style={{ marginTop: 8, color: 'var(--muted)' }}>
              När många ändrar sig brukar det finnas en anledning, till exempel en skada eller en
              oväntad laguppställning. Kolla nyheterna om matchen före spelstopp, särskilt där ditt
              system bara har ett tecken (en spik) och inte tål en skräll.
            </div>
          </div>
        </div>
      )}

      <div className="panel">
        <h2>Matcherna och ditt system</h2>
        <p className="hint">
          {custom ? (
            <>
              Du har ändrat tipset. <Link href={href(null)}>Återställ förslaget</Link>
            </>
          ) : (
            'Klicka på 1, X eller 2 i kolumnen "Ditt tips" för att ändra. Håll musen över rubriker och noteringar för förklaringar.'
          )}
        </p>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th className="l">#</th>
                <th className="l">Match</th>
                <th>
                  <span
                    {...tip(
                      'Hur stor andel av alla spelare som har valt 1 (hemmaseger), X (oavgjort) eller 2 (bortaseger). Kallas "streck".',
                    )}
                  >
                    Folket 1/X/2
                  </span>
                </th>
                <th>
                  <span
                    {...tip(
                      'Chansen för 1, X och 2 enligt spelbolagens odds, med deras marginal borträknad. Det är den bästa uppskattning som finns av vad som faktiskt kommer hända.',
                    )}
                  >
                    Oddsen 1/X/2
                  </span>
                </th>
                <th>
                  <span
                    {...tip(
                      'Oddsens chans delat med folkets andel. Grönt (över 1,15) = folket har spelat tecknet för lite: går det in delar du potten med färre. Rött (under 0,87) = folket har spelat det för mycket. Högt värde betyder bättre betalt, inte att tecknet är troligare.',
                    )}
                  >
                    Värde 1/X/2
                  </span>
                </th>
                <th className="l">
                  <span
                    {...tip(
                      'Tecknen ditt system spelar på varje match. Ett tecken = spik, två = halvgardering, tre = helgardering. Klicka för att lägga till eller ta bort.',
                      'tip-r',
                    )}
                  >
                    Ditt tips
                  </span>
                </th>
                <th className="l">
                  <span
                    {...tip(
                      'Saker som sticker ut i matchen. Håll musen över en notering för att se vad den betyder.',
                      'tip-r',
                    )}
                  >
                    Noteringar
                  </span>
                </th>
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
                  const crowdP = sign === '1' ? m.crowd.one : sign === 'X' ? m.crowd.x : m.crowd.two
                  const facts = `Oddsen ger ${sign} ${fmtPct(p)} chans, men bara ${fmtPct(crowdP)} av folket har spelat det`
                  if (v >= 1.25) {
                    tags.push(
                      <span
                        key={`u${sign}`}
                        {...tip(
                          `Understreckad: folket har spelat ${sign} för lite. ${facts}. Går ${sign} in delar du potten med färre, så vinsten blir större.` +
                            (p >= 0.4
                              ? ` FAV = ${sign} är dessutom favorit (minst 40 % chans), alltså både troligt och dåligt spelat. Det är de mest intressanta fallen.`
                              : ''),
                          'tag under tip-r',
                        )}
                      >
                        {sign} understreckad{p >= 0.4 ? ' FAV' : ''}
                      </span>,
                    )
                  } else if (v <= 0.8) {
                    tags.push(
                      <span
                        key={`o${sign}`}
                        {...tip(
                          `Överstreckad: folket har spelat ${sign} för mycket. Oddsen ger ${sign} ${fmtPct(p)} chans, men ${fmtPct(crowdP)} av folket har spelat det. Går ${sign} in delar du potten med många, så vinsten blir mindre.`,
                          'tag over tip-r',
                        )}
                      >
                        {sign} överstreckad
                      </span>,
                    )
                  }
                }
                if (m.move) {
                  const up = m.move.deltaPp >= 0
                  tags.push(
                    <span
                      key="mv"
                      {...tip(
                        `Svängning: andelen av folket som spelar ${m.move.sign} har ${up ? 'ökat' : 'minskat'} med ${Math.abs(m.move.deltaPp).toFixed(0)} procentenheter sedan ungefär en tiondel av pengarna var insatta, oftast 1–2 dygn före spelstopp. Det kan betyda ny information, till exempel en skada. Kolla nyheterna om matchen.`,
                        'tag move tip-r',
                      )}
                    >
                      {m.move.sign} {up ? '+' : '−'}
                      {Math.abs(m.move.deltaPp).toFixed(0)} pp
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

        <div className="legend">
          <span>
            <span className="pick on">1</span>med i ditt tips
          </span>
          {view.settled && (
            <span>
              <span className="pick hit">1</span>med och rätt
            </span>
          )}
          <span>[1] efter matchen = slutresultat</span>
          <span>pp = procentenheter</span>
          <span>
            <span className="v-hi">grönt värde</span> = för lite spelat ·{' '}
            <span className="v-lo">rött</span> = för mycket spelat
          </span>
        </div>

        {view.matches.length === 13 && (
          <div className="actions">
            {sys.rows <= MAX_FILE_ROWS && (
              <a
                className="button tip"
                tabIndex={0}
                href={`/spelfil?${new URLSearchParams({ produkt: product, draw: String(view.drawNumber), val: playedVal })}`}
                download
                data-tip="Laddar ner tipset som textfil. Ladda upp den på svenskaspel.se under Stryktipset → Externa → Ladda upp fil, så slipper du fylla i kupongen för hand. Kontrollera raderna innan du betalar."
              >
                Ladda ner spelfil
              </a>
            )}
            <PlayLog product={product} drawNumber={view.drawNumber} val={playedVal} />
          </div>
        )}

        {/* Egna system kan bli 1,6 M rader — för många att rendera. */}
        {sys.rows <= 5000 && (
          <details style={{ marginTop: 14 }}>
            <summary style={{ cursor: 'pointer', fontSize: 13, color: 'var(--muted)' }}>
              Visa alla {sys.rows} rader som systemet består av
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
        <b>Så här har ditt system valts:</b>{' '}
        {mode === 'traff'
          ? 'garderingarna läggs där de gör mest nytta enligt spelbolagens odds, så att du får så stor chans som möjligt till 13 rätt för pengarna.'
          : 'systemet byter ut tecken som många spelat mot tecken som få spelat, så att du delar potten med färre om du vinner. Chansen att träffa blir högst 10 % lägre än med "Störst chans".'}
        <br />
        <br />
        <b>Det viktiga att veta:</b> av varje krona som spelas betalar Svenska Spel tillbaka ungefär{' '}
        {Math.round(BASE_PAYOUT_RATIO * 100)} öre som vinster, lite mer när det finns extrapott.
        Resten behåller de. Vi har testat att välja rader smartare på 147 gamla omgångar, och inget
        sätt gav vinst i längden. Verktyget hjälper dig spela klokare, men i snitt förlorar man
        fortfarande pengar. Spela bara för belopp du är beredd att förlora.
      </div>
    </main>
  )
}
