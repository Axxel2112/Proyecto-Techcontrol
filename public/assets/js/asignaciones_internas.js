let allAssignments = [];
let allEmployees = [];
let allInternalAssets = [];
const API_URL = 'http://localhost:3000/api/asignaciones-internas';

document.addEventListener("DOMContentLoaded", async () => {
    const token = localStorage.getItem('token');
    if (!token) { window.logout(); return; }
    window.AUTH_TOKEN = token;
    
    document.getElementById("newAssignmentForm")?.addEventListener("submit", handleNewAssignment);
    document.getElementById("returnForm")?.addEventListener("submit", handleReturn);
    document.getElementById('statusFilter').addEventListener('change', applyFilters);
    document.getElementById('employeeFilter').addEventListener('change', applyFilters);
    document.getElementById('equipmentTypeFilter').addEventListener('change', applyFilters);
    document.getElementById('clearFiltersButton').addEventListener('click', clearFilters);
    
    await initializePageData();
});

function getAuthHeaders(includeContentType = true) {
    const headers = { 'Authorization': `Bearer ${window.AUTH_TOKEN}` };
    if (includeContentType) headers['Content-Type'] = 'application/json';
    return headers;
}


async function initializePageData() {
    try {
        const [assignRes, empRes, assetRes] = await Promise.all([
            fetch(API_URL, { headers: getAuthHeaders(false) }),
            fetch('http://localhost:3000/api/employees', { headers: getAuthHeaders(false) }),
            fetch('http://localhost:3000/api/activos-internos', { headers: getAuthHeaders(false) }) // <-- Cargar activos
        ]);

        if (assignRes.status === 401) { window.logout(); return; }

        allAssignments = await assignRes.json();
        allEmployees = await empRes.json();
        allInternalAssets = await assetRes.json();

        populateEmployeeFilter();
        populateEquipmentTypeFilter();
        populateModalDropdowns(); 
        populateReturnDropdown(allAssignments);

        document.getElementById('statusFilter').value = "Asignado";
        applyFilters();

    } catch (error) {
        console.error("Error inicializando la página:", error);
        showAlert("No se pudieron cargar los datos de la página.", "error");
    }
}

function populateEmployeeFilter() {
    const employeeSelect = document.getElementById("employeeFilter");
    allEmployees.forEach(emp => {
        const option = new Option(emp.nombre_completo, emp.id_empleado);
        employeeSelect.add(option);
    });
}

function populateEquipmentTypeFilter() {
    const equipmentSelect = document.getElementById("equipmentTypeFilter");
    const types = ["Laptop", "PC", "Monitor", "Telefono"];
    types.forEach(type => {
        const option = new Option(type, type);
        equipmentSelect.add(option);
    });
}

function applyFilters() {
    const status = document.getElementById('statusFilter').value;
    const employeeId = document.getElementById('employeeFilter').value;
    const type = document.getElementById('equipmentTypeFilter').value;

    let filteredAssignments = [...allAssignments];

    if (status) {
        filteredAssignments = filteredAssignments.filter(a => a.estado === status);
    }
    if (employeeId) {
        filteredAssignments = filteredAssignments.filter(a => a.id_empleado == employeeId);
    }
    if (type) {
        filteredAssignments = filteredAssignments.filter(a => a.activo_tipo === type);
    }

    renderAssignmentsTable(filteredAssignments);
}

function clearFilters() {
    document.getElementById('statusFilter').value = "";
    document.getElementById('employeeFilter').value = "";
    document.getElementById('equipmentTypeFilter').value = "";
    applyFilters(); 
}

