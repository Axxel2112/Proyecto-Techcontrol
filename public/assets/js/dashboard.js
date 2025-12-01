document.addEventListener("DOMContentLoaded", () => {
    loadDashboardData();
});

async function loadDashboardData() {
    try {
        const token = localStorage.getItem('token');
        if (!token) {
            window.logout();
            return;
        }
        const headers = { 'Authorization': `Bearer ${token}` };

        const response = await fetch('http://localhost:3000/api/equipments', { headers });
        
        if (response.status === 401) {
             window.logout();
             return;
        }
        if (!response.ok) throw new Error('Error al cargar datos');
        
        const equipments = await response.json();

        const stats = calculateStats(equipments);
        updateStatsCards(stats);

        initializeChart(equipments);

        loadRecentActivity();

    } catch (error) {
        console.error("Error al cargar dashboard:", error);
        showAlert("No se pudieron cargar los datos del dashboard", "error");
    }
}

function calculateStats(equipments) {
  const total = equipments.length;
  const available = equipments.filter((eq) => eq.estado_inicial === "Disponible").length;
  const assigned = equipments.filter((eq) => eq.estado_inicial === "Asignado").length;
  const maintenance = equipments.filter((eq) => eq.estado_inicial === "Reparación").length;
  const today = new Date();
  const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const newThisMonth = equipments.filter((eq) => new Date(eq.fecha_ingreso) >= firstDayOfMonth).length;

  return {
    total, available, assigned, maintenance, newThisMonth,
    availablePercent: total > 0 ? Math.round((available / total) * 100) : 0,
    assignedPercent: total > 0 ? Math.round((assigned / total) * 100) : 0,
    maintenancePercent: total > 0 ? Math.round((maintenance / total) * 100) : 0,
  };
}

function updateStatsCards(stats) {
  document.querySelector('.stats-grid .stat-card:nth-child(1) .stat-value').textContent = stats.total;
  document.querySelector('.stats-grid .stat-card:nth-child(1) .stat-description').textContent = `+${stats.newThisMonth} equipos nuevos este mes`;

  document.querySelector('.stats-grid .stat-card:nth-child(2) .stat-value').textContent = stats.available;
  document.querySelector('.stats-grid .stat-card:nth-child(2) .stat-description').textContent = `${stats.availablePercent}% del total de equipos`;

  document.querySelector('.stats-grid .stat-card:nth-child(3) .stat-value').textContent = stats.assigned;
  document.querySelector('.stats-grid .stat-card:nth-child(3) .stat-description').textContent = `${stats.assignedPercent}% del total de equipos`;

  document.querySelector('.stats-grid .stat-card:nth-child(4) .stat-value').textContent = stats.maintenance;
  document.querySelector('.stats-grid .stat-card:nth-child(4) .stat-description').textContent = `${stats.maintenancePercent}% del total de equipos`;
}

function initializeChart(equipments) {
  const ctx = document.getElementById("equipmentChart");
  if (!ctx) return;
  const chartData = prepareChartData(equipments);
  if (typeof Chart !== "undefined") {
    new Chart(ctx, {
      type: "bar",
      data: {
        labels: chartData.labels,
        datasets: [
          { label: "Disponibles", data: chartData.available, backgroundColor: "#22c55e", borderRadius: 4 },
          { label: "Asignados", data: chartData.assigned, backgroundColor: "#3b82f6", borderRadius: 4 },
          { label: "En Reparación", data: chartData.maintenance, backgroundColor: "#ef4444", borderRadius: 4 },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: "bottom" } },
        scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grid: { color: "#f3f4f6" } } },
      },
    });
  }
}

function prepareChartData(equipments) {
  const types = ["Laptop", "PC", "Teclado", "Mouse", "Monitor", "Impresora", "Telefono"];
  const labels = types.map((type) => capitalizeFirst(type));
  const available = [];
  const assigned = [];
  const maintenance = [];
  types.forEach((type) => {
    const typeEquipments = equipments.filter((eq) => eq.tipo === type);
    available.push(typeEquipments.filter((eq) => eq.estado_inicial === "Disponible").length);
    assigned.push(typeEquipments.filter((eq) => eq.estado_inicial === "Asignado").length);
    maintenance.push(typeEquipments.filter((eq) => eq.estado_inicial === "Reparación").length);
  });
  return { labels, available, assigned, maintenance };
}

async function loadRecentActivity() {
  const activityList = document.getElementById("activityList");
  if (!activityList) return;
  try {
    const token = localStorage.getItem('token');
    const headers = { 'Authorization': `Bearer ${token}` };
    const response = await fetch('http://localhost:3000/api/movements', { headers });
    
    if (response.status === 401) { window.logout(); return; }
    if (!response.ok) throw new Error('Error al cargar actividad');
    
    const recentMovements = await response.json();
    const recent5 = recentMovements.slice(0, 5);

    if (recent5.length === 0) {
      activityList.innerHTML = `<div class="empty-state"><h3>No hay actividad reciente</h3><p>Las asignaciones y devoluciones aparecerán aquí.</p></div>`;
      return;
    }
    activityList.innerHTML = recent5.map((movement) => {
        const timeAgo = getTimeAgo(movement.date);
        let actionText = "";
        switch (movement.type) {
          case "assignment": actionText = `asignó ${movement.marca || ""} ${movement.modelo || "equipo"} a <strong>${movement.employeeName}</strong>`; break;
          case "return": actionText = `registró la devolución de ${movement.marca || ""} ${movement.modelo || "equipo"} de <strong>${movement.employeeName}</strong>`; break;
          default: actionText = `registró un evento para ${movement.marca || ""} ${movement.modelo || "equipo"}`;
        }
        const name = movement.performedBy || "Sistema";
        const initials = name.split(" ").map((n) => n[0]).join("").toUpperCase();
        return `
          <div class="activity-item">
            <div class="activity-avatar">${initials}</div>
            <div class="activity-content">
              <div class="activity-text"><strong>${name}</strong> ${actionText}</div>
              <div class="activity-time">${timeAgo}</div>
            </div>
          </div>`;
      }).join("");
  } catch (error) {
    console.error(error);
    activityList.innerHTML = `<p>Error al cargar actividad.</p>`;
  }
}

function getTimeAgo(date) {
  const now = new Date();
  const past = new Date(date);
  const diffInMinutes = Math.floor((now - past) / (1000 * 60));
  if (diffInMinutes < 1) return "Hace un momento";
  if (diffInMinutes < 60) return `Hace ${diffInMinutes} minuto${diffInMinutes > 1 ? "s" : ""}`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `Hace ${diffInHours} hora${diffInHours > 1 ? "s" : ""}`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `Hace ${diffInDays} día${diffInDays > 1 ? "s" : ""}`;
  return formatDate(date);
}