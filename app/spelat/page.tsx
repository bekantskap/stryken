import Link from 'next/link'
import type { Route } from 'next'
import { loadPlayed } from '../../src/lib/played.ts'

export const dynamic = 'force-dynamic'

function kr(ore: number) {
  return `${Math.round(ore / 100).toLocaleString('sv-SE')} kr`
}

export default async function Page() {
  const played = await loadPlayed()
  const settled = played.filter((p) => p.outcome)
  const staked = settled.reduce((s, p) => s + p.costOre, 0)
  const won = settled.reduce((s, p) => s + p.outcome!.wonOre, 0)
  const pending = played.length - settled.length

  return (
    <main className="wrap">
      <header className="top">
        <div>
          <h1>Mina spel</h1>
          <div className="sub">Det du faktiskt har spelat, och vad det gav</div>
        </div>
        <div className="meta">
          <Link href="/">← Tillbaka till omgången</Link>
        </div>
      </header>

      <div className="panel">
        <div className="stats" style={{ marginTop: 0 }}>
          <div className="stat tip" tabIndex={0} data-tip="Summan av allt du spelat för i avgjorda omgångar.">
            <div className="k">Insatt</div>
            <div className="v">{kr(staked)}</div>
            <div className="n">
              {settled.length} avgjorda system{pending > 0 && `, ${pending} väntar på resultat`}
            </div>
          </div>
          <div className="stat tip" tabIndex={0} data-tip="Summan av alla vinster för 10, 11, 12 och 13 rätt.">
            <div className="k">Vunnet</div>
            <div className="v">{kr(won)}</div>
            <div className="n">alla vinstgrupper</div>
          </div>
          <div
            className="stat tip"
            tabIndex={0}
            data-tip="Vunnet minus insatt. Det här är din riktiga avkastning, inte verktygets uppskattning. Räkna med att den svänger kraftigt: en enda träff kan vända allt."
          >
            <div className="k">Resultat</div>
            <div className={`v ${won - staked >= 0 ? 'v-hi' : 'v-lo'}`}>
              {won - staked >= 0 ? '+' : '−'}
              {kr(Math.abs(won - staked))}
            </div>
            <div className="n">
              {staked > 0 ? `${Math.round((won / staked) * 100)} öre tillbaka per krona` : '—'}
            </div>
          </div>
        </div>
      </div>

      <div className="panel">
        <h2>Spelade system</h2>
        {played.length === 0 ? (
          <p className="empty">
            Inget sparat än. Tryck på &quot;Jag spelade det här&quot; under tabellen på omgångssidan när du har
            lämnat in ett tips.
          </p>
        ) : (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th className="l">Omgång</th>
                  <th>Rader</th>
                  <th>Insats</th>
                  <th>
                    <span className="tip" tabIndex={0} data-tip="Hur många rätt din bästa rad fick.">
                      Bästa rad
                    </span>
                  </th>
                  <th>
                    <span
                      className="tip tip-r"
                      tabIndex={0}
                      data-tip="Antal rader med 13, 12, 11 och 10 rätt. Det är de fyra grupperna som ger pengar."
                    >
                      13/12/11/10
                    </span>
                  </th>
                  <th>Vinst</th>
                </tr>
              </thead>
              <tbody>
                {played.map((p) => (
                  <tr key={p.id}>
                    <td className="l">
                      <Link href={`/?produkt=${p.product}&draw=${p.drawNumber}` as Route}>
                        {p.product === 'stryktipset' ? 'Stryktipset' : 'Europatipset'} #{p.drawNumber}
                      </Link>
                      <span className="league">{p.closeAt.toLocaleDateString('sv-SE')}</span>
                    </td>
                    <td className="num">{p.rows}</td>
                    <td className="num">{kr(p.costOre)}</td>
                    {p.outcome ? (
                      <>
                        <td className="num">{p.outcome.best} rätt</td>
                        <td className="num">
                          {p.outcome.rowsPerTier[13]}/{p.outcome.rowsPerTier[12]}/{p.outcome.rowsPerTier[11]}/
                          {p.outcome.rowsPerTier[10]}
                        </td>
                        <td className={`num ${p.outcome.wonOre > 0 ? 'v-hi' : ''}`}>{kr(p.outcome.wonOre)}</td>
                      </>
                    ) : (
                      <td className="l" colSpan={3} style={{ color: 'var(--muted)' }}>
                        väntar på resultat
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="honesty">
        <b>Varför logga?</b> Verktygets siffror är uppskattningar. Här ser du vad som faktiskt hände med
        dina pengar. Räkna med att det tar många omgångar innan resultatet säger något: de flesta
        omgångar ger ingenting, och en enstaka träff kan ge mer än allt du satt in.
      </div>
    </main>
  )
}
