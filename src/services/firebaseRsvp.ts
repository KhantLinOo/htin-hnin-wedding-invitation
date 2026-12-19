type Submission = { name: string; email: string; phone: string; guests: number; attendance: string; meal: string; message: string; language: 'en' | 'my' }
type FirestoreValue = { stringValue?: string; integerValue?: string; timestampValue?: string }
type FirestoreDoc = { fields?: Record<string, FirestoreValue> }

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

const val = (fields: Record<string, FirestoreValue> | undefined, key: string) => fields?.[key]?.stringValue ?? ''
export async function loadRsvps(firebaseToken: string) {
  assertConfigured()
  const response = await fetch(`${base}:runQuery`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${firebaseToken}` }, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'rsvps' }], orderBy: [{ field: { fieldPath: 'submittedAt' }, direction: 'DESCENDING' }] } }) })
  const result = await response.json() as Array<{ document?: FirestoreDoc } | { error?: { message?: string } }>
  if (!response.ok) throw new Error((result[0] as { error?: { message?: string } })?.error?.message || 'Could not load responses. Check the admin email in Firestore rules.')
  return result.flatMap(item => {
    if (!('document' in item) || !item.document) return []
    const f = item.document.fields
    return [{ name: val(f,'name'), email: val(f,'email'), phone: val(f,'phone'), guests: f?.guests?.integerValue || '1', attendance: val(f,'attendance'), meal: val(f,'meal'), message: val(f,'message'), submittedAt: f?.submittedAt?.timestampValue || '' }]
  })
}
