const sampleProcesses = [
  { pid: 1, arrival: 0, burst: 7, priority: 2 },
  { pid: 2, arrival: 2, burst: 4, priority: 1 },
  { pid: 3, arrival: 4, burst: 1, priority: 3 },
  { pid: 4, arrival: 5, burst: 4, priority: 2 }
];

const rows = document.getElementById("process-rows");
const countLabel = document.getElementById("process-count");
const validation = document.getElementById("validation-message");
let processes = sampleProcesses.map(p => ({ ...p }));

function renderInputs() {
  rows.innerHTML = "";
  processes.forEach((p, index) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input class="pid-input" aria-label="Process ${index + 1} PID" data-field="pid" data-index="${index}" type="number" min="1" max="999" value="${p.pid}"></td>
      <td><input aria-label="Process ${index + 1} arrival time" data-field="arrival" data-index="${index}" type="number" min="0" max="10000" value="${p.arrival}"></td>
      <td><input aria-label="Process ${index + 1} burst time" data-field="burst" data-index="${index}" type="number" min="1" max="10000" value="${p.burst}"></td>
      <td><input aria-label="Process ${index + 1} priority" data-field="priority" data-index="${index}" type="number" min="1" max="10" value="${p.priority}"></td>
      <td><button class="remove-row" type="button" data-remove="${index}" aria-label="Remove process ${p.pid}" title="Remove process">×</button></td>`;
    rows.appendChild(tr);
  });
  countLabel.textContent = `${String(processes.length).padStart(2, "0")} PROCESSES`;
}

rows.addEventListener("input", event => {
  const input = event.target;
  if (!input.matches("input[data-field]")) return;
  const index = Number(input.dataset.index);
  processes[index][input.dataset.field] = input.value === "" ? "" : Number(input.value);
});
rows.addEventListener("click", event => {
  const button = event.target.closest("[data-remove]");
  if (!button) return;
  if (processes.length <= 1) {
    validation.textContent = "At least one process is required.";
    return;
  }
  processes.splice(Number(button.dataset.remove), 1);
  validation.textContent = "";
  renderInputs();
});

document.getElementById("add-process").addEventListener("click", () => {
  if (processes.length >= 20) {
    validation.textContent = "The simulator supports a maximum of 20 processes.";
    return;
  }
  const used = new Set(processes.map(p => Number(p.pid)));
  let pid = 1;
  while (used.has(pid) && pid <= 999) pid++;
  processes.push({ pid, arrival: 0, burst: 1, priority: 1 });
  validation.textContent = "";
  renderInputs();
});

document.getElementById("reset-sample").addEventListener("click", () => {
  processes = sampleProcesses.map(p => ({ ...p }));
  validation.textContent = "";
  renderInputs();
  clearResults();
});

function validateProcesses() {
  if (processes.length < 1 || processes.length > 20) return "Enter between 1 and 20 processes.";
  const seen = new Set();
  for (let i = 0; i < processes.length; i++) {
    const p = processes[i];
    for (const field of ["pid", "arrival", "burst", "priority"]) {
      if (!Number.isInteger(Number(p[field]))) return `Process ${i + 1}: all fields must be whole numbers.`;
    }
    if (p.pid < 1 || p.pid > 999) return `Process ${i + 1}: PID must be from 1 to 999.`;
    if (seen.has(p.pid)) return `PID ${p.pid} is duplicated. Use a unique PID for each process.`;
    seen.add(p.pid);
    if (p.arrival < 0 || p.arrival > 10000) return `Process ${p.pid}: arrival must be from 0 to 10000.`;
    if (p.burst < 1 || p.burst > 10000) return `Process ${p.pid}: burst must be from 1 to 10000.`;
    if (p.priority < 1 || p.priority > 10) return `Process ${p.pid}: priority must be from 1 to 10.`;
  }
  return "";
}

function scheduleFCFS(source) {
  const input = source.map(p => ({ ...p })).sort((a, b) => a.arrival - b.arrival || a.pid - b.pid);
  const result = { processes: [], segments: [], currentTime: 0 };
  for (const p of input) {
    if (result.currentTime < p.arrival) {
      result.segments.push({ pid: -1, start: result.currentTime, end: p.arrival });
      result.currentTime = p.arrival;
    }
    p.start = result.currentTime;
    p.completion = p.start + p.burst;
    p.turnaround = p.completion - p.arrival;
    p.waiting = p.turnaround - p.burst;
    result.currentTime = p.completion;
    result.segments.push({ pid: p.pid, start: p.start, end: p.completion });
    result.processes.push(p);
  }
  return result;
}

function scheduleSJF(source) {
  const input = source.map(p => ({ ...p }));
  const done = new Array(input.length).fill(false);
  const result = { processes: [], segments: [], currentTime: 0 };
  let completed = 0;
  while (completed < input.length) {
    let selected = -1;
    for (let i = 0; i < input.length; i++) {
      if (done[i] || input[i].arrival > result.currentTime) continue;
      if (selected === -1 ||
          input[i].burst < input[selected].burst ||
          (input[i].burst === input[selected].burst && input[i].arrival < input[selected].arrival) ||
          (input[i].burst === input[selected].burst && input[i].arrival === input[selected].arrival && input[i].pid < input[selected].pid)) {
        selected = i;
      }
    }
    if (selected === -1) {
      const nextArrival = Math.min(...input.filter((_, i) => !done[i]).map(p => p.arrival));
      result.segments.push({ pid: -1, start: result.currentTime, end: nextArrival });
      result.currentTime = nextArrival;
      continue;
    }
    const p = { ...input[selected] };
    p.start = result.currentTime;
    p.completion = p.start + p.burst;
    p.turnaround = p.completion - p.arrival;
    p.waiting = p.turnaround - p.burst;
    result.currentTime = p.completion;
    done[selected] = true;
    completed++;
    result.segments.push({ pid: p.pid, start: p.start, end: p.completion });
    result.processes.push(p);
  }
  return result;
}

function averages(result) {
  const totalWaiting = result.processes.reduce((sum, p) => sum + p.waiting, 0);
  const totalTurnaround = result.processes.reduce((sum, p) => sum + p.turnaround, 0);
  return {
    waiting: totalWaiting / result.processes.length,
    turnaround: totalTurnaround / result.processes.length
  };
}
function fmt(value) { return Number(value).toFixed(2); }

function renderGantt(result, trackId, timelineId) {
  const track = document.getElementById(trackId);
  const timeline = document.getElementById(timelineId);
  track.innerHTML = "";
  timeline.innerHTML = "";
  const total = result.currentTime || 1;
  result.segments.forEach(segment => {
    const duration = segment.end - segment.start;
    const block = document.createElement("div");
    block.className = `gantt-segment ${segment.pid === -1 ? "idle" : "process"}`;
    block.style.flex = `${duration} 1 0%`;
    block.title = `${segment.pid === -1 ? "CPU idle" : `Process P${segment.pid}`} · ${segment.start} to ${segment.end} · ${duration} time unit(s)`;
    block.innerHTML = `<strong>${segment.pid === -1 ? "IDLE" : `P${segment.pid}`}</strong><small>${duration} TU</small>`;
    track.appendChild(block);
  });
  const points = [result.segments[0]?.start ?? 0, ...result.segments.map(s => s.end)];
  points.forEach((point, i) => {
    const label = document.createElement("span");
    label.textContent = point;
    timeline.appendChild(label);
  });
}

function renderTable(result, tbodyId, prefix) {
  const tbody = document.getElementById(tbodyId);
  tbody.innerHTML = "";
  result.processes.forEach(p => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>P${p.pid}</td><td>${p.arrival}</td><td>${p.burst}</td><td>${p.start}</td><td>${p.completion}</td><td>${p.waiting}</td><td>${p.turnaround}</td>`;
    tbody.appendChild(tr);
  });
  const avg = averages(result);
  document.getElementById(`${prefix}-avg-wait`).textContent = fmt(avg.waiting);
  document.getElementById(`${prefix}-avg-turn`).textContent = fmt(avg.turnaround);
  return avg;
}

