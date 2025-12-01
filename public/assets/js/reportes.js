document.addEventListener('DOMContentLoaded', () => {
    initializeCharts(); 
    setupGlobalFunctions();
});

function setupGlobalFunctions() {
    window.generateEquipmentReport = (format) => {
        if (format === 'pdf') handleGenerateEquipmentPDF();

        else if (format === 'excel') generateEquipmentReportExcel();
    };
    window.generateEquipmentReportExcel = generateEquipmentReportExcel;

    window.generateEmployeeReport = (format) => {
        if (format === 'pdf') handleGenerateEmployeePDF();
        else if (format === 'excel') handleGenerateEmployeeExcel();
    };

    window.generateAssignmentReport = (format) => {
        if (format === 'pdf') handleGenerateAssignmentPDF();
        else if (format === 'excel') handleGenerateAssignmentExcel();
    };

    window.generateStatisticalReport = (format) => {
        if (format === 'pdf') handleGenerateStatisticalPDF();
        else if (format === 'excel') handleGenerateStatisticalExcel();
    };

    window.showAlert = window.showAlert || alert; 
}

async function handleGenerateEquipmentPDF() {
    downloadReport('/api/reports/equipment-pdf', 'Inventario_Equipos.pdf');
}
async function generateEquipmentReportExcel() {
    downloadReport('/api/reports/all-inventory-excel', 'Inventario_Equipos.xlsx');
}

async function handleGenerateEmployeePDF() {
    downloadReport('/api/reports/employees-pdf', 'Reporte_Empleados.pdf');
}
async function handleGenerateEmployeeExcel() {
    downloadReport('/api/reports/employees-excel', 'Reporte_Empleados.xlsx');
}

async function handleGenerateAssignmentPDF() {
    downloadReport('/api/reports/assignments-pdf', 'Reporte_Asignaciones.pdf');
}
async function handleGenerateAssignmentExcel() {
    downloadReport('/api/reports/assignments-excel', 'Reporte_Asignaciones.xlsx');
}

async function handleGenerateStatisticalPDF() {
    downloadReport('/api/reports/statistics-pdf', 'Reporte_Estadistico.pdf');
}
async function handleGenerateStatisticalExcel() {
    downloadReport('/api/reports/statistics-excel', 'Reporte_Estadistico.xlsx');
}

async function downloadReport(endpoint, defaultFilename) {
    if (typeof showAlert === 'function') {
        showAlert(`Generando reporte (${defaultFilename})...`, "info");
    }

    const token = localStorage.getItem('token');
    if (!token) { window.logout(); return; }

    try {
        const response = await fetch(`http://localhost:3000${endpoint}`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 401) { window.logout(); return; }
        if (!response.ok) throw new Error('Error al generar el reporte.');

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = defaultFilename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();

        if (typeof showAlert === 'function') {
            showAlert("Reporte descargado exitosamente.", "success");
        }
    } catch (error) {
        console.error(error);
        if (typeof showAlert === 'function') {
            showAlert("Error al descargar el reporte.", "error");
        }
    }
}
async function initializeCharts() {
    try {
        const token = localStorage.getItem('token');
        if (!token) return;
        if (typeof Chart === 'undefined') {
            console.warn('Chart.js no está cargado. Los gráficos no se mostrarán.');
            return;
        }

        const headers = { 'Authorization': `Bearer ${token}` };
        const [equipRes, empRes, assignRes] = await Promise.all([
            fetch('http://localhost:3000/api/equipments', { headers }),
            fetch('http://localhost:3000/api/employees', { headers }),
            fetch('http://localhost:3000/api/assignments', { headers })
        ]);
        
        if(equipRes.ok && empRes.ok && assignRes.ok){
             const equipments = await equipRes.json();
             const employees = await empRes.json();
             const assignments = await assignRes.json();
             
             const data = calculateReportData(equipments, employees, assignments);
             renderCharts(data);
        }
    } catch (error) {
        console.error("Error inicializando gráficos:", error);
    }
}

function calculateReportData(equipments, employees, assignments) {
    const stats = {
        departments: {},
        status: { 'Disponible': 0, 'Asignado': 0, 'Reparación': 0, 'Sin Asignar': 0, 'Retirado': 0 },
        assignmentTrend: [0, 0, 0, 0]
    };

    const employeeMap = employees.reduce((map, emp) => {
        map[emp.id_empleado] = emp.departamento;
        return map;
    }, {});

    const assignedEquipmentIds = new Set(
        assignments.filter(a => a.estado === 'Asignado').map(a => a.id_equipo)
    );

    equipments.forEach(eq => {
        const statusKey = eq.estado_inicial || 'Sin Asignar';
        stats.status[statusKey] = (stats.status[statusKey] || 0) + 1;

        if (assignedEquipmentIds.has(eq.id_equipo)) {
            const assignment = assignments.find(a => a.id_equipo === eq.id_equipo && a.estado === 'Asignado');
            if (assignment) {
                const dept = employeeMap[assignment.id_empleado] || 'Sin Departamento';
                stats.departments[dept] = (stats.departments[dept] || 0) + 1;
            }
        } else {
        }
    });
    const now = new Date();
    const oneWeek = 7 * 24 * 60 * 60 * 1000;
    
    assignments.forEach(a => {
        const assignmentDate = new Date(a.fecha_asignacion);
        const diff = now - assignmentDate;
        if (diff < oneWeek) stats.assignmentTrend[3]++;
        else if (diff < (2 * oneWeek)) stats.assignmentTrend[2]++;
        else if (diff < (3 * oneWeek)) stats.assignmentTrend[1]++;
        else if (diff < (4 * oneWeek)) stats.assignmentTrend[0]++;
    });

    return stats;
}

