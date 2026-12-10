import Link from 'next/link'
import {
  loadLineMovement,
  MIN_MATCHES,
  SIGNAL_PP,
  type StrategyResult,
} from '../../src/lib/line-movement.ts'

export const dynamic = 'force-dynamic'

function fmt(v: number): string {
  return `${v >= 0 ? '+' : ''}${(v * 100).toFixed(2)} %`
}

/**
 * Färg på verdict. "signifikant positiv" är den ENDA som får grön färg.
 */
function verdictClass(v: StrategyResult['verdict']): string {
  if (v === 'signifikant positiv') return 'tag under'
  if (v === 'signifikant negativ') return 'tag over'
  return 'tag neutral'
}

/**
 * Färg på ROI-siffran.
 *
 * VIKTIGT: en ROI som inte är statistiskt säkerställd får ALDRIG grön färg.
 * "Följ rörelsen +18,94 %" med n=17 och 5-percentil −32,6 % är brus, men
 * grön text drar blicken och läses som ett fynd — vilket är exakt den
 * felläsning hela sidan finns för att förhindra.
 */
function roiClass(s: StrategyResult): string {
  if (s.verdict === 'signifikant positiv') return 'v-hi'
  if (s.verdict === 'signifikant negativ') return 'v-lo'
  return 'v-mid'
}

