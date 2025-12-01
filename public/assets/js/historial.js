const itemsPerPage = 10;
let currentPage = 1;
let allMovements = [];
let token = localStorage.getItem('token');

document.addEventListener('DOMContentLoaded', () => {
    if (!token) { window.logout(); return; }
    loadInitialData();
    setupEventListeners();
});

function setupEventListeners() {
    document.getElementById('typeFilter').addEventListener('change', resetPageAndApplyFilters);
    document.getElementById('employeeFilter').addEventListener('change', resetPageAndApplyFilters);
    
    document.getElementById('dateFromFilter').addEventListener('change', resetPageAndApplyFilters);
    document.getElementById('dateToFilter').addEventListener('change', resetPageAndApplyFilters);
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

async function loadInitialData() {
    try {
        const response = await fetch('http://localhost:3000/api/movements', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.status === 401) { window.logout(); return; }
        if (!response.ok) throw new Error('Error al cargar historial');
        
        allMovements = await response.json();
        populateEmployeeFilter(allMovements);
        applyFilters();
        
    } catch (error) {
        console.error("Error al cargar historial:", error);
        document.getElementById('historyTimeline').innerHTML = '<p class="no-results">Error al cargar el historial desde el servidor.</p>';
    }
}

function populateEmployeeFilter(data) {
    const employeeFilter = document.getElementById('employeeFilter');
    employeeFilter.innerHTML = '<option value="">Todos los empleados</option>';
    
    const employees = new Set();
    data.forEach(item => {
        if (item.employeeName) employees.add(item.employeeName);
        if (item.performedBy) employees.add(item.performedBy);
    });
    
    [...employees].sort().forEach(employee => {
        const option = new Option(employee, employee);
        employeeFilter.appendChild(option);
    });
}

function applyFilters() {
    const typeFilter = document.getElementById('typeFilter').value;
    const employeeFilter = document.getElementById('employeeFilter').value;
    const searchInput = document.getElementById('searchInput').value.toLowerCase();

    const dateFrom = document.getElementById('dateFromFilter').value;
    const dateTo = document.getElementById('dateToFilter').value;

    const fromDate = dateFrom ? new Date(dateFrom + 'T00:00:00') : null;
    const toDate = dateTo ? new Date(dateTo + 'T23:59:59') : null;

    const filteredData = allMovements.filter(item => {
        if (typeFilter && item.type !== typeFilter) return false;
        if (employeeFilter && item.employeeName !== employeeFilter && item.performedBy !== employeeFilter) return false;
        
        if (searchInput) {
            const description = `${item.marca || ''} ${item.modelo || ''} ${item.notas || ''}`.toLowerCase();
            if (!description.includes(searchInput)) return false;
        }

        const itemDate = new Date(item.date);
        
        if (fromDate && itemDate < fromDate) {
            return false;
        }
        if (toDate && itemDate > toDate) {
            return false;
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
        timelineContainer.innerHTML = '<p class="no-results" style="text-align: center; padding: 2rem;">No se encontraron movimientos con los filtros aplicados.</p>';
        renderPagination(0, 0);
        return;
    } 
    
    timelineContainer.innerHTML = paginatedData.map(item => {
        const date = new Date(item.date);
        const datePart = date.toLocaleDateString('es-ES');
        const timePart = date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
        const title = getEventTypeLabel(item.type);
        const description = item.type === 'assignment' 
            ? `Asignado a ${item.employeeName}` 
            : `Devuelto por ${item.employeeName || 'N/A'}`;
        const target = `${item.marca || 'Equipo'} ${item.modelo || ''}`;
        return `
            <div class="timeline-item ${item.type}">
                <div class="timeline-content ${item.type}">
                    <div class="timeline-header">
                        <span class="timeline-title">${title}</span>
                        <span class="timeline-time">${datePart} ${timePart}</span>
                    </div>
                    <p class="timeline-description">${description}</p>
                    <div class="timeline-details">
                        <span class="timeline-equipment">🏷️ Equipo: ${target}</span>
                        <span class="timeline-user">👤 Por: ${item.performedBy || 'Sistema'}</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
    
    renderPagination(data.length, totalPages);
}

function getEventTypeLabel(type) {
    const labels = { 
        'assignment': 'Asignación de Equipo', 
        'return': 'Devolución de Equipo', 
        'maintenance': 'Mantenimiento',
        'registration': 'Registro de Equipo'
    };
    return labels[type] || 'Movimiento';
}

function renderPagination(totalItems, totalPages) {
    const paginationContainer = document.getElementById('pagination');
    paginationContainer.innerHTML = ''; 
    
    if (totalPages <= 1) return;
    

    paginationContainer.innerHTML += `
        <button class="btn btn-outline btn-sm" 
                onclick="goToPage(${currentPage - 1})" 
                ${currentPage === 1 ? 'disabled' : ''}>
            ← Anterior
        </button>`;
    
 
    paginationContainer.innerHTML += `<span style="margin: 0 1rem;">Página ${currentPage} de ${totalPages}</span>`;
    
  
    paginationContainer.innerHTML += `
        <button class="btn btn-outline btn-sm" 
                onclick="goToPage(${currentPage + 1})" 
                ${currentPage === totalPages ? 'disabled' : ''}>
            Siguiente →
        </button>`;
}


window.goToPage = (page) => {
    if (page < 1) page = 1;
    currentPage = page;
    applyFilters();
}

function clearFilters() {
    document.getElementById('typeFilter').value = '';
    document.getElementById('employeeFilter').value = '';
    document.getElementById('searchInput').value = '';
    document.getElementById('dateFromFilter').value = '';
    document.getElementById('dateToFilter').value = '';

    currentPage = 1;
    applyFilters();
    showAlert("Filtros limpiados 🗑️", "info");
}