import { Linkify } from './Bits'

/** Negritas (**así**) y enlaces dentro de una línea */
function Inline({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/g)
  return <>{parts.map((p, i) => (i % 2 ? <b key={i}><Linkify text={p} /></b> : <Linkify key={i} text={p} />))}</>
}

type Block =
  | { t: 'p' | 'h' | 'quote' | 'note'; text: string }
  | { t: 'ul' | 'ol'; items: string[] }
  | { t: 'check'; items: { text: string; on: boolean; line: number }[] }
  | { t: 'table'; rows: string[][] }
  | { t: 'code'; text: string }

function parse(src: string): Block[] {
  const lines = src.split('\n')
  const out: Block[] = []
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    const l = raw.trim()
    if (!l) continue
    if (l.startsWith('```')) {
      const buf: string[] = []
      for (i++; i < lines.length && !lines[i].trim().startsWith('```'); i++) buf.push(lines[i])
      out.push({ t: 'code', text: buf.join('\n') })
      continue
    }
    const last = out[out.length - 1]
    const chk = l.match(/^\[( |x|X)\]\s+(.*)$/)
    if (chk) {
      const item = { text: chk[2], on: chk[1] !== ' ', line: i }
      if (last?.t === 'check') last.items.push(item); else out.push({ t: 'check', items: [item] })
    } else if (l.startsWith('- ')) {
      if (last?.t === 'ul') last.items.push(l.slice(2)); else out.push({ t: 'ul', items: [l.slice(2)] })
    } else if (/^\d+\.\s/.test(l)) {
      const txt = l.replace(/^\d+\.\s/, '')
      if (last?.t === 'ol') last.items.push(txt); else out.push({ t: 'ol', items: [txt] })
    } else if (l.startsWith('|')) {
      const cells = l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
      if (cells.every((c) => /^-+$/.test(c))) continue
      if (last?.t === 'table') last.rows.push(cells); else out.push({ t: 'table', rows: [cells] })
    } else if (l.startsWith('### ')) out.push({ t: 'h', text: l.slice(4) })
    else if (l.startsWith('> ')) out.push({ t: 'quote', text: l.slice(2) })
    else if (l.startsWith('* ')) out.push({ t: 'note', text: l.slice(2) })
    else out.push({ t: 'p', text: l })
  }
  return out
}

/** Texto con un poco de formato: ###, -, 1., >, [ ], tablas con |, ``` y **negrita** */
export function Md({ text, onToggle }: { text: string; onToggle?: (line: number) => void }) {
  return (
    <div className="md">
      {parse(text).map((b, i) => {
        switch (b.t) {
          case 'h': return <h4 key={i}><Inline text={b.text} /></h4>
          case 'quote': return <blockquote key={i}><Inline text={b.text} /></blockquote>
          case 'note': return <p key={i} className="muted small"><Inline text={b.text} /></p>
          case 'ul': return <ul key={i}>{b.items.map((t, j) => <li key={j}><Inline text={t} /></li>)}</ul>
          case 'ol': return <ol key={i}>{b.items.map((t, j) => <li key={j}><Inline text={t} /></li>)}</ol>
          case 'code': return <pre key={i}>{b.text}</pre>
          case 'check': return (
            <div key={i} className="md-check">
              {b.items.map((c) => (
                <button key={c.line} type="button" className={`md-check-row${c.on ? ' on' : ''}`} onClick={() => onToggle?.(c.line)} disabled={!onToggle}>
                  <span className="mini-box">{c.on ? '✓' : ''}</span><span><Inline text={c.text} /></span>
                </button>
              ))}
            </div>
          )
          case 'table': return (
            <div key={i} className="md-table"><table>
              <thead><tr>{b.rows[0].map((c, j) => <th key={j}><Inline text={c} /></th>)}</tr></thead>
              <tbody>{b.rows.slice(1).map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}><Inline text={c} /></td>)}</tr>)}</tbody>
            </table></div>
          )
          default: return <p key={i}><Inline text={b.text} /></p>
        }
      })}
    </div>
  )
}

/** Marca o desmarca la casilla de la línea `line` */
export function toggleLine(text: string, line: number) {
  const ls = text.split('\n')
  ls[line] = ls[line].replace(/^(\s*)\[( |x|X)\]/, (_, s, c) => `${s}[${c === ' ' ? 'x' : ' '}]`)
  return ls.join('\n')
}
