let allAssignments = []; 
let allEmployees = []; 
let AUTH_TOKEN = localStorage.getItem('token');

document.addEventListener("DOMContentLoaded", async () => {
    if (!AUTH_TOKEN) { window.logout(); return; }

    const newAssignmentForm = document.getElementById("newAssignmentForm");
    if (newAssignmentForm) { newAssignmentForm.addEventListener("submit", handleNewAssignment); }

    const returnForm = document.getElementById("returnForm");
    if (returnForm) { returnForm.addEventListener("submit", handleReturn); }

    const transferForm = document.getElementById("transferForm");
    if (transferForm) { transferForm.addEventListener("submit", handleTransferAssignment); }

    document.getElementById('statusFilter').addEventListener('change', applyFilters);
    document.getElementById('employeeFilter').addEventListener('change', applyFilters);
    document.getElementById('equipmentTypeFilter').addEventListener('change', applyFilters);
    document.getElementById('clearFiltersButton').addEventListener('click', clearFilters);

    const searchInput = document.getElementById("searchInput");
    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            clearTimeout(e.target.searchTimeout);
            e.target.searchTimeout = setTimeout(() => applyFilters(), 300);
        });
    }
    await initializePageData();
});

function getAuthHeaders(includeContentType = true) {
    const headers = { 'Authorization': `Bearer ${AUTH_TOKEN}` };
    if (includeContentType) {
        headers['Content-Type'] = 'application/json';
    }
    return headers;
}

