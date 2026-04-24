import init, { shortest_path_dijkstra } from "../rust-wasm/pkg/rust_wasm.js";
import { dijkstraJs, generateRoadGraph } from "./graph.js";

const runBtn = document.getElementById("runBtn");
const statusEl = document.getElementById("status");
const resultsEl = document.getElementById("results");
const logContent = document.getElementById("logContent");
const logToggle = document.getElementById("logToggle");
const logHeader = document.getElementById("logHeader");

const TEST_SIZES = [10000, 20000, 50000];
const EDGES_PER_NODE = 4;

let timeChart = null;
let speedupChart = null;
let results = [];

function appendLog(message) {
  const logEntry = document.createElement("div");
  logEntry.className = "log-entry";
  const time = new Date().toLocaleTimeString();
  logEntry.innerHTML = `<span class="log-time">[${time}]</span> ${message}`;
  logContent.appendChild(logEntry);
  logContent.scrollTop = logContent.scrollHeight;
}

function nowMs() {
  return performance.now();
}

function formatMs(v) {
  return v.toFixed(2);
}

function updateStats() {
  if (results.length === 0) return;
  
  // Максимальный граф
  document.getElementById("maxGraphSize").textContent = 
    `${Math.max(...results.map(r => r.nodeCount)).toLocaleString()}`;
  
  // Максимальное ускорение
  const maxSpeed = Math.max(...results.map(r => r.speedup));
  document.getElementById("maxSpeedup").textContent = maxSpeed.toFixed(2);
  
  // Среднее ускорение
  const avgSpeed = results.reduce((sum, r) => sum + r.speedup, 0) / results.length;
  document.getElementById("avgSpeedup").textContent = avgSpeed.toFixed(2);
  
  // Точность
  const correct = results.filter(r => r.same).length;
  document.getElementById("accuracy").textContent = `${correct}/${results.length}`;
}

