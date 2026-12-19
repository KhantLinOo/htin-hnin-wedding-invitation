interface Env {
  GOOGLE_CLIENT_ID: string
  ADMIN_EMAIL: string
  SHEET_ID: string
  ALLOWED_ORIGINS: string
  GOOGLE_SERVICE_ACCOUNT: string
}

type GuestReply = { name?: string; email?: string; phone?: string; guests?: string | number; attendance?: string; meal?: string; message?: string; language?: string; website?: string }
const HEADERS = ['Submitted at', 'Guest name', 'Email', 'Phone', 'Guests', 'Attendance', 'Meal', 'Message', 'Language']

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin') || ''
    const allowedOrigins = env.ALLOWED_ORIGINS.split(',').map(value => value.trim()).filter(Boolean)
    const cors = { 'Access-Control-Allow-Origin': allowedOrigins.includes(origin) ? origin : 'null', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Vary': 'Origin' }
    const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } })
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    if (origin && !allowedOrigins.includes(origin)) return respond({ error: 'Origin is not allowed.' }, 403)
    const path = new URL(request.url).pathname.replace(/\/$/, '')
    try {
      if (path === '/api/rsvp' && request.method === 'POST') {
        const data = await request.json() as GuestReply
        if (data.website) return respond({ ok: true })
        const name = clean(data.name, 120)
        const attendance = data.attendance === 'decline' ? 'decline' : data.attendance === 'accept' ? 'accept' : ''
        const email = clean(data.email, 254), phone = clean(data.phone, 40)
        const guests = Math.max(1, Math.min(6, Number(data.guests) || 1))
        if (!name || !attendance || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return respond({ error: 'Please check your name, attendance choice, and email address.' }, 400)
        await appendRow(env, [new Date().toISOString(), name, email, phone, guests, attendance, clean(data.meal, 50), clean(data.message, 1000), data.language === 'my' ? 'my' : 'en'])
        return respond({ ok: true })
      }
      if (path === '/api/admin/rsvps' && request.method === 'GET') {
        const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
        if (!token) return respond({ error: 'Sign in to view guest responses.' }, 401)
        const identity = await verifyGoogleIdToken(token, env.GOOGLE_CLIENT_ID)
        if (!identity || identity.email.toLowerCase() !== env.ADMIN_EMAIL.toLowerCase()) return respond({ error: 'This Google account is not authorized to view replies.' }, 403)
        const rows = await listRows(env)
        return respond({ rows })
      }
      return respond({ error: 'Not found.' }, 404)
    } catch (error) {
      console.error('RSVP service failure:', error instanceof Error ? error.message : 'unknown')
      return respond({ error: 'The response service is temporarily unavailable. Please try again.' }, 500)
    }
  }
}

function clean(value: unknown, max: number): string { return String(value ?? '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, max) }
function b64url(bytes: Uint8Array): string { let binary = ''; bytes.forEach(byte => binary += String.fromCharCode(byte)); return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_') }
function encode(value: unknown): string { return b64url(new TextEncoder().encode(JSON.stringify(value))) }
function pemBytes(pem: string): ArrayBuffer {
  const binary = atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s/g, ''))
  const buffer = new ArrayBuffer(binary.length), bytes = new Uint8Array(buffer)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return buffer
}

async function googleAccessToken(env: Env): Promise<string> {
  const account = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT) as { client_email: string; private_key: string }
  const now = Math.floor(Date.now() / 1000)
  const assertion = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`
  const key = await crypto.subtle.importKey('pkcs8', pemBytes(account.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(assertion))
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${assertion}.${b64url(new Uint8Array(signature))}` }) })
  if (!response.ok) throw new Error('Google Sheets authentication failed.')
  return (await response.json() as { access_token: string }).access_token
}

async function sheetRequest(env: Env, path: string, init?: RequestInit): Promise<Response> {
  const token = await googleAccessToken(env)
  return fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(env.SHEET_ID)}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init?.headers } })
}

async function appendRow(env: Env, row: unknown[]): Promise<void> {
  const response = await sheetRequest(env, `/values/${encodeURIComponent('RSVPs!A:I')}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, { method: 'POST', body: JSON.stringify({ majorDimension: 'ROWS', values: [row] }) })
  if (!response.ok) throw new Error('Google Sheets could not append the RSVP.')
}

async function listRows(env: Env): Promise<Array<Record<string, string>>> {
  const response = await sheetRequest(env, `/values/${encodeURIComponent('RSVPs!A:I')}?majorDimension=ROWS`)
  if (!response.ok) throw new Error('Google Sheets could not load RSVP rows.')
  const values = (await response.json() as { values?: string[][] }).values || []
  return values.slice(1).reverse().map(row => Object.fromEntries(HEADERS.map((key, i) => [key, row[i] || '']))).map(row => ({ name: row['Guest name'], email: row.Email, phone: row.Phone, guests: row.Guests, attendance: row.Attendance, meal: row.Meal, message: row.Message, submittedAt: row['Submitted at'] }))
}

async function verifyGoogleIdToken(token: string, clientId: string): Promise<{ email: string } | null> {
  const [encodedHeader, encodedClaims, encodedSignature] = token.split('.')
  if (!encodedHeader || !encodedClaims || !encodedSignature) return null
  const decode = (part: string) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - part.length % 4) % 4)), c => c.charCodeAt(0)))) as Record<string, unknown>
  const header = decode(encodedHeader), claims = decode(encodedClaims)
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') return null
  const response = await fetch('https://www.googleapis.com/oauth2/v3/certs', { cf: { cacheTtl: 3600, cacheEverything: true } } as RequestInit)
  if (!response.ok) return null
  const keys = await response.json() as { keys: Array<JsonWebKey & { kid?: string; alg?: string; use?: string }> }
  const jwk = keys.keys.find(key => key.kid === header.kid && key.alg === 'RS256' && key.use === 'sig')
  if (!jwk) return null
  const publicKey = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
  const signature = Uint8Array.from(atob(encodedSignature.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - encodedSignature.length % 4) % 4)), c => c.charCodeAt(0))
  const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', publicKey, signature, new TextEncoder().encode(`${encodedHeader}.${encodedClaims}`))
  if (!valid || claims.aud !== clientId || !claims.email || claims.email_verified !== true || Number(claims.exp) <= Date.now() / 1000 || !['accounts.google.com', 'https://accounts.google.com'].includes(String(claims.iss))) return null
  return { email: String(claims.email) }
}