async function initializePageData() {
    try {
        const [assignRes, empRes] = await Promise.all([
            fetch('http://localhost:3000/api/assignments', { headers: getAuthHeaders(false) }),
            fetch('http://localhost:3000/api/employees', { headers: getAuthHeaders(false) })
        ]);
        if (assignRes.status === 401 || empRes.status === 401) { window.logout(); return; }

        allAssignments = await assignRes.json();
        allEmployees = await empRes.json();
        populateEmployeeFilter();
        populateEquipmentTypeFilter();
        
        await populateModalDropdowns();
    
        populateReturnDropdowns(allAssignments);

        document.getElementById('statusFilter').value = "Asignado";
        
        applyFilters();
    } catch (error) {
        console.error("Error inicializando la página:", error);
        window.showAlert("No se pudieron cargar los datos de la página.", "error");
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
    const types = ["Laptop", "PC", "Teclado", "Mouse", "Monitor", "Impresora", "Telefono"];
    types.forEach(type => {
        const option = new Option(type, type);
        equipmentSelect.add(option);
    });
}

function applyFilters() {
    const status = document.getElementById('statusFilter').value;
    const employeeId = document.getElementById('employeeFilter').value;
    const type = document.getElementById('equipmentTypeFilter').value;
    const searchQuery = document.getElementById('searchInput').value.toLowerCase();

    let filteredAssignments = [...allAssignments];

    if (status) {
        filteredAssignments = filteredAssignments.filter(a => a.estado === status);
    }
    if (employeeId) {
        filteredAssignments = filteredAssignments.filter(a => a.id_empleado == employeeId);
    }
    if (type) {
        filteredAssignments = filteredAssignments.filter(a => a.equipo_tipo === type);
    }

    if (searchQuery) {
        filteredAssignments = filteredAssignments.filter(a => {
            const searchString = `
                ${a.equipo_marca} 
                ${a.equipo_modelo} 
                ${a.empleado_nombre} 
                ${a.notas || ''}
            `.toLowerCase();
            return searchString.includes(searchQuery);
        });
    }

    renderAssignmentsTable(filteredAssignments);
}

function clearFilters() {
    document.getElementById('statusFilter').value = "";
    document.getElementById('employeeFilter').value = "";
    document.getElementById('equipmentTypeFilter').value = "";
    document.getElementById('searchInput').value = ""; 
    applyFilters(); 
}


function renderAssignmentsTable(assignments) {
    const tbody = document.getElementById("assignmentTableBody");
    if (!tbody) return;

    if (assignments.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center;">No hay asignaciones que coincidan con los filtros.</td></tr>`;
        return;
    }

    tbody.innerHTML = assignments.map(a => {
        let displayStatus = a.estado;
        let badgeColorClass = 'status-assigned';
        
        if (a.estado === 'Devuelto') {
            displayStatus = 'Reparado'; 
            badgeColorClass = 'status-reparado'; 
        }
        
        return `
        <tr>
            <td>
                <strong>${a.equipo_marca} ${a.equipo_modelo}</strong><br>
                <small>${a.equipo_modelo}</small>
            </td>
            <td>${a.empleado_nombre}</td>
            <td>${window.formatDate(a.fecha_asignacion)}</td>
            <td>${a.fecha_devolucion ? window.formatDate(a.fecha_devolucion) : '-'}</td>
            <td><span class="status-badge ${badgeColorClass}">${displayStatus}</span></td>
            <td>${a.notas || '-'}</td>
            <td>
                ${a.estado === 'Asignado' 
                    ? `<button class="btn btn-outline btn-sm" onclick="openReturnModal(${a.id_asignacion}, ${a.id_equipo})">Devolver</button>` 
                    : '✔️'}
            </td>
        </tr>
        `}).join('');
}

async function populateModalDropdowns() {
    console.log("=== INICIO populateModalDropdowns ===");

    try {
        console.log("Llamando a API: /api/equipments");
        const eqRes = await fetch('http://localhost:3000/api/equipments', { 
            headers: getAuthHeaders(false) 
        });

        console.log("Estado respuesta:", eqRes.status);

        let equipments;
        try {
            equipments = await eqRes.json();
        } catch (e) {
            console.error("Error parseando JSON:", e);
            return;
        }

        console.log("Equipos recibidos:", equipments);
        console.log("Tipos:", equipments.map(e => ({
            id: e.id_equipo,
            estado_inicial: e.estado_inicial,
            marca: e.marca,
            modelo: e.modelo
        })));

        const equipmentSelect = document.getElementById("assignmentEquipment");
        console.log("assignmentEquipment select:", equipmentSelect);

        if (!equipmentSelect) {
            console.error("❌ ERROR: No se encontró #assignmentEquipment en el DOM.");
            return;
        }

        equipmentSelect.innerHTML = '<option value="">Seleccionar equipo disponible</option>';

        const filtrados = equipments.filter(eq => {
            const val = eq.estado?.trim().toLowerCase();
            console.log(`Equipo ${eq.id_equipo} estado normalizado:`, val);
            return val === 'sin asignar';
        });

        console.log("Equipos después del filtro 'Sin Asignar':", filtrados);

        filtrados.forEach(eq => {
            console.log(`Agregando opción: ${eq.marca} ${eq.modelo} (${eq.nro_serie})`);
            const option = new Option(`${eq.marca} ${eq.modelo} (${eq.nro_serie})`, eq.id_equipo);
            equipmentSelect.add(option);
        });

        const employeeSelect = document.getElementById("assignmentEmployee");
        const transferEmployeeSelect = document.getElementById("transferEmployee");

        console.log("assignmentEmployee select:", employeeSelect);
        console.log("transferEmployee select:", transferEmployeeSelect);

        if (!employeeSelect || !transferEmployeeSelect) {
            console.error("❌ ERROR: No se encontraron selects de empleados.");
            return;
        }

        employeeSelect.innerHTML = '<option value="">Seleccionar empleado</option>'; 
        transferEmployeeSelect.innerHTML = '<option value="">Seleccionar nuevo técnico...</option>';

        console.log("allEmployees:", allEmployees);

        allEmployees
            .filter(emp => {
                const activo = emp.estado?.trim().toLowerCase() === 'activo';
                console.log(`Empleado ${emp.id_empleado} estado normalizado:`, emp.estado?.trim().toLowerCase(), "=>", activo);
                return activo;
            })
            .forEach(emp => {
                console.log(`Agregando empleado: ${emp.nombre_completo}`);
                const option = new Option(emp.nombre_completo, emp.id_empleado);
                const optionClone = option.cloneNode(true); 
                employeeSelect.add(option);
                transferEmployeeSelect.add(optionClone);
            });

    } catch (error) {
        console.error("❌ Error poblando dropdowns:", error);
    }

    console.log("=== FIN populateModalDropdowns ===");
}


function populateReturnDropdowns(assignments) {
    const returnSelect = document.getElementById("returnAssignment");
    const transferSelect = document.getElementById("transferAssignment");
    console.log(assignments)
    if (!returnSelect || !transferSelect) return;

    returnSelect.innerHTML = '<option value="">Seleccionar asignación a devolver</option>';
    transferSelect.innerHTML = '<option value="">Seleccionar asignación a transferir</option>';

    assignments
        .filter(a => a.estado === 'Asignado')
        .forEach(a => {
            const optionText = `${a.equipo_marca} ${a.equipo_modelo} (a ${a.empleado_nombre})`;
            
            const optionReturn = new Option(optionText, a.id_asignacion);
            optionReturn.dataset.equipmentId = a.id_equipo; 
            returnSelect.add(optionReturn);

            const optionTransfer = new Option(optionText, a.id_asignacion);
            optionTransfer.dataset.currentEmployeeId = a.id_empleado;
            transferSelect.add(optionTransfer); 
        });
}


async function handleNewAssignment(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
        id_empleado: formData.get('employeeId'),
        id_equipo: formData.get('equipmentId'),
        notas: formData.get('observations')
    };
    try {
        const response = await fetch('http://localhost:3000/api/assignments', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(data)
        });
        if (response.status === 401) { window.logout(); return; }
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Error');
        
        window.showAlert("Equipo asignado correctamente ✅", "success");
        closeNewAssignmentModal();
        e.target.reset();
        await initializePageData();
    } catch (error) {
        window.showAlert(`Error: ${error.message}`, "error");
    }
}