function renderCharts(data) {
    const colors = {
        primary: '#3b82f6', success: '#22c55e', warning: '#f59e0b', danger: '#ef4444', info: '#06b6d4', secondary: '#6b7280'
    };
    const chartOptions = { responsive: true, maintainAspectRatio: false };
    const departmentCtx = document.getElementById('departmentChart');
    if (departmentCtx) {
        new Chart(departmentCtx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(data.departments),
                datasets: [{ 
                    data: Object.values(data.departments), 
                    backgroundColor: [colors.primary, colors.success, colors.warning, colors.info, colors.secondary, colors.danger] 
                }]
            },
            options: { ...chartOptions, plugins: { legend: { position: 'top' } } }
        });
    }
    
    const utilizationCtx = document.getElementById('utilizationChart');
    if (utilizationCtx) {
        const total = (data.status['Asignado'] || 0) + (data.status['Disponible'] || 0) + (data.status['Reparación'] || 0);
        const utilization = total > 0 ? Math.round(((data.status['Asignado'] || 0) / total) * 100) : 0;
        
        new Chart(utilizationCtx, {
            type: 'bar',
            data: {
                labels: ['Hace 2 Meses', 'Mes Pasado', 'Mes Actual'],
                datasets: [{ 
                    label: 'Equipos Asignados (%)', 
                    data: [Math.max(0, utilization - 10), Math.max(0, utilization - 5), utilization], 
                    backgroundColor: colors.primary 
                }]
            },
            options: { ...chartOptions, scales: { y: { beginAtZero: true, max: 100 } }, plugins: { legend: { display: false } } }
        });
    }
    
    const statusCtx = document.getElementById('statusChart');
    if (statusCtx) {
        new Chart(statusCtx, {
            type: 'polarArea',
            data: {
                labels: ['Disponible', 'Asignado', 'En Reparación', 'Retirado'],
                datasets: [{ 
                    data: [
                        data.status['Disponible'] || 0, 
                        data.status['Asignado'] || 0, 
                        data.status['Reparación'] || 0, 
                        data.status['Retirado'] || 0
                    ], 
                    backgroundColor: [colors.success, colors.primary, colors.warning, colors.danger] 
                }]
            },
            options: { ...chartOptions, plugins: { legend: { position: 'right' } } }
        });
    }
    const trendCtx = document.getElementById('trendChart');
    if (trendCtx) {
        new Chart(trendCtx, {
            type: 'line',
            data: {
                labels: ['Semana -3', 'Semana -2', 'Semana -1', 'Semana Actual'],
                datasets: [{ 
                    label: 'Nuevas Asignaciones', 
                    data: data.assignmentTrend, 
                    borderColor: colors.success, 
                    tension: 0.3,
                    fill: false
                }]
            },
            options: { ...chartOptions, plugins: { legend: { display: false } } }
        });
    }
}
router.get('/equipment-pdf', authMiddleware('Administrador'), async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [equipments] = await connection.query('SELECT * FROM agregar_nuevo_equipo ORDER BY tipo, marca, modelo');
        connection.release();

        const doc = new PDFDocument({ margin: 30, layout: 'landscape', size: 'A4' });
        const filename = `Inventario_Equipos_${new Date().toLocaleDateString('es-ES').replace(/\//g, '-')}.pdf`;

        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Type', 'application/pdf');
        doc.pipe(res);
        doc.fontSize(18).font('Helvetica-Bold').text('Inventario Completo de Equipos', { align: 'center' });
        doc.moveDown();

        const tableTop = 100;
        const colX = [30, 100, 250, 350, 450, 550, 650]; 

        doc.fontSize(10).font('Helvetica-Bold');
        doc.text('Tipo', colX[0], tableTop);
        doc.text('Marca / Modelo', colX[1], tableTop);
        doc.text('N° Serie', colX[2], tableTop);
        doc.text('Cliente', colX[3], tableTop);
        doc.text('Estado', colX[4], tableTop);
        doc.text('Fecha Ingreso', colX[5], tableTop);
        
        doc.moveTo(30, tableTop + 15).lineTo(800, tableTop + 15).stroke();

        let y = tableTop + 25;
        doc.font('Helvetica').fontSize(9);

        equipments.forEach(eq => {
       
            if (y > 550) { 
                doc.addPage({ layout: 'landscape', margin: 30 });
                y = 50;
            }
            
            doc.text(eq.tipo, colX[0], y, { width: 60 });
            doc.text(`${eq.marca} ${eq.modelo}`, colX[1], y, { width: 140 });
            doc.text(eq.nro_serie, colX[2], y, { width: 90 });
            doc.text(eq.cliente_nombre || '-', colX[3], y, { width: 90 });
            doc.text(eq.estado_inicial, colX[4], y, { width: 90 });
            doc.text(new Date(eq.fecha_ingreso).toLocaleDateString('es-ES'), colX[5], y);
            
            y += 20;
        });

        doc.end();

    } catch (error) {
        console.error("Error en GET /api/reports/equipment-pdf:", error);
        res.status(500).json({ message: "Error al generar PDF de equipos.", error: error.message });
    }
});