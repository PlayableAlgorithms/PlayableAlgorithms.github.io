import { useEffect, useRef, useState } from "react";

type Algorithm = { id: string; name: string; complexity: string; price: number; multiplier: number; note: string };
type Computer = { id: number; name: string; memory: number; cpu: number; algorithm: string; jobId: number | null };
type Job = { id: number; client: string; sets: number; length: number; payout: number; progress: number; status: "offer" | "accepted" | "running" };
type Save = { credits: number; computers: Computer[]; jobs: Job[]; unlocked: string[]; completed: number; nextId: number };
type Operation = { type: "compare" | "swap"; indices: [number, number] };

const algorithms: Algorithm[] = [
  { id: "bubble", name: "Bubble Sort", complexity: "O(n²)", price: 0, multiplier: 1, note: "Simple, dependable, slow." },
  { id: "insertion", name: "Insertion Sort", complexity: "O(n²)", price: 600, multiplier: 1.65, note: "Quick on compact batches." },
  { id: "quick", name: "Quick Sort", complexity: "O(n log n)", price: 2200, multiplier: 3.2, note: "Serious commercial speed." },
  { id: "merge", name: "Merge Sort", complexity: "O(n log n)", price: 6200, multiplier: 5.4, note: "Industrial-scale throughput." },
];

const clients = ["NORTHSTAR LABS", "PAPER STREET DATA", "KITEWORKS", "HELIOS ARCHIVE", "VECTOR & CO.", "NIGHTSHIFT AI"];
const starterJobs: Job[] = [
  { id: 1, client: clients[0], sets: 1, length: 3, payout: 25, progress: 0, status: "offer" },
  { id: 2, client: clients[1], sets: 2, length: 3, payout: 50, progress: 0, status: "offer" },
  { id: 3, client: clients[2], sets: 3, length: 3, payout: 80, progress: 0, status: "offer" },
];
const initialSave: Save = {
  credits: 40,
  computers: [{ id: 1, name: "NODE 01", memory: 3, cpu: 1, algorithm: "bubble", jobId: null }],
  jobs: starterJobs,
  unlocked: ["bubble"], completed: 0, nextId: 4,
};

