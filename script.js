/**
 * NeuraBoard — AI-Powered Kanban Dashboard
 */

const COLUMNS = ["todo", "progress", "done"];
const COLUMN_LABELS = {
  todo: "To Do",
  progress: "In Progress",
  done: "Done",
};
const STORAGE_KEY = "neuraboard_tasks";

let tasks = loadTasks();
let draggedId = null;

// DOM refs
const taskForm = document.getElementById("taskForm");
const taskTitle = document.getElementById("taskTitle");
const taskDesc = document.getElementById("taskDesc");
const aiModal = document.getElementById("aiModal");
const modalClose = document.getElementById("modalClose");
const modalTitle = document.getElementById("modalTitle");
const modalTaskName = document.getElementById("modalTaskName");
const modalBody = document.getElementById("modalBody");
const cardTemplate = document.getElementById("taskCardTemplate");
const statTotal = document.getElementById("statTotal");
const statDone = document.getElementById("statDone");

// --- Persistence ---
function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return getDefaultTasks();
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function getDefaultTasks() {
  return [
    {
      id: crypto.randomUUID(),
      title: "Rancang wireframe dashboard",
      description: "Buat layout utama dengan 3 kolom kanban dan sidebar form.",
      priority: "high",
      column: "todo",
      createdAt: Date.now(),
    },
    {
      id: crypto.randomUUID(),
      title: "Integrasi drag & drop",
      description: "Implementasi HTML5 DnD API untuk memindahkan kartu antar kolom.",
      priority: "medium",
      column: "progress",
      createdAt: Date.now(),
    },
    {
      id: crypto.randomUUID(),
      title: "Setup repository Git",
      description: "Inisialisasi repo dan push ke remote.",
      priority: "low",
      column: "done",
      createdAt: Date.now(),
    },
  ];
}

// --- Render ---
function render() {
  COLUMNS.forEach((col) => {
    const container = document.getElementById(`col-${col}`);
    container.innerHTML = "";
    const colTasks = tasks.filter((t) => t.column === col);
    colTasks.forEach((task) => {
      container.appendChild(createTaskCard(task));
    });
    const countEl = document.querySelector(`[data-count="${col}"]`);
    if (countEl) countEl.textContent = colTasks.length;
  });
  updateStats();
  setupDropZones();
}

function createTaskCard(task) {
  const node = cardTemplate.content.cloneNode(true);
  const card = node.querySelector(".task-card");
  card.dataset.id = task.id;

  const priorityEl = node.querySelector(".task-priority");
  priorityEl.textContent = task.priority;
  priorityEl.classList.add(task.priority);

  node.querySelector(".task-title").textContent = task.title;
  const descEl = node.querySelector(".task-desc");
  if (task.description) {
    descEl.textContent = task.description;
  } else {
    descEl.remove();
  }

  const colIndex = COLUMNS.indexOf(task.column);
  const btnLeft = node.querySelector(".btn-move-left");
  const btnRight = node.querySelector(".btn-move-right");
  btnLeft.disabled = colIndex === 0;
  btnRight.disabled = colIndex === COLUMNS.length - 1;
  if (colIndex === 0) btnLeft.style.opacity = "0.35";
  if (colIndex === COLUMNS.length - 1) btnRight.style.opacity = "0.35";

  btnLeft.addEventListener("click", (e) => {
    e.stopPropagation();
    moveTask(task.id, -1);
  });
  btnRight.addEventListener("click", (e) => {
    e.stopPropagation();
    moveTask(task.id, 1);
  });

  node.querySelector(".btn-delete").addEventListener("click", (e) => {
    e.stopPropagation();
    deleteTask(task.id);
  });

  node.querySelector(".btn-ai").addEventListener("click", (e) => {
    e.stopPropagation();
    openAiAnalysis(task);
  });

  card.addEventListener("dragstart", onDragStart);
  card.addEventListener("dragend", onDragEnd);

  return node;
}

function updateStats() {
  const total = tasks.length;
  const done = tasks.filter((t) => t.column === "done").length;
  animateStat(statTotal, total);
  animateStat(statDone, done);
}

function animateStat(el, value) {
  const prev = parseInt(el.textContent, 10);
  if (prev !== value) {
    el.textContent = value;
    el.classList.remove("bump");
    void el.offsetWidth;
    el.classList.add("bump");
  }
}

// --- Task CRUD ---
function addTask(title, description, priority) {
  const task = {
    id: crypto.randomUUID(),
    title: title.trim(),
    description: description.trim(),
    priority,
    column: "todo",
    createdAt: Date.now(),
  };
  tasks.push(task);
  saveTasks();
  render();
}

function deleteTask(id) {
  tasks = tasks.filter((t) => t.id !== id);
  saveTasks();
  render();
}

function moveTask(id, direction) {
  const task = tasks.find((t) => t.id === id);
  if (!task) return;
  const idx = COLUMNS.indexOf(task.column);
  const newIdx = idx + direction;
  if (newIdx < 0 || newIdx >= COLUMNS.length) return;
  task.column = COLUMNS[newIdx];
  saveTasks();
  render();
}

function moveTaskToColumn(id, column) {
  const task = tasks.find((t) => t.id === id);
  if (!task || task.column === column) return;
  task.column = column;
  saveTasks();
  render();
}

// --- Drag & Drop ---
function onDragStart(e) {
  draggedId = e.currentTarget.dataset.id;
  e.currentTarget.classList.add("dragging");
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", draggedId);
}

function onDragEnd(e) {
  e.currentTarget.classList.remove("dragging");
  draggedId = null;
  document.querySelectorAll(".drag-over, .drag-over-inner").forEach((el) => {
    el.classList.remove("drag-over", "drag-over-inner");
  });
}

