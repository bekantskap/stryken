import type { NextRequest } from 'next/server'
import { loadDrawView, customSystem } from '../../src/lib/draw-view.ts'
import { parseSigns, expandRows, MAX_FILE_ROWS } from '../../src/lib/system.ts'

/**
 * Systemet som textfil för Svenska Spels uppladdning av externa system
 * (Stryktipset → Externa → Ladda upp fil).
 *
 * Formatet är inte officiellt dokumenterat publikt: produktnamn på första
 * raden, sedan en enkelrad per rad som "E,1,X,2,…", CRLF. Bekräftat av flera
 * oberoende källor, inte av Svenska Spel självt.
 */

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const product = sp.get('produkt') ?? ''
  const drawNumber = Number(sp.get('draw'))
  const view = drawNumber ? await loadDrawView(product, drawNumber) : null
  if (!view || view.drawNumber !== drawNumber) return new Response('Omgången hittades inte.', { status: 404 })

  const signs = parseSigns(sp.get('val'), view.matches.length)
  if (!signs || view.matches.length !== 13) return new Response('Ogiltigt tips.', { status: 400 })
  const sys = customSystem(view, signs)
  if (sys.rows > MAX_FILE_ROWS) {
    return new Response(`För många rader (${sys.rows}). Svenska Spel tar högst ${MAX_FILE_ROWS} per fil.`, {
      status: 400,
    })
  }

  const label = product.charAt(0).toUpperCase() + product.slice(1)
  const body = [label, ...expandRows(sys.picks).map((r) => `E,${r.join(',')}`)].join('\r\n') + '\r\n'
  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'content-disposition': `attachment; filename="${product}-${drawNumber}-${sys.rows}rader.txt"`,
    },
  })
}
