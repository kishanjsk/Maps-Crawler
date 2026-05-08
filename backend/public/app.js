const form = document.getElementById("crawlForm");
const statusBox = document.getElementById("statusBox");
const venuesBody = document.getElementById("venuesBody");
const refreshBtn = document.getElementById("refreshBtn");
const stopContinuousBtn = document.getElementById("stopContinuousBtn");

function escapeHtml(value) {
  return (value || "")
    .toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function refreshStatus() {
  const res = await fetch("/api/runs/status");
  const data = await res.json();
  statusBox.textContent = JSON.stringify(data, null, 2);
}

async function refreshVenues() {
  const res = await fetch("/api/venues");
  const data = await res.json();

  venuesBody.innerHTML = data.venues
    .slice(0, 300)
    .map(
      (v) => `
      <tr>
        <td>${escapeHtml(v.venueName)}</td>
        <td>${escapeHtml(v.areaLocation)}</td>
        <td>${escapeHtml(v.slotTimings)}</td>
        <td>${escapeHtml(v.pricePerHour)}</td>
        <td>${escapeHtml(v.ownerContact)}</td>
        <td>${escapeHtml(v.status)}</td>
        <td>${escapeHtml(v.notes)}</td>
      </tr>
    `
    )
    .join("");
}

async function refreshAll() {
  await Promise.all([refreshStatus(), refreshVenues()]);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const runMode = document.getElementById("runMode").value;

  const payload = {
    query: document.getElementById("query").value.trim(),
    location: document.getElementById("location").value.trim(),
    depth: Number(document.getElementById("depth").value),
    radiusMeters: Number(document.getElementById("radiusMeters").value),
    provider: document.getElementById("provider").value,
    intervalMinutes: Number(document.getElementById("intervalMinutes").value)
  };

  const endpoint = runMode === "continuous" ? "/api/runs/continuous/start" : "/api/runs/start";
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  if (!res.ok) {
    alert(data.error || "Failed to start crawl");
    return;
  }

  await refreshAll();
});

refreshBtn.addEventListener("click", refreshAll);

stopContinuousBtn.addEventListener("click", async () => {
  await fetch("/api/runs/continuous/stop", { method: "POST" });
  await refreshAll();
});

setInterval(refreshAll, 4000);
refreshAll();