function updateCharts() {
  const sizes = results.map(r => r.nodeCount);
  const jsTimes = results.map(r => r.jsMs);
  const wasmTimes = results.map(r => r.wasmMs);
  const speedups = results.map(r => r.speedup);
  
  // График времени
  if (timeChart) {
    timeChart.destroy();
  }
  
  const timeCtx = document.getElementById("timeChart").getContext("2d");
  timeChart = new Chart(timeCtx, {
    type: "line",
    data: {
      labels: sizes.map(s => `${s/1000}k`),
      datasets: [
        {
          label: "JavaScript",
          data: jsTimes,
          borderColor: "#ff6b6b",
          backgroundColor: "rgba(255, 107, 107, 0.1)",
          tension: 0.3,
          fill: true,
          pointRadius: 6,
          pointHoverRadius: 8,
        },
        {
          label: "WebAssembly (Rust)",
          data: wasmTimes,
          borderColor: "#4ecdc4",
          backgroundColor: "rgba(78, 205, 196, 0.1)",
          tension: 0.3,
          fill: true,
          pointRadius: 6,
          pointHoverRadius: 8,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { position: "top" },
        tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.raw.toFixed(2)}ms` } },
      },
      scales: {
        y: { title: { display: true, text: "Время (мс)" }, beginAtZero: true },
        x: { title: { display: true, text: "Размер графа (тыс. вершин)" } },
      },
    },
  });
  
  // График ускорения
  if (speedupChart) {
    speedupChart.destroy();
  }
  
  const speedupCtx = document.getElementById("speedupChart").getContext("2d");
  speedupChart = new Chart(speedupCtx, {
    type: "bar",
    data: {
      labels: sizes.map(s => `${s/1000}k`),
      datasets: [
        {
          label: "Ускорение (x)",
          data: speedups,
          backgroundColor: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
          borderRadius: 8,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { position: "top" },
        tooltip: { callbacks: { label: (ctx) => `${ctx.raw.toFixed(2)}x быстрее` } },
      },
      scales: {
        y: { title: { display: true, text: "Ускорение (раз)" }, beginAtZero: true },
        x: { title: { display: true, text: "Размер графа (тыс. вершин)" } },
      },
    },
  });
}

function addResultRow(result) {
  const tr = document.createElement("tr");
  tr.style.animation = "fadeIn 0.3s ease-out";
  
  const speedupClass = result.speedup > 2 ? "badge-success" : "";
  const speedupText = result.speedup > 2 
    ? `🚀 ${result.speedup.toFixed(2)}x` 
    : `${result.speedup.toFixed(2)}x`;
  
  tr.innerHTML = `
    <td><strong>${result.nodeCount.toLocaleString()}</strong></td>
    <td>${result.edgeCount.toLocaleString()}</td>
    <td>${formatMs(result.jsMs)}</td>
    <td>${formatMs(result.wasmMs)}</td>
    <td><span class="${speedupClass}" style="font-weight: bold;">${speedupText}</span></td>
    <td><span class="${result.same ? 'badge-success' : 'badge-error'}">${result.same ? "✓ OK" : "✗ MISMATCH"}</span></td>
  `;
  resultsEl.appendChild(tr);
  
  // Если это первая запись, очищаем заглушку
  if (resultsEl.children.length === 1 && resultsEl.children[0].cells.length === 6) {
    resultsEl.innerHTML = "";
    resultsEl.appendChild(tr);
  }
}

async function runBenchmark() {
  runBtn.disabled = true;
  statusEl.innerHTML = '<span class="spinner"></span><span>Инициализация WASM...</span>';
  resultsEl.innerHTML = "";
  logContent.innerHTML = "";
  results = [];

  try {
    await init();
    appendLog("✅ WASM модуль успешно загружен");
  } catch (err) {
    appendLog(`❌ Ошибка загрузки WASM: ${err.message}`);
    statusEl.innerHTML = "❌ Ошибка загрузки WASM";
    runBtn.disabled = false;
    return;
  }

  for (const nodeCount of TEST_SIZES) {
    statusEl.innerHTML = `<span class="spinner"></span><span>Генерация графа (${nodeCount.toLocaleString()} вершин)...</span>`;
    appendLog(`📊 Генерация графа с ${nodeCount.toLocaleString()} вершинами...`);
    
    const graph = generateRoadGraph(nodeCount, EDGES_PER_NODE);
    const start = 0;
    const goal = nodeCount - 1;

    appendLog(`🎯 Тест: V=${graph.nodeCount.toLocaleString()}, E=${graph.edgeCount.toLocaleString()}, start=${start}, goal=${goal}`);

    statusEl.innerHTML = `<span class="spinner"></span><span>JS вычисление (${nodeCount.toLocaleString()})...</span>`;
    const t1 = nowMs();
    const jsDist = dijkstraJs(
      graph.nodeCount,
      graph.offsets,
      graph.to,
      graph.weights,
      start,
      goal
    );
    const jsMs = nowMs() - t1;

    statusEl.innerHTML = `<span class="spinner"></span><span>WASM вычисление (${nodeCount.toLocaleString()})...</span>`;
    const t2 = nowMs();
    const wasmDist = shortest_path_dijkstra(
      graph.nodeCount,
      graph.offsets,
      graph.to,
      graph.weights,
      start,
      goal
    );
    const wasmMs = nowMs() - t2;

    const same = Math.abs(jsDist - wasmDist) < 1e-9;
    const speedup = jsMs / wasmMs;
    
    const resultData = {
      nodeCount: graph.nodeCount,
      edgeCount: graph.edgeCount,
      jsMs,
      wasmMs,
      speedup,
      same,
    };
    
    results.push(resultData);
    addResultRow(resultData);
    
    const speedupEmoji = speedup > 2 ? "🚀" : speedup > 1.5 ? "⚡" : "📊";
    appendLog(
      `${speedupEmoji} JS=${formatMs(jsMs)}ms, WASM=${formatMs(wasmMs)}ms, distance=${jsDist.toFixed(4)}, speedup=${speedup.toFixed(2)}x ${same ? "✓" : "❌"}`
    );
    
    // Маленькая пауза для UI
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  updateStats();
  updateCharts();
  
  statusEl.innerHTML = "✅ Тестирование завершено!";
  appendLog("🎉 Бенчмарк успешно завершён!");
  runBtn.disabled = false;
}

// Логирование ошибок
runBtn.addEventListener("click", () => {
  runBenchmark().catch((err) => {
    statusEl.innerHTML = "❌ Ошибка при выполнении";
    runBtn.disabled = false;
    appendLog(`🔥 ОШИБКА: ${err instanceof Error ? err.message : String(err)}`);
    console.error(err);
  });
});

// Сворачивание лога
logHeader.addEventListener("click", () => {
  const logContentEl = document.getElementById("logContent");
  const isCollapsed = logContentEl.classList.contains("collapsed");
  
  if (isCollapsed) {
    logContentEl.classList.remove("collapsed");
    logToggle.textContent = "▼";
  } else {
    logContentEl.classList.add("collapsed");
    logToggle.textContent = "▲";
  }
});

// Инициализация
appendLog("💡 Готов к запуску. Нажмите 'Запустить бенчмарк'");
