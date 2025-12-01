document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('token');
    if (!token) {
        window.logout();
        return;
    }
    window.AUTH_TOKEN = token;
    loadAllStats();
    
    const btn = document.getElementById('btnGenerarHistorial');
    if (btn) {
        btn.addEventListener('click', handleGenerateReport);
    }
});

function getAuthHeaders(includeContentType = true) {
    const headers = { 'Authorization': `Bearer ${window.AUTH_TOKEN}` };
     if (includeContentType) {
        headers['Content-Type'] = 'application/json';
    }
    return headers;
}

async function loadAllStats() {
    try {
        const [assignStatsRes, problemStatsRes] = await Promise.all([
            fetch('http://localhost:3000/api/assignments/my/stats', { headers: getAuthHeaders() }),
            fetch('http://localhost:3000/api/problems/my/stats', { headers: getAuthHeaders() })
        ]);

        if (assignStatsRes.status === 401 || problemStatsRes.status === 401) {
            window.logout();
            return;
        }

        const assignStats = await assignStatsRes.json();
        const problemStats = await problemStatsRes.json();

        document.getElementById('stat-asignadas').textContent = problemStats.asignacionesActivas;
        document.getElementById('stat-completadas').textContent = assignStats.reparacionesEsteMes;
        document.getElementById('stat-promedio').textContent = assignStats.promedioDias;
        document.getElementById('stat-tickets').textContent = problemStats.ticketsAbiertos;

    } catch (error) {
        console.error("Error cargando estadísticas:", error);
        showAlert("No se pudieron cargar las estadísticas.", "error", "alert-container-local");
    }
}

async function handleGenerateReport(event) {
    const btn = event.target;
    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Generando...";

    showAlert("Generando reporte PDF, por favor espera...", "info", "alert-container-local");

    try {
        const response = await fetch('http://localhost:3000/api/reports/my-history-pdf', {
            method: 'GET',
            headers: getAuthHeaders(false) 
        });

        if (response.status === 401) { window.logout(); return; }
        if (response.status === 404) {
             const err = await response.json();
             throw new Error(err.message || 'Datos de empleado no encontrados.');
        }
        if (!response.ok) {
            throw new Error('Error en el servidor al generar el PDF.');
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');

        a.style.display = 'none';
        a.href = url;

        const contentDisposition = response.headers.get('content-disposition');
        let filename = 'historial_reparaciones.pdf';
        if (contentDisposition) {
            const match = contentDisposition.match(/filename="(.+?)"/);
            if (match) {
                filename = match[1];
            }
        }
        a.download = filename;
        
        document.body.appendChild(a);
        a.click();
        

        window.URL.revokeObjectURL(url);
        a.remove();

        showAlert("Reporte PDF generado exitosamente.", "success", "alert-container-local");

    } catch (error) {
        console.error("Error generando reporte:", error);
        showAlert(error.message, "error", "alert-container-local");
    } finally {
        btn.disabled = false;
        btn.textContent = originalText;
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