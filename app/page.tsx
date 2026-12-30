import Dashboard from "@/components/Dashboard";
export default function Page() {
  return <main>
    <p className="muted" style={{ letterSpacing: ".08em", fontWeight: 700 }}>INSTANCE LEDGER · A HEVY COMPANION</p>
    <h1>Measure. Stamp conditions. Grade. Adjust.</h1>
    <p>Session grading for lifters whose bodies set the rules. Every insight expands to the exact sets behind it. Guardrails come from your Personal Constraint Profile — hernia-aware, heart-condition-aware, or your own limits — and flags say “within your stated limits,” never “medically safe.” Consistency over maxing out. No cheerleading, no black-box score.</p>
    <Dashboard />
    <footer>Built for Hevy Labs. Not sponsored or endorsed by Hevy. <a href="/privacy">Privacy</a> · Data stays in an encrypted cookie on your browser; disconnect deletes it.</footer>
  </main>;
}
