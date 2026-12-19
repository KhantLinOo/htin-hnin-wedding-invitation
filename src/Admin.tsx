import { useEffect, useState } from 'react'
import { ArrowLeft, LogOut, RefreshCw } from 'lucide-react'
import './admin.css'
import { firebaseGoogleSignIn, firebaseReady, loadRsvps } from './services/firebaseRsvp'

type Rsvp = { name: string; email: string; phone: string; guests: string; attendance: string; meal: string; message: string; submittedAt: string }
type GoogleCredential = { credential: string }
type GoogleIdentity = {
  accounts: {
    id: {
      initialize: (options: { client_id: string; callback: (credential: GoogleCredential) => void }) => void
      renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void
    }
  }
}
declare global {
  interface Window { google?: GoogleIdentity }
}

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
const googleScript = 'https://accounts.google.com/gsi/client'

export default function Admin() {
  const [token, setToken] = useState('')
  const [rows, setRows] = useState<Rsvp[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function load(credential: string) {
    setBusy(true); setError('')
    try {
      const firebaseToken = await firebaseGoogleSignIn(credential)
      const result = await loadRsvps(firebaseToken)
      setRows(result); setToken(firebaseToken)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load responses.') }
    finally { setBusy(false) }
  }

  async function refresh() {
    if (!token) return
    setBusy(true); setError('')
    try { setRows(await loadRsvps(token)) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load responses.') }
    finally { setBusy(false) }
  }

  useEffect(() => {
    if (!clientId) return
    let cancelled = false
    const mount = () => {
      if (cancelled || !window.google || !document.getElementById('google-sign-in')) return
      window.google.accounts.id.initialize({ client_id: clientId, callback: ({ credential }) => void load(credential) })
      window.google.accounts.id.renderButton(document.getElementById('google-sign-in')!, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', width: 260 })
    }
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${googleScript}"]`)
    if (existing) { existing.addEventListener('load', mount); mount() }
    else { const script = document.createElement('script'); script.src = googleScript; script.async = true; script.onload = mount; document.head.appendChild(script) }
    return () => { cancelled = true }
  }, [])

  return <main className="admin-page">
    <header className="admin-top"><a href="./" aria-label="Return to invitation"><ArrowLeft size={17}/> Invitation</a><span>H ♥ H <small>RESPONSE BOOK</small></span>{token && <button onClick={() => { setToken(''); setRows([]) }}><LogOut size={16}/> Sign out</button>}</header>
    <section className="admin-content"><p className="admin-kicker">APRIL 24, 2027 · MAWLAMYINE</p><h1>Guest responses</h1><p className="admin-intro">A private view of the people who will celebrate with you.</p>
      {!token ? <div className="admin-signin"><p>Sign in with the Google account authorized for this invitation.</p><div id="google-sign-in"/>{(!clientId || !firebaseReady) && <p className="admin-error">Firebase is not configured. Set <code>VITE_FIREBASE_API_KEY</code>, <code>VITE_FIREBASE_PROJECT_ID</code>, and <code>VITE_GOOGLE_CLIENT_ID</code>.</p>}</div> : <div className="admin-list"><div className="admin-list-head"><h2>{rows.length} {rows.length === 1 ? 'reply' : 'replies'}</h2><button disabled={busy} onClick={() => void refresh()}><RefreshCw size={15}/> Refresh</button></div>{busy ? <p className="admin-empty">Loading replies…</p> : rows.length === 0 ? <p className="admin-empty">No guest responses yet.</p> : <div className="admin-table-wrap"><table><thead><tr><th>Guest</th><th>Response</th><th>Guests</th><th>Meal</th><th>Contact</th><th>Message</th></tr></thead><tbody>{rows.map((row, i) => <tr key={`${row.submittedAt}-${i}`}><td data-label="Guest"><strong>{row.name}</strong><small>{row.submittedAt}</small></td><td data-label="Response"><span className={`admin-status ${row.attendance === 'accept' ? 'yes' : 'no'}`}>{row.attendance === 'accept' ? 'Attending' : 'Unable to attend'}</span></td><td data-label="Guests">{row.guests}</td><td data-label="Meal">{row.meal || '—'}</td><td data-label="Contact">{row.email || row.phone || '—'}</td><td data-label="Message">{row.message || '—'}</td></tr>)}</tbody></table></div>}</div>}
      {error && <p className="admin-error" role="alert">{error}</p>}
    </section>
  </main>
}
