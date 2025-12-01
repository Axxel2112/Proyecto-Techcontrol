const itemsPerPage = 10;
let currentPage = 1;
let allMovements = [];
let token = localStorage.getItem('token');

document.addEventListener('DOMContentLoaded', () => {
    if (!token) { window.logout(); return; }
    loadMyHistory();
    setupEventListeners();
});

function setupEventListeners() {
    document.getElementById('typeFilter').addEventListener('change', resetPageAndApplyFilters);
    document.getElementById('searchInput').addEventListener('input', (e) => {
        clearTimeout(e.target.searchTimeout);
        e.target.searchTimeout = setTimeout(resetPageAndApplyFilters, 300);
    });
    window.clearFilters = clearFilters;
}

function resetPageAndApplyFilters() {
    currentPage = 1;
    applyFilters();
}

async function loadMyHistory() {
    try {
        const response = await fetch('http://localhost:3000/api/movements/my', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.status === 401) { window.logout(); return; }
        if (!response.ok) throw new Error('Error al cargar historial');
        
        allMovements = await response.json();
        applyFilters(); 
        
    } catch (error) {
        console.error("Error al cargar mi historial:", error);
        document.getElementById('historyTimeline').innerHTML = '<p class="no-results">Error al cargar tu historial desde el servidor.</p>';
    }
}

function applyFilters() {
    const typeFilter = document.getElementById('typeFilter').value;
    const searchInput = document.getElementById('searchInput').value.toLowerCase();

    const filteredData = allMovements.filter(item => {
        if (typeFilter && item.type !== typeFilter) return false;
        if (searchInput) {
            const description = `${item.marca || ''} ${item.modelo || ''}`.toLowerCase();
            if (!description.includes(searchInput)) return false;
        }
        return true;
    });
    renderHistoryTimeline(filteredData);
}

function renderHistoryTimeline(data) {
    const timelineContainer = document.getElementById('historyTimeline');
    const totalPages = Math.ceil(data.length / itemsPerPage);
    currentPage = Math.min(currentPage, totalPages > 0 ? totalPages : 1);
    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    const paginatedData = data.slice(start, end);

    if (paginatedData.length === 0) {
        timelineContainer.innerHTML = '<p class="no-results">No se encontraron movimientos con los filtros aplicados.</p>';
        return;
    } 
    
    timelineContainer.innerHTML = paginatedData.map(item => {
        const date = new Date(item.date);
        const datePart = date.toLocaleDateString('es-ES');
        const timePart = date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
        const title = getEventTypeLabel(item.type);
        const description = item.type === 'assignment' 
            ? `Recibiste el equipo.` 
            : `Devolviste el equipo.`;
        const target = `${item.marca || 'Equipo'} ${item.modelo || ''}`;
        
        return `
            <div class="timeline-item type-${item.type}">
                <div class="timeline-dot"></div>
                <div class="timeline-content">
                    <span class="timeline-date">${datePart} <small>${timePart}</small></span>
                    <h4 class="timeline-title">${title}</h4>
                    <p class="timeline-description">${description}</p>
                    <div class="timeline-meta"><span>🏷️ Equipo: ${target}</span></div>
                </div>
            </div>
        `;
    }).join('');
    renderPagination(data.length, totalPages);
}

function getEventTypeLabel(type) {
    const labels = { 'assignment': 'Asignación de Equipo', 'return': 'Devolución de Equipo', 'maintenance': 'Mantenimiento' };
    return labels[type] || 'Movimiento';
}

function renderPagination(totalItems, totalPages) {
    const paginationContainer = document.getElementById('pagination');
    paginationContainer.innerHTML = '';
    if (totalPages <= 1) return;
    
    paginationContainer.innerHTML += `<button class="btn btn-outline btn-sm" onclick="goToPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>Anterior</button>`;
    
    paginationContainer.innerHTML += `<span style="margin: 0 1rem;">Página ${currentPage} de ${totalPages}</span>`;
    
    paginationContainer.innerHTML += `<button class="btn btn-outline btn-sm" onclick="goToPage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>Siguiente</button>`;
}

window.goToPage = (page) => {
    currentPage = page;
    applyFilters();
}

function clearFilters() {
    document.getElementById('typeFilter').value = '';
    document.getElementById('searchInput').value = '';
    currentPage = 1;
    applyFilters();
    showAlert("Filtros limpiados 🗑️", "info");
}

function showAlert(message, type = "info") {
  const container = document.querySelector(".content");
  if (!container) return;
  const alert = document.createElement("div");
  alert.className = `alert alert-${type}`;
  alert.innerHTML = `<span>${message}</span>`;
  container.insertBefore(alert, container.firstChild);
  setTimeout(() => { alert.remove(); }, 4000);
}