const loadSave = (): Save => {
  try {
    const parsed = JSON.parse(localStorage.getItem("sort-stack-company-v3") || "null");
    return parsed?.computers ? { ...initialSave, ...parsed } : initialSave;
  } catch { return initialSave; }
};
const makeOffer = (id: number, completed: number): Job => {
  const lengths = [3, 4, 5, 6, 8, 10, 12, 16];
  const length = lengths[Math.min(lengths.length - 1, Math.floor(Math.random() * Math.min(lengths.length, 3 + Math.floor(completed / 3))))];
  const sets = 2 + Math.floor(Math.random() * (5 + Math.min(8, completed)));
  return { id, client: clients[id % clients.length], sets, length, payout: Math.round(sets * length * (5.2 + length / 11)), progress: 0, status: "offer" };
};
const shuffled = (n: number) => {
  const a = Array.from({ length: n }, (_, i) => i + 1);
  for (let i = n - 1; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const operationEstimate = (length: number, algorithm: string) => {
  const nlogn = length * Math.max(1, Math.log2(length));
  if (algorithm === "quick") return Math.ceil(nlogn * 1.55);
  if (algorithm === "merge") return Math.ceil(nlogn * 1.35);
  if (algorithm === "insertion") return Math.ceil(length * length * .58);
  return Math.ceil(length * (length - 1) * .75);
};
const jobWork = (job: Job, algorithm: string) => job.sets * operationEstimate(job.length, algorithm);

function makeOperations(input: number[], algorithm: string): Operation[] {
  const a = [...input], operations: Operation[] = [];
  const compare = (i: number, j: number) => operations.push({ type: "compare", indices: [i, j] });
  const swap = (i: number, j: number) => { operations.push({ type: "swap", indices: [i, j] }); [a[i], a[j]] = [a[j], a[i]]; };
  if (algorithm === "bubble") {
    for (let end = a.length - 1; end > 0; end--) for (let i = 0; i < end; i++) { compare(i, i + 1); if (a[i] > a[i + 1]) swap(i, i + 1); }
  } else if (algorithm === "insertion") {
    for (let i = 1; i < a.length; i++) for (let j = i; j > 0; j--) { compare(j - 1, j); if (a[j - 1] <= a[j]) break; swap(j - 1, j); }
  } else if (algorithm === "quick") {
    const sort = (low: number, high: number) => { if (low >= high) return; const pivot = a[high]; let p = low; for (let i = low; i < high; i++) { compare(i, high); if (a[i] < pivot) { if (i !== p) swap(i, p); p++; } } if (p !== high) swap(p, high); sort(low, p - 1); sort(p + 1, high); }; sort(0, a.length - 1);
  } else {
    const sort = (low: number, high: number) => { if (high - low < 2) return; const mid = Math.floor((low + high) / 2); sort(low, mid); sort(mid, high); let left = low, right = mid; while (left < right && right < high) { compare(left, right); if (a[left] <= a[right]) left++; else { for (let k = right; k > left; k--) swap(k - 1, k); left++; right++; } } }; sort(0, a.length);
  }
  return operations;
}

export default function App() {
  const [save, setSave] = useState<Save>(loadSave);
  const [selectedComputer, setSelectedComputer] = useState(1);
  const [bars, setBars] = useState(() => shuffled(12));
  const [swapping, setSwapping] = useState<number[]>([]);
  const [comparing, setComparing] = useState<number[]>([]);
  const [operationLabel, setOperationLabel] = useState("IDLE");
  const [toast, setToast] = useState("");
  const operationsRef = useRef<Operation[]>([]);
  const operationIndexRef = useRef(0);

  const computer = save.computers.find(c => c.id === selectedComputer) || save.computers[0];
  const activeJob = save.jobs.find(j => j.id === computer.jobId);
  const runningCount = save.computers.filter(c => c.jobId !== null).length;
  const accepted = save.jobs.filter(j => j.status === "accepted");
  const offers = save.jobs.filter(j => j.status === "offer");
  const newComputerCost = 900 + save.computers.length * 650;

  useEffect(() => localStorage.setItem("sort-stack-company-v3", JSON.stringify(save)), [save]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSave(previous => {
        let earned = 0;
        let completedNow = 0;
        const finishedIds: number[] = [];
        const jobs = previous.jobs.map(job => {
          if (job.status !== "running") return job;
          const machine = previous.computers.find(c => c.jobId === job.id);
          if (!machine) return job;
          const totalWork = jobWork(job, machine.algorithm);
          const next = job.progress + machine.cpu * 0.12;
          if (next >= totalWork) { earned += job.payout; completedNow++; finishedIds.push(job.id); return job; }
          return { ...job, progress: next };
        }).filter(job => !finishedIds.includes(job.id));
        if (!completedNow) return { ...previous, jobs };
        const nextId = previous.nextId + completedNow;
        for (let i = 0; i < completedNow; i++) jobs.push(makeOffer(previous.nextId + i, previous.completed + i + 1));
        setToast(`CONTRACT COMPLETE  +${earned.toLocaleString()} CR`);
        window.setTimeout(() => setToast(""), 2400);
        return {
          ...previous, jobs, nextId, credits: previous.credits + earned, completed: previous.completed + completedNow,
          computers: previous.computers.map(c => finishedIds.includes(c.jobId ?? -1) ? { ...c, jobId: null } : c),
        };
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const n = activeJob?.length || computer.memory;
    setBars(shuffled(n));
    setSwapping([]);
    setComparing([]);
    setOperationLabel(activeJob ? "LOADING SET" : "IDLE");
    operationsRef.current = [];
    operationIndexRef.current = 0;
  }, [activeJob?.id, activeJob?.length, computer.id, computer.memory]);
  useEffect(() => {
    if (!activeJob) return;
    const timer = window.setInterval(() => setBars(old => {
      if (!operationsRef.current.length || operationIndexRef.current >= operationsRef.current.length) {
        const nextSet = shuffled(old.length);
        operationsRef.current = makeOperations(nextSet, computer.algorithm);
        operationIndexRef.current = 0;
        setComparing([]); setSwapping([]); setOperationLabel("LOADING NEXT SET");
        return nextSet;
      }
      const operation = operationsRef.current[operationIndexRef.current++];
      const [i, j] = operation.indices;
      if (operation.type === "compare") {
        setComparing([old[i], old[j]]); setSwapping([]); setOperationLabel(`COMPARE [${i}] ↔ [${j}]`);
        return old;
      }
      const next = [...old];
      setComparing([]); setSwapping([old[i], old[j]]); setOperationLabel(`SWAP [${i}] ↔ [${j}]`);
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    }), Math.max(140, 850 / computer.cpu));
    return () => window.clearInterval(timer);
  }, [activeJob?.id, computer.algorithm, computer.cpu]);

  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2200); };
  const acceptJob = (id: number) => setSave(s => ({ ...s, jobs: s.jobs.map(j => j.id === id ? { ...j, status: "accepted" } : j) }));
  const assign = (jobId: number, computerId: number) => setSave(s => ({
    ...s,
    jobs: s.jobs.map(j => j.id === jobId ? { ...j, status: "running" } : j),
    computers: s.computers.map(c => c.id === computerId ? { ...c, jobId } : c),
  }));
  const upgrade = (id: number, kind: "memory" | "cpu") => {
    const c = save.computers.find(x => x.id === id)!;
    const cost = kind === "memory" ? Math.round(60 * Math.pow(1.5, c.memory - 3)) : Math.round(100 * Math.pow(1.75, c.cpu - 1));
    if (save.credits < cost || c.jobId) return;
    setSave(s => ({ ...s, credits: s.credits - cost, computers: s.computers.map(x => x.id === id ? { ...x, memory: kind === "memory" ? x.memory + 1 : x.memory, cpu: kind === "cpu" ? x.cpu + 1 : x.cpu } : x) }));
  };
  const buyComputer = () => {
    if (save.credits < newComputerCost) return;
    const id = Math.max(...save.computers.map(c => c.id)) + 1;
    setSave(s => ({ ...s, credits: s.credits - newComputerCost, computers: [...s.computers, { id, name: `NODE ${String(id).padStart(2, "0")}`, memory: 3, cpu: 1, algorithm: "bubble", jobId: null }] }));
    setSelectedComputer(id); notify("NEW COMPUTER ONLINE");
  };
  const buyAlgorithm = (algorithm: Algorithm) => {
    if (save.credits < algorithm.price || save.unlocked.includes(algorithm.id)) return;
    setSave(s => ({ ...s, credits: s.credits - algorithm.price, unlocked: [...s.unlocked, algorithm.id] })); notify(`${algorithm.name.toUpperCase()} LICENSED`);
  };
  const memoryCost = (c: Computer) => Math.round(60 * Math.pow(1.5, c.memory - 3));
  const cpuCost = (c: Computer) => Math.round(100 * Math.pow(1.75, c.cpu - 1));
  const max = Math.max(...bars);
  const algo = algorithms.find(a => a.id === computer.algorithm)!;
  const total = activeJob ? jobWork(activeJob, computer.algorithm) : 1;
  const percent = activeJob ? Math.min(100, activeJob.progress / total * 100) : 0;
  const setNumber = activeJob ? Math.min(activeJob.sets, Math.floor(activeJob.progress / operationEstimate(activeJob.length, computer.algorithm)) + 1) : 0;

  return <main>
    <header className="topbar">
      <div className="brand"><span className="brand-mark">S</span><div><strong>SORT STACK</strong><small>COMPUTE COMPANY</small></div></div>
      <nav><a href="#jobs">JOBS</a><a href="#computers">COMPUTERS</a><a href="#algorithms">ALGORITHMS</a></nav>
      <div className="status"><span className="dot" /> {runningCount} NODE{runningCount === 1 ? "" : "S"} RUNNING</div>
    </header>

    <section className="hero wrap">
      <div><p className="eyebrow">// COMPANY OVERVIEW</p><h1>BUILD YOUR<br /><em>COMPUTE EMPIRE.</em></h1><p className="lede">Take sorting contracts. Match jobs to capable machines.<br />Upgrade the hardware. Scale the operation.</p></div>
      <div className="balance"><span>COMPANY BALANCE</span><strong>{save.credits.toLocaleString()}</strong><small>CR</small><i>{save.completed} contracts delivered</i></div>
    </section>

    <section className="workspace wrap">
      <div className="visualizer panel">
        <div className="panel-head"><div><span>LIVE NODE MONITOR</span><strong>{computer.name} · {activeJob ? activeJob.client : "IDLE"}</strong></div><div className="complexity">ACTIVE ALGORITHM <b>{algo.name}</b></div></div>
        <div className={`bars ${!activeJob ? "idle-bars" : ""}`} aria-label="Live sorting visualization">
          {bars.map((v, i) => <div key={v} className={`bar ${comparing.includes(v) ? "comparing" : ""} ${swapping.includes(v) ? "swapping" : ""}`} style={{ height: `${15 + v / max * 78}%`, left: `calc(var(--bar-pad) + ${i} * ((100% - 2 * var(--bar-pad)) / ${bars.length}))`, width: `calc((100% - 2 * var(--bar-pad)) / ${bars.length} - 3px)` }}><span>{v}</span></div>)}
          {!activeJob && <div className="idle-message"><b>AWAITING JOB</b><span>Assign a compatible contract to this node</span></div>}
        </div>
        <div className="progress"><i style={{ width: `${percent}%` }} /></div>
        <div className="monitor-foot"><span>{activeJob ? `SET ${setNumber} / ${activeJob.sets}` : "NO ACTIVE PROCESS"}</span><b>{activeJob ? operationLabel : `${computer.memory} MEMORY · CPU ${computer.cpu}`}</b><span>{activeJob ? `${Math.floor(percent)}% COMPLETE` : algo.complexity}</span></div>
      </div>
      <aside className="queue panel">
        <div className="section-title"><span>ACCEPTED CONTRACTS</span><small>{accepted.length} WAITING</small></div>
        {accepted.length === 0 ? <div className="empty"><b>QUEUE EMPTY</b><span>Accept a job from the board below.</span></div> : accepted.map(job => <div className="queue-job" key={job.id}><div><small>JOB #{String(job.id).padStart(3, "0")}</small><b>{job.sets} SETS × {job.length} BARS</b><span>{job.payout.toLocaleString()} CR PAYOUT</span></div><div className="assign-menu">{save.computers.map(c => { const compatible = !c.jobId && c.memory >= job.length; return <button key={c.id} disabled={!compatible} onClick={() => { assign(job.id, c.id); setSelectedComputer(c.id); }}>{c.name}{c.memory < job.length ? " · LOW MEM" : c.jobId ? " · BUSY" : " →"}</button>; })}</div></div>)}
      </aside>
    </section>

    <section className="jobs wrap" id="jobs">
      <div className="section-heading"><div><p className="eyebrow">// OPEN MARKET</p><h2>AVAILABLE JOBS.</h2></div><p>Accept first. Assign second.<br />Memory must meet the array length.</p></div>
      <div className="job-grid">{offers.map(job => <article className="job-card" key={job.id}>
        <div className="job-top"><span>JOB #{String(job.id).padStart(3, "0")}</span><i>OPEN</i></div><h3>{job.client}</h3><div className="job-spec"><div><small>SETS</small><b>{job.sets}</b></div><div><small>LENGTH</small><b>{job.length}</b></div><div><small>PAYOUT</small><b>{job.payout.toLocaleString()} <em>CR</em></b></div></div><button onClick={() => acceptJob(job.id)}>ACCEPT CONTRACT →</button>
      </article>)}</div>
    </section>

    <section className="computers" id="computers"><div className="wrap">
      <div className="section-heading inverse"><div><p className="eyebrow">// OWNED HARDWARE</p><h2>YOUR COMPUTERS.</h2></div><button className="buy-node" disabled={save.credits < newComputerCost} onClick={buyComputer}>+ BUY COMPUTER <b>{newComputerCost.toLocaleString()} CR</b></button></div>
      <div className="computer-grid">{save.computers.map(c => { const job = save.jobs.find(j => j.id === c.jobId); return <article key={c.id} className={`computer-card ${selectedComputer === c.id ? "selected" : ""}`} onClick={() => setSelectedComputer(c.id)}>
        <div className="computer-top"><span className="computer-icon">▰</span><div><small>{job ? "PROCESSING" : "READY"}</small><h3>{c.name}</h3></div><i className={job ? "busy" : ""} /></div>
        <div className="hardware"><div><small>MEMORY</small><b>{c.memory} <em>NUMBERS</em></b><button disabled={!!job || save.credits < memoryCost(c)} onClick={e => { e.stopPropagation(); upgrade(c.id, "memory"); }}>+1 · {memoryCost(c)} CR</button></div><div><small>CPU</small><b>LEVEL {c.cpu}</b><button disabled={!!job || save.credits < cpuCost(c)} onClick={e => { e.stopPropagation(); upgrade(c.id, "cpu"); }}>+1 · {cpuCost(c)} CR</button></div></div>
        <label>INSTALLED ALGORITHM<select value={c.algorithm} disabled={!!job} onChange={e => setSave(s => ({ ...s, computers: s.computers.map(x => x.id === c.id ? { ...x, algorithm: e.target.value } : x) }))}>{algorithms.filter(a => save.unlocked.includes(a.id)).map(a => <option value={a.id} key={a.id}>{a.name} · {a.multiplier}×</option>)}</select></label>
        <div className="computer-status"><span>{job ? `${Math.floor(job.progress / jobWork(job, c.algorithm) * 100)}% · JOB #${job.id}` : "AVAILABLE FOR WORK"}</span></div>
      </article>; })}</div>
    </div></section>

    <section className="algorithms wrap" id="algorithms">
      <div className="section-heading"><div><p className="eyebrow">// SOFTWARE MARKET</p><h2>ALGORITHM LICENSES.</h2></div><p>One purchase unlocks an algorithm<br />for every computer you own.</p></div>
      <div className="algo-grid">{algorithms.map((a, i) => { const unlocked = save.unlocked.includes(a.id); return <article key={a.id} className={`algo-card ${unlocked ? "unlocked" : ""}`}><span className="algo-num">0{i + 1}</span><span className="algo-tag">{unlocked ? "LICENSED" : "LOCKED"}</span><h3>{a.name}</h3><p>{a.note}</p><div className="algo-foot"><div><b>{a.complexity}</b><small>{a.multiplier}× SPEED</small></div>{unlocked ? <span>OWNED ✓</span> : <button disabled={save.credits < a.price} onClick={() => buyAlgorithm(a)}>{a.price.toLocaleString()} CR</button>}</div></article>; })}</div>
    </section>

    <footer><span>SORT STACK COMPANY v3.0</span><span>{save.computers.length} COMPUTERS · {save.completed} CONTRACTS</span><button onClick={() => { localStorage.removeItem("sort-stack-company-v3"); location.reload(); }}>RESET COMPANY</button></footer>
    {toast && <div className="toast">✓ {toast}</div>}
  </main>;
}
