
document.addEventListener("DOMContentLoaded", () => {
    loadAllTickets();
});

async function loadAllTickets() {
    const tbody = document.getElementById("ticketsTableBody");
    if (!tbody) return;
    
    tbody.innerHTML = '<tr><td colspan="5">Cargando tickets...</td></tr>';
    
    const token = localStorage.getItem('token');
    if (!token) {
        window.logout();
        return;
    }

    try {
        const response = await fetch('http://localhost:3000/api/problems', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 401) { window.logout(); return; }
        if (response.status === 403) { 
             tbody.innerHTML = '<tr><td colspan="5" style="color: red;">No tienes permiso de Administrador para ver esto.</td></tr>';
             return;
        }
        if (!response.ok) throw new Error('Error al cargar los tickets');

        const tickets = await response.json();

        if (tickets.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No hay tickets de soporte abiertos.</td></tr>';
            return;
        }

        tbody.innerHTML = tickets.map(ticket => `
            <tr>
                <td>${ticket.reportado_por}</td>
                <td>${ticket.marca} ${ticket.modelo} (N/S: ${ticket.nro_serie})</td>
                <td>${ticket.descripcion}</td>
                <td>${formatDate(ticket.fecha_reporte)}</td>
                <td>
                    <select class="status-select status-${ticket.estado.replace(' ', '.')}" 
                            data-ticket-id="${ticket.id_problema}" 
                            data-equipment-id="${ticket.id_equipo}"
                            onchange="handleChangeStatus(this)">
                        <option value="Abierto" ${ticket.estado === 'Abierto' ? 'selected' : ''}>Abierto</option>
                        <option value="En Proceso" ${ticket.estado === 'En Proceso' ? 'selected' : ''}>En Proceso</option>
                        <option value="Resuelto" ${ticket.estado === 'Resuelto' ? 'selected' : ''}>Resuelto</option>
                    </select>
                </td>
            </tr>
        `).join('');

    } catch (error) {
        console.error("Error cargando tickets:", error);
        showAlert("No se pudieron cargar los tickets.", "error", "alert-container-local");
    }
}

async function handleChangeStatus(selectElement) {
    const newStatus = selectElement.value;
    const ticketId = selectElement.dataset.ticketId;
    const equipmentId = selectElement.dataset.equipmentId;
    const token = localStorage.getItem('token');


    selectElement.className = `status-select status-${newStatus.replace(' ', '.')}`;

    try {
        const response = await fetch(`http://localhost:3000/api/problems/${ticketId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ newStatus, equipmentId })
        });

        if (response.status === 401) { window.logout(); return; }
        
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Error al actualizar');

        showAlert("Estado del ticket actualizado.", "success", "alert-container-local");
        
       
        if (newStatus === 'Resuelto') {
            loadAllTickets(); 
        }

    } catch (error) {
        console.error("Error al actualizar estado:", error);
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
  setTimeout(() => { alert.remove(); }, 4000);
}