function setupDropZones() {
  COLUMNS.forEach((col) => {
    const zone = document.getElementById(`col-${col}`);
    const columnEl = zone.closest(".column");

    zone.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      columnEl.classList.add("drag-over");
      zone.classList.add("drag-over-inner");
    });

    zone.addEventListener("dragleave", (e) => {
      if (!zone.contains(e.relatedTarget)) {
        columnEl.classList.remove("drag-over");
        zone.classList.remove("drag-over-inner");
      }
    });

    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      columnEl.classList.remove("drag-over");
      zone.classList.remove("drag-over-inner");
      const id = e.dataTransfer.getData("text/plain") || draggedId;
      if (id) moveTaskToColumn(id, col);
    });
  });
}

// --- AI Mock Analysis ---
function openAiAnalysis(task) {
  aiModal.classList.add("active");
  aiModal.setAttribute("aria-hidden", "false");
  modalTitle.textContent = "Hasil Analisis AI";
  modalTaskName.textContent = task.title;
  modalBody.innerHTML = `
    <div class="analysis-loading">
      <div class="loader-ring"></div>
      <p>Neura AI sedang menganalisis...</p>
    </div>
  `;

  setTimeout(() => {
    modalBody.innerHTML = buildAnalysisHtml(task);
    const fill = modalBody.querySelector(".confidence-fill");
    if (fill) {
      requestAnimationFrame(() => {
        fill.style.width = fill.dataset.width;
      });
    }
  }, 1400);
}

function buildAnalysisHtml(task) {
  const analysis = generateAiAnalysis(task);
  return `
    <div class="analysis-result">
      <div class="analysis-metric highlight">
        <span class="metric-label">Estimasi Waktu Kerja</span>
        <span class="metric-value">${analysis.estimate}</span>
      </div>
      <div class="analysis-metric">
        <span class="metric-label">Tingkat Kompleksitas</span>
        <span class="metric-value">${analysis.complexity}</span>
      </div>
      <div class="analysis-metric">
        <span class="metric-label">Rekomendasi Slot Kerja</span>
        <span class="metric-value">${analysis.slot}</span>
      </div>
      <div class="analysis-metric">
        <span class="metric-label">Risiko Keterlambatan</span>
        <span class="metric-value" style="color: ${analysis.riskColor}">${analysis.risk}</span>
      </div>
      <div class="analysis-insight">
        <strong>Insight Neura AI</strong>
        ${analysis.insight}
      </div>
      <div class="confidence-bar">
        <label>
          <span>Tingkat keyakinan model</span>
          <span>${analysis.confidence}%</span>
        </label>
        <div class="confidence-track">
          <div class="confidence-fill" data-width="${analysis.confidence}%" style="width: 0%"></div>
        </div>
      </div>
    </div>
  `;
}

function generateAiAnalysis(task) {
  const priorityMap = {
    high: { baseHours: 6, complexity: "Tinggi", risk: "Sedang–Tinggi", riskColor: "#fbbf24", conf: 88 },
    medium: { baseHours: 3.5, complexity: "Sedang", risk: "Rendah–Sedang", riskColor: "#38bdf8", conf: 92 },
    low: { baseHours: 1.5, complexity: "Rendah", risk: "Rendah", riskColor: "#34d399", conf: 95 },
  };

  const colModifier = { todo: 1, progress: 0.85, done: 0.2 };
  const descBonus = (task.description?.length || 0) > 80 ? 1.2 : 0;
  const p = priorityMap[task.priority] || priorityMap.medium;
  const hours = (p.baseHours * colModifier[task.column] + descBonus).toFixed(1);

  const slots = ["Pagi (09:00–12:00)", "Siang (13:00–16:00)", "Sore (16:00–18:00)"];
  const slot = task.priority === "high" ? slots[0] : task.priority === "low" ? slots[2] : slots[1];

  const insights = [
    `Berdasarkan prioritas <strong>${task.priority}</strong> dan status kolom <strong>${COLUMN_LABELS[task.column]}</strong>, tugas ini membutuhkan fokus berkelanjutan. Pecah menjadi sub-tugas 25–45 menit untuk efisiensi maksimal.`,
    `Deskripsi tugas menunjukkan cakupan yang ${descBonus ? "luas" : "terdefinisi"}. Disarankan menyelesaikan blocker terlebih dahulu sebelum beralih ke tugas lain.`,
    `Pola produktivitas menunjukkan penyelesaian optimal jika dimulai pada slot ${slot.split(" ")[0].toLowerCase()} dengan teknik Pomodoro 4×25 menit.`,
  ];

  return {
    estimate: `${hours} jam`,
    complexity: p.complexity,
    slot,
    risk: p.risk,
    riskColor: p.riskColor,
    confidence: p.conf - (task.column === "done" ? 5 : 0),
    insight: insights[Math.floor(Math.random() * insights.length)],
  };
}

function closeModal() {
  aiModal.classList.remove("active");
  aiModal.setAttribute("aria-hidden", "true");
}

// --- Events ---
taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = taskTitle.value.trim();
  if (!title) {
    taskTitle.focus();
    return;
  }
  const description = taskDesc.value;
  const priority = taskForm.querySelector('input[name="priority"]:checked').value;
  addTask(title, description, priority);
  taskForm.reset();
  taskForm.querySelector('input[value="medium"]').checked = true;
});

modalClose.addEventListener("click", closeModal);
aiModal.addEventListener("click", (e) => {
  if (e.target === aiModal) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && aiModal.classList.contains("active")) closeModal();
});

// Init
render();
