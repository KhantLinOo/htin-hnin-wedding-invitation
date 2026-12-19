type Submission = { name: string; email: string; phone: string; guests: number; attendance: string; meal: string; message: string; language: 'en' | 'my' }
type FirestoreValue = { stringValue?: string; integerValue?: string; timestampValue?: string; booleanValue?: boolean }
type FirestoreDoc = { name?: string; fields?: Record<string, FirestoreValue> }

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined
const base = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`
export const firebaseReady = Boolean(apiKey && projectId)

function assertConfigured() {
  if (!firebaseReady) throw new Error('RSVP database is not configured yet. Please contact the couple directly.')
}

export async function submitRsvp(data: Submission) {
  assertConfigured()
  const fields = Object.fromEntries(Object.entries({ ...data, submittedAt: new Date().toISOString() }).map(([key, value]) => [key, typeof value === 'number' ? { integerValue: String(value) } : key === 'submittedAt' ? { timestampValue: value } : { stringValue: String(value) }]))
  const response = await fetch(`${base}/rsvps?documentId=${crypto.randomUUID()}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) })
  if (!response.ok) throw new Error('Could not save RSVP.')
}

export async function firebaseGoogleSignIn(googleIdToken: string): Promise<string> {
  assertConfigured()
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postBody: new URLSearchParams({ id_token: googleIdToken, providerId: 'google.com' }).toString(), requestUri: window.location.origin, returnIdpCredential: true, returnSecureToken: true }) })
  const result = await response.json() as { idToken?: string; error?: { message?: string } }
  if (!response.ok || !result.idToken) throw new Error(result.error?.message || 'Google sign-in failed. Check Firebase Authentication settings.')
  return result.idToken
}

function authUrl(method: string) {
  assertConfigured()
  return `https://identitytoolkit.googleapis.com/v1/accounts:${method}?key=${apiKey}`
}

function coupleEmail(username: string) {
  return `${username.trim().toLowerCase()}@members.${projectId}.firebaseapp.com`
}

async function authRequest(method: string, body: Record<string, unknown>) {
  const response = await fetch(authUrl(method), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, returnSecureToken: true }) })
  const result = await response.json() as { idToken?: string; localId?: string; error?: { message?: string } }
  if (!response.ok) throw new Error(result.error?.message || 'Firebase Authentication request failed.')
  return result
}

export async function signInCouple(username: string, password: string): Promise<string> {
  let result
  try { result = await authRequest('signInWithPassword', { email: coupleEmail(username), password }) }
  catch (cause) {
    if (cause instanceof Error && /INVALID_LOGIN_CREDENTIALS|EMAIL_NOT_FOUND|INVALID_PASSWORD/.test(cause.message)) throw new Error('Username or password is incorrect.')
    throw cause
  }
  if (!result.idToken) throw new Error('Sign-in failed. Check your username and password.')
  return result.idToken
}

export async function createCoupleAccount(adminToken: string, username: string, password: string) {
  const name = username.trim().toLowerCase()
  const result = await authRequest('signUp', { email: coupleEmail(name), password })
  if (!result.idToken || !result.localId) throw new Error('Firebase did not return an account ID.')
  const response = await fetch(`${base}/coupleMembers?documentId=${encodeURIComponent(result.localId)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ fields: { username: { stringValue: name }, approved: { booleanValue: true }, createdAt: { timestampValue: new Date().toISOString() } } }),
  })
  if (!response.ok) {
    // Remove an unapproved account if the admin approval record could not be created.
    await fetch(authUrl('delete'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: result.idToken }) })
    throw new Error('Account was not approved in Firestore. Please try again.')
  }
}

export async function listCoupleAccounts(adminToken: string) {
  const response = await fetch(`${base}:runQuery`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` }, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'coupleMembers' }], orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }] } }) })
  const result = await response.json() as Array<{ document?: FirestoreDoc; error?: { message?: string } }>
  if (!response.ok) throw new Error(result[0]?.error?.message || 'Could not load couple accounts.')
  return result.flatMap(item => {
    if (!item.document) return []
    const pathParts = item.document.name?.split('/') || []
    return [{ id: pathParts[pathParts.length - 1] || '', username: val(item.document.fields, 'username'), approved: item.document.fields?.approved?.booleanValue === true }]
  })
}

export async function setCoupleAccountApproval(adminToken: string, id: string, approved: boolean) {
  const response = await fetch(`${base}/coupleMembers/${encodeURIComponent(id)}?updateMask.fieldPaths=approved`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ fields: { approved: { booleanValue: approved } } }),
  })
  if (!response.ok) throw new Error('Could not update couple account access.')
}

export async function updateAccountPassword(firebaseToken: string, password: string) {
  await authRequest('update', { idToken: firebaseToken, password })
}

const val = (fields: Record<string, FirestoreValue> | undefined, key: string) => fields?.[key]?.stringValue ?? ''
export async function loadRsvps(firebaseToken: string) {
  assertConfigured()
  const response = await fetch(`${base}:runQuery`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${firebaseToken}` }, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'rsvps' }], orderBy: [{ field: { fieldPath: 'submittedAt' }, direction: 'DESCENDING' }] } }) })
  const result = await response.json() as Array<{ document?: FirestoreDoc } | { error?: { message?: string } }>
  if (!response.ok) throw new Error('This account has not been approved to view the RSVP list. Ask the wedding admin for access.')
  return result.flatMap(item => {
    if (!('document' in item) || !item.document) return []
    const f = item.document.fields
    return [{ name: val(f,'name'), email: val(f,'email'), phone: val(f,'phone'), guests: f?.guests?.integerValue || '1', attendance: val(f,'attendance'), meal: val(f,'meal'), message: val(f,'message'), submittedAt: f?.submittedAt?.timestampValue || '' }]
  })
}
