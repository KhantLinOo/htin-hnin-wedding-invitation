import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, Check, KeyRound, LogOut, RefreshCw, UserPlus, UserRoundX } from 'lucide-react'
import './admin.css'
import { createCoupleAccount, firebaseGoogleSignIn, firebaseReady, listCoupleAccounts, loadRsvps, setCoupleAccountApproval, signInCouple, updateAccountPassword } from './services/firebaseRsvp'

type Rsvp = { name: string; email: string; phone: string; guests: string; attendance: string; meal: string; message: string; submittedAt: string }
type CoupleAccount = { id: string; username: string; approved: boolean }
type GoogleCredential = { credential: string }
type GoogleIdentity = {
  accounts: {
    id: {
      initialize: (options: { client_id: string; callback: (credential: GoogleCredential) => void }) => void
      renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void
    }
  }
}
declare global { interface Window { google?: GoogleIdentity } }

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
const googleScript = 'https://accounts.google.com/gsi/client'
const validUsername = /^[a-z0-9._-]{3,32}$/

export default function Admin() {
  const [token, setToken] = useState('')
  const [role, setRole] = useState<'admin' | 'couple' | ''>('')
  const [rows, setRows] = useState<Rsvp[]>([])
  const [members, setMembers] = useState<CoupleAccount[]>([])
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [coupleUsername, setCoupleUsername] = useState('')
  const [couplePassword, setCouplePassword] = useState('')
  const [nextPassword, setNextPassword] = useState('')
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function loadGoogleAdmin(credential: string) {
    setBusy(true); setError(''); setSuccess('')
    try {
      const firebaseToken = await firebaseGoogleSignIn(credential)
      const [guestRows, coupleMembers] = await Promise.all([loadRsvps(firebaseToken), listCoupleAccounts(firebaseToken)])
      setRows(guestRows); setMembers(coupleMembers); setToken(firebaseToken); setRole('admin')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load responses.') }
    finally { setBusy(false) }
  }

  async function loginCouple(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setSuccess('')
    try {
      const firebaseToken = await signInCouple(coupleUsername, couplePassword)
      const guestRows = await loadRsvps(firebaseToken)
      setRows(guestRows); setToken(firebaseToken); setRole('couple')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign-in failed. Check your username and password.') }
    finally { setBusy(false) }
  }

  async function addCouple(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setSuccess('')
    const name = username.trim().toLowerCase()
    if (!validUsername.test(name)) { setError('Use 3–32 lowercase letters, numbers, dots, underscores, or hyphens for the username.'); return }
    if (password.length < 12) { setError('Use a temporary password with at least 12 characters.'); return }
    setBusy(true)
    try {
      await createCoupleAccount(token, name, password)
      setMembers(await listCoupleAccounts(token)); setUsername(''); setPassword('')
      setSuccess(`Couple account “${name}” was approved. Share its username and temporary password privately; the couple can change the password after signing in.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message.replace('EMAIL_EXISTS', 'That username is already in use.') : 'Could not create couple account.') }
    finally { setBusy(false) }
  }

  async function toggleApproval(member: CoupleAccount) {
    setBusy(true); setError(''); setSuccess('')
    try {
      await setCoupleAccountApproval(token, member.id, !member.approved)
      setMembers(await listCoupleAccounts(token))
      setSuccess(`Access ${member.approved ? 'revoked from' : 'approved for'} “${member.username}”.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update couple account.') }
    finally { setBusy(false) }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setSuccess('')
    if (nextPassword.length < 12) { setBusy(false); setError('Choose a password with at least 12 characters.'); return }
    try { await updateAccountPassword(token, nextPassword); setNextPassword(''); setSuccess('Your password has been changed.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not change password.') }
    finally { setBusy(false) }
  }

  async function refresh() {
    if (!token) return
    setBusy(true); setError(''); setSuccess('')
    try {
      setRows(await loadRsvps(token))
      if (role === 'admin') setMembers(await listCoupleAccounts(token))
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load responses.') }
    finally { setBusy(false) }
  }

  function signOut() { setToken(''); setRole(''); setRows([]); setMembers([]); setError(''); setSuccess('') }

  useEffect(() => {
    if (!clientId) return
    let cancelled = false
    const mount = () => {
      if (cancelled || !window.google || !document.getElementById('google-sign-in')) return
      window.google.accounts.id.initialize({ client_id: clientId, callback: ({ credential }) => void loadGoogleAdmin(credential) })
      window.google.accounts.id.renderButton(document.getElementById('google-sign-in')!, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', width: 260 })
    }
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${googleScript}"]`)
    if (existing) { existing.addEventListener('load', mount); mount() }
    else { const script = document.createElement('script'); script.src = googleScript; script.async = true; script.onload = mount; document.head.appendChild(script) }
    return () => { cancelled = true }
  }, [])

  return <main className="admin-page">
    <header className="admin-top"><a href="./" aria-label="Return to invitation"><ArrowLeft size={17}/> Invitation</a><span>H ♥ H <small>RESPONSE BOOK</small></span>{token && <button onClick={signOut}><LogOut size={16}/> Sign out</button>}</header>
    <section className="admin-content"><p className="admin-kicker">APRIL 24, 2027 · MAWLAMYINE</p><h1>Guest responses</h1><p className="admin-intro">A private view of the people who will celebrate with you.</p>
      {!token ? <div className="admin-signin">
        <div className="admin-login-option"><p>Wedding admin</p><p>Sign in with the authorized Google account.</p><div id="google-sign-in"/></div>
        <div className="admin-login-divider"><span>COUPLE ACCESS</span></div>
        <form className="admin-couple-login" onSubmit={loginCouple}>
          <label>Username<input value={coupleUsername} onChange={event => setCoupleUsername(event.target.value)} autoComplete="username" required /></label>
          <label>Password<input type="password" value={couplePassword} onChange={event => setCouplePassword(event.target.value)} autoComplete="current-password" required /></label>
          <button className="admin-action" disabled={busy}><KeyRound size={16}/>{busy ? 'Signing in…' : 'Sign in as couple'}</button>
        </form>
        {(!clientId || !firebaseReady) && <p className="admin-error">Firebase is not configured. Set <code>VITE_FIREBASE_API_KEY</code>, <code>VITE_FIREBASE_PROJECT_ID</code>, and <code>VITE_GOOGLE_CLIENT_ID</code>.</p>}
      </div> : <div className="admin-list">
        <div className="admin-list-head"><div><h2>{rows.length} {rows.length === 1 ? 'reply' : 'replies'}</h2><p>{role === 'admin' ? 'Admin access' : 'Couple access'}</p></div><button disabled={busy} onClick={() => void refresh()}><RefreshCw size={15}/> Refresh</button></div>
        {busy ? <p className="admin-empty">Loading replies…</p> : rows.length === 0 ? <p className="admin-empty">No guest responses yet.</p> : <div className="admin-table-wrap"><table><thead><tr><th>Guest</th><th>Response</th><th>Guests</th><th>Meal</th><th>Contact</th><th>Message</th></tr></thead><tbody>{rows.map((row, i) => <tr key={`${row.submittedAt}-${i}`}><td data-label="Guest"><strong>{row.name}</strong><small>{row.submittedAt}</small></td><td data-label="Response"><span className={`admin-status ${row.attendance === 'accept' ? 'yes' : 'no'}`}>{row.attendance === 'accept' ? 'Attending' : 'Unable to attend'}</span></td><td data-label="Guests">{row.guests}</td><td data-label="Meal">{row.meal || '—'}</td><td data-label="Contact">{row.email || row.phone || '—'}</td><td data-label="Message">{row.message || '—'}</td></tr>)}</tbody></table></div>}
        {role === 'admin' && <div className="admin-couple-management">
          <div className="admin-list-head"><div><p className="admin-kicker">APPROVED COUPLE ACCOUNTS</p><h2>Manage access</h2></div></div>
          <form className="admin-couple-form" onSubmit={addCouple}>
            <label>Username<input value={username} onChange={event => setUsername(event.target.value.toLowerCase())} autoComplete="off" minLength={3} maxLength={32} pattern="[a-z0-9._-]{3,32}" required /></label>
            <label>Temporary password<input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="new-password" minLength={12} required /></label>
            <button className="admin-action" disabled={busy}><UserPlus size={16}/>Approve couple login</button>
          </form>
          <p className="admin-hint">Share the temporary password privately. The couple can change it after signing in.</p>
          {members.length > 0 && <ul className="admin-member-list">{members.map(member => <li key={member.id}><span><strong>{member.username}</strong><small>{member.approved ? 'Approved' : 'Access revoked'}</small></span><button className="admin-revoke" disabled={busy} onClick={() => void toggleApproval(member)}>{member.approved ? <><UserRoundX size={15}/>Revoke</> : <><Check size={15}/>Approve</>}</button></li>)}</ul>}
        </div>}
        {role === 'couple' && <form className="admin-couple-form admin-password-form" onSubmit={changePassword}><label>Change password<input type="password" value={nextPassword} onChange={event => setNextPassword(event.target.value)} autoComplete="new-password" minLength={12} placeholder="New password (12+ characters)" required /></label><button className="admin-action" disabled={busy}><KeyRound size={16}/>Update password</button></form>}
      </div>}
      {error && <p className="admin-error" role="alert">{error}</p>}{success && <p className="admin-success" role="status">{success}</p>}
    </section>
  </main>
}
