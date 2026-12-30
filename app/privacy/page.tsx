export default function Privacy() {
  return <main>
    <h1>Privacy</h1>
    <p><b>What we access.</b> With your consent, Instance Ledger reads your Hevy workouts, exercise history, routines, and exercise templates (scopes: read-workout, modify-routine, read-exercise). It creates a routine only when you explicitly approve a proposal. It never edits your workout history.</p>
    <p><b>Where data lives.</b> There is no database. Your Hevy tokens and constraint profile are stored in an AES-256-GCM encrypted, HttpOnly cookie in your browser. Workouts are fetched live from Hevy when you open or sync the ledger and are not stored server-side. Tokens and secrets are never written to logs or the public repository.</p>
    <p><b>AI.</b> Your Hevy data is not used to train AI models and is not sold or shared.</p>
    <p><b>Delete.</b> “Disconnect &amp; delete my data” clears the cookie, which deletes the only copy we hold. You can also revoke access anytime in Hevy under profile settings → “Apps and AI plugins.”</p>
    <p><b>Health note.</b> Constraint profiles record limits you state, ideally set with your clinician. Flags compare logged data against those limits; they are not medical advice or clearance.</p>
    <p><a href="/">← Back to Instance Ledger</a></p>
  </main>;
}