function runSimulation() {
  const error = validateProcesses();
  if (error) {
    validation.textContent = error;
    return;
  }
  validation.textContent = "";
  const fcfs = scheduleFCFS(processes);
  const sjf = scheduleSJF(processes);
  const f = renderTable(fcfs, "fcfs-results", "fcfs");
  const s = renderTable(sjf, "sjf-results", "sjf");
  renderGantt(fcfs, "fcfs-gantt", "fcfs-timeline");
  renderGantt(sjf, "sjf-gantt", "sjf-timeline");
  document.getElementById("fcfs-wait").textContent = fmt(f.waiting);
  document.getElementById("sjf-wait").textContent = fmt(s.waiting);
  const difference = f.waiting - s.waiting;
  document.getElementById("time-saved").textContent = `${difference > 0 ? "+" : ""}${fmt(difference)}`;
  document.getElementById("saved-caption").textContent = difference > 0 ? "SJF reduces average waiting" : difference < 0 ? "FCFS has lower average waiting" : "Equal average waiting time";
  const status = document.getElementById("run-status");
  status.classList.add("is-done");
  status.innerHTML = '<span class="status-dot"></span> SIMULATION COMPLETE';
  const insight = document.getElementById("insight-strip");
  if (difference > 0.000001) {
    insight.innerHTML = `<span class="insight-icon">↳</span><p><strong>SJF performed better on this workload.</strong> Its average waiting time is ${fmt(difference)} time units lower than FCFS. This is workload-dependent, not a guarantee for every input.</p>`;
  } else if (difference < -0.000001) {
    insight.innerHTML = `<span class="insight-icon">↳</span><p><strong>FCFS performed better on this workload.</strong> Its average waiting time is ${fmt(-difference)} time units lower than SJF. Non-preemptive SJF does not always win for every workload.</p>`;
  } else {
    insight.innerHTML = `<span class="insight-icon">↳</span><p><strong>Same average waiting time.</strong> Both algorithms produced an average waiting time of ${fmt(f.waiting)} time units for this workload. Compare their execution order and turnaround values as well.</p>`;
  }
}

function clearResults() {
  ["fcfs-results", "sjf-results"].forEach(id => document.getElementById(id).innerHTML = "");
  ["fcfs-gantt", "sjf-gantt"].forEach(id => document.getElementById(id).innerHTML = '<div class="empty-state">Run the simulation to generate the execution timeline.</div>');
  ["fcfs-timeline", "sjf-timeline"].forEach(id => document.getElementById(id).innerHTML = "");
  ["fcfs-wait", "sjf-wait", "time-saved", "fcfs-avg-wait", "fcfs-avg-turn", "sjf-avg-wait", "sjf-avg-turn"].forEach(id => document.getElementById(id).textContent = "—");
  document.getElementById("saved-caption").textContent = "SJF compared with FCFS";
  document.getElementById("run-status").classList.remove("is-done");
  document.getElementById("run-status").innerHTML = '<span class="status-dot"></span> AWAITING RUN';
  document.getElementById("insight-strip").innerHTML = '<span class="insight-icon">↳</span><p><strong>What to look for</strong> — Run a workload to see how process arrival and burst times change the execution order and average waiting time.</p>';
}

document.getElementById("run-simulation").addEventListener("click", runSimulation);
renderInputs();
runSimulation();