export default async function Page() {
  const r = await loadLineMovement()
  const pct = Math.min(100, (r.usableMatches / MIN_MATCHES) * 100)

  return (
    <main className="wrap">
      <header className="top">
        <div>
          <h1>Linjerörelse</h1>
          <div className="sub">
            Går det att tjäna pengar på att följa hur oddsen ändras fram till matchstart?
          </div>
        </div>
        <div className="meta">
          <Link href="/">← Tillbaka till omgången</Link>
        </div>
      </header>

      <div className="panel">
        <h2>Datainsamling</h2>

        <div className="progress">
          <div className="progress-bar" style={{ width: `${pct}%` }} />
        </div>
        <div className="progress-label">
          <b>{r.usableMatches}</b> av {MIN_MATCHES} matcher som behövs för en säker slutsats
          {!r.ready && (
            <>
              {' '}
              — ungefär <b>{r.weeksRemaining} veckor</b> kvar vid nuvarande takt
            </>
          )}
        </div>

        <div className="stats">
          <div className="stat">
            <div className="k">Matcher med resultat</div>
            <div className="v">{r.totalMatches}</div>
            <div className="n">där vi har sparat oddsen löpande</div>
          </div>
          <div className="stat">
            <div className="k">Går att mäta</div>
            <div className="v">{r.usableMatches}</div>
            <div className="n">oddsen hämtade minst två gånger</div>
          </div>
          <div className="stat">
            <div className="k">Mätperiod</div>
            <div className="v">
              {r.spanFromHours.toFixed(0)}→{r.spanToHours.toFixed(0)} h
            </div>
            <div className="n">timmar före spelstopp</div>
          </div>
          <div className="stat">
            <div className="k">Typisk ändring</div>
            <div className="v">{r.medianMovePp.toFixed(2)} pp</div>
            <div className="n">procentenheter i oddsens chans</div>
          </div>
        </div>
      </div>

      {!r.ready && (
        <div className="panel">
          <div className="notice">
            <div className="h">För tidigt för slutsatser</div>
            Siffrorna nedan är <b>brus</b> vid detta urval och ska inte läsas som resultat. Svenska Spel
            raderar oddshistoriken när en omgång är klar, så bara omgångar vi själva har sparat
            under veckan räknas. Det blir ungefär 40 matcher till i veckan.
            <div style={{ marginTop: 8, color: 'var(--muted)' }}>
              Sidan uppdaterar sig själv. Kom tillbaka när mätaren är full.
            </div>
          </div>
        </div>
      )}

      <div className="panel">
        <h2>
          Strategier (räknas som ändring när chansen flyttat minst {String(SIGNAL_PP).replace(".", ",")} procentenheter)
        </h2>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th className="l">Strategi</th>
                <th><span className="tip" tabIndex={0} data-tip="Hur många spel strategin hade gjort.">Antal spel</span></th>
                <th><span className="tip" tabIndex={0} data-tip="Vinst eller förlust per insatt krona i snitt. −5 % betyder att man i snitt fick tillbaka 95 öre per krona.">Avkastning</span></th>
                <th><span className="tip" tabIndex={0} data-tip="Det sämsta resultatet som är rimligt med så här mycket data (5:e percentilen). Är även detta positivt är fyndet troligen äkta. Är det negativt kan plusset vara ren tur.">Sämsta rimliga</span></th>
                <th><span className="tip tip-r" tabIndex={0} data-tip="Det bästa resultatet som är rimligt med så här mycket data (95:e percentilen).">Bästa rimliga</span></th>
                <th className="l"><span className="tip tip-r" tabIndex={0} data-tip="Signifikant = skillnaden är så stor att den knappast är slump. Ej signifikant = kan vara slump. För få = för lite data för att säga något.">Bedömning</span></th>
              </tr>
            </thead>
            <tbody>
              {r.strategies.map((s) => (
                <tr key={s.name} style={{ opacity: r.ready ? 1 : 0.55 }}>
                  <td className="l match">{s.name}</td>
                  <td className="num">{s.n || '—'}</td>
                  <td className="num">
                    <span className={roiClass(s)}>{s.n ? fmt(s.roi) : '—'}</span>
                  </td>
                  <td className="num">{s.n ? fmt(s.p5) : '—'}</td>
                  <td className="num">{s.n ? fmt(s.p95) : '—'}</td>
                  <td className="l">
                    {s.n > 0 && <span className={verdictClass(s.verdict)}>{s.verdict}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {r.byTiming.length > 0 && (
          <>
            <h2 style={{ marginTop: 22 }}>Följ ändringen, uppdelat på hur nära matchstart</h2>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th className="l">Senaste mätning</th>
                    <th><span className="tip" tabIndex={0} data-tip="Hur många spel strategin hade gjort.">Antal spel</span></th>
                    <th><span className="tip" tabIndex={0} data-tip="Vinst eller förlust per insatt krona i snitt. −5 % betyder att man i snitt fick tillbaka 95 öre per krona.">Avkastning</span></th>
                    <th><span className="tip tip-r" tabIndex={0} data-tip="Det sämsta resultatet som är rimligt med så här mycket data (5:e percentilen). Är även detta positivt är fyndet troligen äkta. Är det negativt kan plusset vara ren tur.">Sämsta rimliga</span></th>
                    <th className="l"><span className="tip tip-r" tabIndex={0} data-tip="Signifikant = skillnaden är så stor att den knappast är slump. Ej signifikant = kan vara slump. För få = för lite data för att säga något.">Bedömning</span></th>
                  </tr>
                </thead>
                <tbody>
                  {r.byTiming.map((s) => (
                    <tr key={s.name}>
                      <td className="l match">{s.name}</td>
                      <td className="num">{s.n || '—'}</td>
                      <td className="num">
                        <span className={roiClass(s)}>{s.n ? fmt(s.roi) : '—'}</span>
                      </td>
                      <td className="num">{s.n ? fmt(s.p5) : '—'}</td>
                      <td className="l">
                        {s.n > 0 && <span className={verdictClass(s.verdict)}>{s.verdict}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="honesty">
        <b>Hur du läser tabellen:</b> "Spela alla tecken" är jämförelsen. Den ska landa runt −5 %,
        vilket är vad spelbolaget tar i marginal. Gör den inte det är något fel i beräkningen.
        <br />
        <br />
        En strategi räknas bara som ett verkligt fynd om även <b>det sämsta rimliga utfallet</b> är
        positivt. Ett plus i snitt med ett negativt sämsta utfall kan lika gärna vara tur. Projektet
        har redan haft fyra fynd som såg lovande ut men visade sig vara slump, därav den hårda
        regeln.
      </div>
    </main>
  )
}
