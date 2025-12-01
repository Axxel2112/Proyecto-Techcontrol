document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('currentUser') || '{}');
    if (!token) { window.logout(); return; }

    window.AUTH_TOKEN = token;

    const welcome = document.getElementById('welcome-message');
    if (welcome && user.name) {
        welcome.textContent = `Bienvenido, ${user.name.split(' ')[0]}`;
    }

    loadMyEquipment();
    loadMyActivity();
    
    const reportForm = document.getElementById("reportProblemForm");
    if(reportForm) {
        reportForm.addEventListener("submit", handleReportSubmit);
    }
});

function getAuthHeaders(includeContentType = true) {
    const headers = { 'Authorization': `Bearer ${window.AUTH_TOKEN}` };
    if (includeContentType) {
        headers['Content-Type'] = 'application/json';
    }
    return headers;
}

async function loadMyEquipment() {
    const listContainer = document.getElementById("my-equipment-list");
    const statTotal = document.getElementById("stat-total-equipos");
    if (!listContainer) return;

    try {
        const response = await fetch('http://localhost:3000/api/equipments/my', {
            headers: getAuthHeaders(false)
        });
        
        if (response.status === 401) { window.logout(); return; }
        if (!response.ok) throw new Error('Error al cargar equipos');
        
        const equipments = await response.json();

        if (statTotal) {
            statTotal.textContent = equipments.length;
        }

        if (equipments.length === 0) {
            listContainer.innerHTML = `<p class="empty-state">No tienes equipos asignados actualmente.</p>`;
            return;
        }

        listContainer.innerHTML = equipments.map(eq => {
            const statusClass = (eq.estado_inicial || 'disponible').toLowerCase().replace(' ', '-');
            let actionButtons = '';
            if (statusClass === 'asignado') {
                actionButtons = `
                    <button class="btn btn-danger btn-sm" onclick="openReportModal(${eq.id_equipo}, '${eq.marca} ${eq.modelo}')">
                        ⚠️ Reportar Problema
                    </button>
                    <button class="btn btn-success btn-sm" onclick="handleCompleteTask(${eq.id_equipo}, '${eq.marca} ${eq.modelo}')">
                        ✅ Finalizar Tarea
                    </button>
                `;
            } else if (statusClass === 'en-reparación') {
                 actionButtons = `
                    <button class="btn btn-success btn-sm" onclick="handleCompleteTask(${eq.id_equipo}, '${eq.marca} ${eq.modelo}')">
                        ✅ Finalizar Tarea
                    </button>
                `;
            }

            return `
            <div class="equipment-item">
                <div class="equipment-photo">
                    ${eq.foto_equipo ? `<img src="${eq.foto_equipo}" alt="${eq.modelo}">` : '💻'}
                </div>
                <div class="equipment-details">
                    <span class="equipment-name">${eq.marca} ${eq.modelo}</span>
                    <span class="equipment-serial">N/S: ${eq.nro_serie}</span>
                </div>
                <div class="equipment-status">
                    <span class="status-badge status-${statusClass}">${statusClass === 'asignado' ? 'Pendiente' : eq.estado_inicial}</span>
                </div>
                <div class="equipment-actions">
                    ${actionButtons}
                </div>
            </div>
            `;
        }).join('');

    } catch (error) {
        console.error("Error cargando mis equipos:", error);
        listContainer.innerHTML = `<p class="empty-state" style="color: red;">No se pudieron cargar tus equipos.</p>`;
    }
}
async function loadMyActivity() {
    const activityList = document.getElementById("activityList");
    if (!activityList) return;
    
    activityList.innerHTML = `
        <div class="activity-item"><div class="activity-avatar">💻</div><div class="activity-content"><div class="activity-text">Recibiste <strong>Laptop Dell XPS 13</strong></div><div class="activity-time">Hace 2 semanas</div></div></div>
        <div class="activity-item"><div class="activity-avatar">🖥️</div><div class="activity-content"><div class="activity-text">Recibiste <strong>Monitor LG 24'</strong></div><div class="activity-time">Hace 1 mes</div></div></div>`;
    
    const statProblemas = document.getElementById("stat-problemas");
    if (statProblemas) {
        statProblemas.textContent = 0;
    }
}

function openReportModal(equipmentId, equipmentName) {
    document.getElementById("reportEquipmentId").value = equipmentId;
    document.getElementById("reportEquipmentName").textContent = equipmentName;
    document.getElementById("reportProblemModal").classList.add("show");
}
function closeReportModal() {
    document.getElementById("reportProblemModal").classList.remove("show");
    document.getElementById("reportProblemForm").reset();
}
async function handleReportSubmit(e) {
    e.preventDefault();
    const btn = document.getElementById("btnReportSubmit");
    btn.disabled = true;
    btn.textContent = "Enviando...";
    const data = {
        equipmentId: document.getElementById("reportEquipmentId").value,
        description: document.getElementById("reportDescription").value
    };
    try {
        const response = await fetch('http://localhost:3000/api/problems', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(data)
        });
        if (response.status === 401) { window.logout(); return; }
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Error al enviar reporte');
        
        showAlert(result.message, "success", "alert-container-local");
        closeReportModal();
        loadMyEquipment();
    } catch (error) {
        console.error("Error al reportar problema:", error);
        showAlert(error.message, "error", "alert-container-local");
    } finally {
        btn.disabled = false;
        btn.textContent = "Enviar Reporte";
    }
}
async function handleCompleteTask(equipmentId, equipmentName) {
    if (!confirm(`¿Estás seguro de que has finalizado la reparación del equipo "${equipmentName}"?\n\nEsta acción lo marcará como "Devuelto" y listo para que el cliente lo retire.`)) {
        return;
    }

    try {
        const response = await fetch(`http://localhost:3000/api/assignments/complete/${equipmentId}`, {
            method: 'PUT',
            headers: getAuthHeaders(false)
        });

        if (response.status === 401) { window.logout(); return; }
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Error al finalizar la tarea');

        showAlert("¡Tarea finalizada exitosamente!", "success", "alert-container-local");
        loadMyEquipment();

    } catch (error) {
        console.error("Error al finalizar tarea:", error);
        showAlert(error.message, "error", "alert-container-local");
    }
}

function showAlert(message, type = "info", containerId = "alert-container-local") {
  const container = document.getElementById(containerId);
  if (!container) return;
  const alert = document.createElement("div");
  alert.className = `alert alert-${type}`;
  alert.innerHTML = `<span>${message}</span>`;
  container.insertBefore(alert, container.firstChild);
  setTimeout(() => { alert.remove(); }, 5000);
}