document.addEventListener("DOMContentLoaded", () => {
    loadMyEquipmentList();
});

async function loadMyEquipmentList() {
    const tbody = document.getElementById("equipmentTableBody");
    if (!tbody) return;

    const token = localStorage.getItem('token');
    if (!token) {
        window.logout();
        return;
    }

    try {
        const response = await fetch('http://localhost:3000/api/equipments/my', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 401) {
            window.logout();
            return;
        }
        if (!response.ok) {
            throw new Error('Error al cargar equipos');
        }

        const equipments = await response.json();

        if (equipments.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No tienes equipos asignados.</td></tr>`;
            return;
        }

        tbody.innerHTML = equipments.map(eq => {
            const statusClass = (eq.estado_inicial || 'disponible').toLowerCase();
            return `
            <tr>
                <td>
                    ${eq.foto_equipo
                        ? `<img src="${eq.foto_equipo}" alt="${eq.modelo}" class="equipment-photo">`
                        : `<div class="equipment-photo-placeholder">📷</div>`
                    }
                </td>
                <td>${capitalizeFirst(eq.tipo)}</td>
                <td>${eq.marca}</td>
                <td>${eq.modelo}</td>
                <td>${eq.nro_serie}</td>
                <td>
                    <span class="status-badge status-${statusClass}">
                        <span class="status-dot ${statusClass}"></span>
                        ${eq.estado_inicial}
                    </span>
                </td>
                <td>${formatDate(eq.fecha_ingreso)}</td> 
                </tr>
            `;
        }).join('');

    } catch (error) {
        console.error("Error cargando mis equipos:", error);
        showAlert("No se pudieron cargar tus equipos.", "error", "alert-container-local");
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state" style="color: red;">Error al cargar equipos.</td></tr>`;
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