"use client";
import { useEffect, useState } from "react";

type Any = any;
const flagColor: Record<string, string> = { STOP: "#f85149", CAUTION: "#d29922", NOTE: "#3fb950" };

function Evidence({ sets }: { sets: Any[] }) {
  if (!sets?.length) return null;
  return <details><summary>Evidence ({sets.length} sets)</summary>
    <table><thead><tr><th>Exercise</th><th>Set</th><th>Type</th><th>Weight</th><th>Reps</th><th>RPE</th><th>Volume</th><th>Distance</th></tr></thead>
    <tbody>{sets.map((s, i) => <tr key={i}><td>{s.exercise}</td><td>{s.setIndex}</td><td>{s.type}</td><td>{s.weightLbs ?? "—"} lbs</td><td>{s.reps ?? "—"}</td><td>{s.rpe ?? "—"}</td><td>{s.volumeLbs} lbs</td><td>{s.distanceMiles ? `${s.distanceMiles.toFixed(2)} mi` : "—"}</td></tr>)}</tbody></table></details>;
}

export default function Dashboard() {
  const [state, setState] = useState<Any>(null);
  const [proposal, setProposal] = useState<Any>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const load = async () => { setBusy("sync"); try { const r = await fetch("/api/state"); setState(await r.json()); } catch { setMsg("Could not load state. Check connection and tap Sync now."); } finally { setBusy(""); } };
  useEffect(() => { load(); }, []);
  const post = async (url: string, body?: Any) => {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    return r.json().catch(() => ({}));
  };
  if (!state) return <p className="muted">Loading ledger…</p>;
  const p = state.profile;
  return <div>
    <div className="row">
      {!state.connected && <a className="btn" href="/api/oauth/start">Connect Hevy</a>}
      {state.connected && <span>Connected{state.username ? ` as ${state.username}` : ""} · {state.workoutCount} workouts synced · {state.templateCount} templates</span>}
      {state.demo && <span className="badge">DEMO DATA</span>}
      <button className="secondary" onClick={async () => { await post("/api/demo"); load(); }}>{state.demo ? "Exit demo" : "View demo ledger"}</button>
      {(state.connected || state.demo) && <button className="secondary" disabled={busy==="sync"} onClick={load}>{busy==="sync" ? "Syncing…" : "Sync now"}</button>}
      {state.connected && <button className="danger" onClick={async () => { await post("/api/disconnect"); setProposal(null); load(); }}>Disconnect &amp; delete my data</button>}
    </div>
    {state.error && <p style={{ color: "#f85149" }}>{state.error}</p>}
    {msg && <p>{msg}</p>}
    {!state.connected && !state.demo && <div className="card">
      <h2>For judges, in 30 seconds</h2>
      <p>Connect your Hevy account and Instance Ledger grades your recent sessions — lifting on volume, density, RPE creep, muscle split, idle tail, consistency and plateau signal; walks/cardio on time, distance and pace, counted separately — with every line expandable to the exact sets behind it. Set a Personal Constraint Profile and sessions are flagged against <em>your stated limits</em>: STOP / CAUTION / NOTE. It never claims a session was medically safe. Next-session proposals write back to Hevy only after you approve them. Empty account? Use the demo ledger, clearly badged.</p>
      <p className="muted">Scopes: read-workout, modify-routine (approval-gated write-back only), read-exercise. No modify-workout — we grade history, we don’t rewrite it.</p>
    </div>}

    {state.grades?.map((g: Any) => <section className="card" key={g.workoutId}>
      <h2 style={{ marginTop: 0 }}>{g.title} {state.demo && <span className="badge">DEMO</span>}</h2>
      <p className="muted">{new Date(g.date).toLocaleString()} · {g.kind} · {g.durationMin} min{g.kind === "cardio" ? (g.distanceMiles ? ` · ${g.distanceMiles.toFixed(2)} mi` : "") : ` · ${g.workingSets} working sets · ${g.totalVolumeLbs.toLocaleString()} lbs`}</p>
      {g.lines.map((l: Any) => <div className="grade" key={l.key}>
        <div><b>{l.label}</b><div className="muted">{l.note}</div></div><div className="val">{l.value}</div>
        <Evidence sets={l.evidence} />
      </div>)}
      <h3>Guardrail flags</h3>
      {g.flags.map((f: Any, i: number) => <div className={`flag ${f.level}`} key={i}>
        <b style={{ color: flagColor[f.level] }}>{f.level}</b> · {f.rule} — {f.detail}<Evidence sets={f.evidence} /></div>)}
    </section>)}

    <section className="card">
      <h2 style={{ marginTop: 0 }}>Personal Constraint Profile</h2>
      <p className="muted">{p.clinicianSet ? "Limits marked clinician-set." : "Template profile — not clinician-set. Set these with your clinician; this app enforces your stated limits, it does not prescribe them."} Tags: {p.tags.join(", ")}.</p>
      <form onSubmit={async e => {
        e.preventDefault(); setBusy("profile"); const fd = new FormData(e.currentTarget);
        const list = (k: string) => String(fd.get(k) ?? "").split(",").map(s => s.trim()).filter(Boolean);
        await post("/api/profile", { avoid: list("avoid"), modify: list("modify"), maxRpe: Number(fd.get("maxRpe")), restFloorSeconds: Number(fd.get("restFloorSeconds")),
          equipmentLimitLbs: fd.get("equipmentLimitLbs") ? Number(fd.get("equipmentLimitLbs")) : null,
          noFailure: fd.get("noFailure") === "on", valsalvaCaution: fd.get("valsalvaCaution") === "on", soloRule: fd.get("soloRule") === "on", clinicianSet: fd.get("clinicianSet") === "on" });
        setMsg("Profile saved. Grades re-stamped against it."); await load(); setBusy("");
      }}>
        <label>Avoid movements (comma-separated)</label><input name="avoid" defaultValue={p.avoid.join(", ")} placeholder="e.g. deadlift, leg press" />
        <label>Modify movements (comma-separated)</label><input name="modify" defaultValue={p.modify.join(", ")} />
        <label>Max RPE</label><input name="maxRpe" type="number" step="0.5" min="5" max="10" defaultValue={p.maxRpe} />
        <label>Rest floor (seconds)</label><input name="restFloorSeconds" type="number" min="0" max="600" defaultValue={p.restFloorSeconds} />
        <label>Equipment limit (lbs, blank = none)</label><input name="equipmentLimitLbs" type="number" defaultValue={p.equipmentLimitLbs ?? ""} />
        <label><input type="checkbox" name="noFailure" defaultChecked={p.noFailure} /> No-failure rule</label>
        <label><input type="checkbox" name="valsalvaCaution" defaultChecked={p.valsalvaCaution} /> Valsalva / breath-hold caution</label>
        <label><input type="checkbox" name="soloRule" defaultChecked={p.soloRule} /> Solo rule (no spotter-dependent sets)</label>
        <label><input type="checkbox" name="clinicianSet" defaultChecked={p.clinicianSet} /> These limits were set with my clinician</label>
        <p className="muted">Symptom stop rules: {p.symptomStopRules.join(" · ")}. If any occur, stop the session and follow your clinician’s guidance.</p>
        {msg && <p>{msg}</p>}
        <button type="submit" disabled={busy==="profile"}>{busy==="profile" ? "Saving…" : "Save profile"}</button>
      </form>
    </section>

    <section className="card">
      <h2 style={{ marginTop: 0 }}>Next session</h2>
      {!proposal && <button disabled={busy==="draft"} onClick={async () => { setBusy("draft"); const r = await post("/api/proposal/draft"); setBusy(""); if (r.proposal) setProposal(r.proposal); else setMsg(r.error ?? "Draft failed."); }}>{busy==="draft" ? "Drafting…" : "Draft next-session proposal"}</button>}
      {proposal && <div>
        <b>{proposal.title}</b>
        <ul>{proposal.reasoning.map((r: string, i: number) => <li key={i}>{r}</li>)}</ul>
        {proposal.exercises.map((e: Any, i: number) => <p key={i}>{e.title}: {e.sets.length} sets, rest {e.rest_seconds}s</p>)}
        <div className="row">
          <button disabled={busy==="approve"} onClick={async () => { setBusy("approve"); const r = await post("/api/proposal/approve", { approved: true, proposal }); setBusy(""); setMsg(r.note ?? (r.ok ? "Routine written to Hevy." : r.error ?? "Write failed.")); if (r.ok) setProposal(null); }}>{busy==="approve" ? "Writing…" : "Approve & write to Hevy"}</button>
          <button className="secondary" onClick={() => setProposal(null)}>Reject</button>
        </div>
        <p className="muted">Nothing is written to Hevy until you approve. Approval creates a new routine; your history is never edited.</p>
      </div>}
    </section>
    {msg && <p>{msg}</p>}
    {state.routines?.length > 0 && <section className="card"><h2 style={{ marginTop: 0 }}>Your Hevy routines</h2>
      {state.routines.map((r: Any) => <p key={r.id}>{r.title} · {r.exercises} exercises</p>)}</section>}
  </div>;
}