function renderAssignmentsTable(assignments) {
    const tbody = document.getElementById("assignmentTableBody");
    if (!tbody) return;

    if (assignments.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center;">No hay préstamos que coincidan con los filtros.</td></tr>`;
        return;
    }

    tbody.innerHTML = assignments.map(a => `
        <tr>
            <td>${a.activo_marca} ${a.activo_modelo}</td>
            <td>${a.empleado_nombre}</td>
            <td>${formatDate(a.fecha_asignacion)}</td>
            <td>${a.fecha_devolucion ? formatDate(a.fecha_devolucion) : '-'}</td>
            <td><span class="status-badge status-${a.estado.toLowerCase()}">${a.estado}</span></td>
            <td>${a.notas || '-'}</td>
            <td>
                ${a.estado === 'Asignado' 
                    ? `<button class="btn btn-outline btn-sm" onclick="openReturnModal(${a.id_asignacion_int}, ${a.id_activo})">Devolver</button>` 
                    : '-'}
            </td>
        </tr>
    `).join('');
}

function populateModalDropdowns() {
    const equipmentSelect = document.getElementById("assignmentEquipment");
    equipmentSelect.innerHTML = '<option value="">Seleccionar activo disponible</option>'; 
    allInternalAssets
        .filter(a => a.estado === 'Disponible')
        .forEach(a => {
            const option = new Option(`${a.marca} ${a.modelo} (${a.nro_serie})`, a.id_activo);
            equipmentSelect.add(option);
        });

    const employeeSelect = document.getElementById("assignmentEmployee");
    employeeSelect.innerHTML = '<option value="">Seleccionar empleado</option>'; 
    allEmployees 
        .filter(emp => emp.estado === 'Activo')
        .forEach(emp => {
            const option = new Option(emp.nombre_completo, emp.id_empleado);
            employeeSelect.add(option);
        });
}

function populateReturnDropdown(assignments) {
    const returnSelect = document.getElementById("returnAssignment");
    if (!returnSelect) return;
    returnSelect.innerHTML = '<option value="">Seleccionar préstamo a devolver</option>'; 
    
    assignments
        .filter(a => a.estado === 'Asignado')
        .forEach(a => {
            const option = new Option(
                `${a.activo_marca} ${a.activo_modelo} (a ${a.empleado_nombre})`, 
                a.id_asignacion_int
            );
            option.dataset.assetId = a.id_activo;
            returnSelect.add(option);
        });
}

async function handleNewAssignment(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
        id_empleado: formData.get('id_empleado'),
        id_activo: formData.get('id_activo'),
        notas: formData.get('notas')
    };
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(data)
        });
        if (response.status === 401) { window.logout(); return; }
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Error');
        
        showAlert("Activo asignado correctamente ✅", "success");
        closeNewAssignmentModal();
        e.target.reset();
        await initializePageData();
    } catch (error) {
        showAlert(`Error: ${error.message}`, "error");
    }
}

async function handleReturn(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const assignmentId = formData.get('id_asignacion_int');
    const returnCondition = formData.get('condition'); 
    const select = document.getElementById("returnAssignment");
    const selectedOption = select.options[select.selectedIndex];
    const assetId = selectedOption.dataset.assetId;

    if (!assignmentId || !returnCondition || !assetId) {
        showAlert("Por favor, seleccione un préstamo y el estado del activo.", "error");
        return;
    }
    try {
        const response = await fetch(`${API_URL}/return/${assignmentId}`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify({ 
                estado_activo: returnCondition,
                id_activo: assetId
            })
        });
        if (response.status === 401) { window.logout(); return; }
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Error');
        
        showAlert("Devolución registrada correctamente 🔄", "success");
        closeReturnModal();
        e.target.reset();
        await initializePageData();
    } catch (error) {
        showAlert(`Error: ${error.message}`, "error");
    }
}

function openModal(id) { document.getElementById(id).classList.add("show"); }
function closeModal(id) { document.getElementById(id).classList.remove("show"); }
function openNewAssignmentModal() { openModal("newAssignmentModal"); }
function closeNewAssignmentModal() { closeModal("newAssignmentModal"); }
function openReturnModal(assignmentId = null, assetId = null) {
    if (assignmentId && assetId) {
        const select = document.getElementById("returnAssignment");
        select.value = assignmentId;
        const option = select.options[select.selectedIndex];
        if (option) {
             option.dataset.assetId = assetId;
        }
    }
    openModal("returnModal");
}
function closeReturnModal() { closeModal("returnModal"); }