async function handleReturn(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const assignmentId = formData.get('assignmentId');
    const returnCondition = formData.get('condition');
    const select = document.getElementById("returnAssignment");
    const selectedOption = select.options[select.selectedIndex];
    const equipmentId = selectedOption.dataset.equipmentId;

    if (!assignmentId || !returnCondition || !equipmentId) {
        window.showAlert("Por favor, seleccione una asignación y el estado del equipo.", "error");
        return;
    }
    try {
        const response = await fetch(`http://localhost:3000/api/assignments/return/${assignmentId}`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify({ 
                estado_equipo: returnCondition,
                id_equipo: equipmentId
             })
        });
        if (response.status === 401) { window.logout(); return; }
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Error');
        
        window.showAlert("Devolución registrada correctamente 🔄", "success");
        closeReturnModal();
        e.target.reset();
        await initializePageData();
    } catch (error) {
        window.showAlert(`Error: ${error.message}`, "error");
    }
}

async function handleTransferAssignment(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const assignmentId = formData.get('assignmentId');
    const newEmployeeId = formData.get('newEmployeeId');
    
    const data = {
        newEmployeeId: newEmployeeId,
        notas: formData.get('notas')
    };

    const assignSelect = document.getElementById('transferAssignment');
    const currentEmployeeId = assignSelect.options[assignSelect.selectedIndex]?.dataset.currentEmployeeId;

    if (newEmployeeId === currentEmployeeId) {
        window.showAlert("El técnico de destino es el mismo que el actual.", "error");
        return;
    }

    try {
        const response = await fetch(`http://localhost:3000/api/assignments/transfer/${assignmentId}`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify(data)
        });

        if (response.status === 401) { window.logout(); return; }
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Error al transferir');

        window.showAlert("Equipo transferido exitosamente 🔄", "success");
        closeTransferModal();
        e.target.reset();
        await initializePageData();

    } catch (error) {
        window.showAlert(`Error: ${error.message}`, "error");
    }
}

function openModal(id) { document.getElementById(id).classList.add("show"); }
function closeModal(id) { document.getElementById(id).classList.remove("show"); }

function openNewAssignmentModal() { 
    openModal("newAssignmentModal"); 
}
function closeNewAssignmentModal() { 
    closeModal("newAssignmentModal"); 
    document.getElementById("newAssignmentForm").reset();
}

function openReturnModal(assignmentId = null, equipmentId = null) {
    if (assignmentId && equipmentId) {
        const select = document.getElementById("returnAssignment");
        select.value = assignmentId;
        const option = select.options[select.selectedIndex];
        if (option) {
             option.dataset.equipmentId = equipmentId;
        }
    }
    openModal("returnModal");
}
function closeReturnModal() { 
    closeModal("returnModal"); 
    document.getElementById("returnForm").reset();
}

function openTransferModal() { 
    if (document.getElementById("transferEmployee").options.length <= 1) {
        populateModalDropdowns();
    }
    if (document.getElementById("transferAssignment").options.length <= 1) {
        populateReturnDropdowns(allAssignments);
    }
    openModal("transferModal"); 
}
function closeTransferModal() { 
    closeModal("transferModal"); 
    document.getElementById("transferForm").reset();
}


function openAssignModal() { 
    openModal("assignModal"); 
}
function closeAssignModal() { 
    closeModal("assignModal"); 
    document.getElementById("assignForm").reset();
}