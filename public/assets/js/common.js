document.addEventListener("DOMContentLoaded", () => {
  initUI();
  initSocketIO();
  loadCompanyTitle();
});

function initUI() {
  setupMobileMenu();
  setupSearch();
  setupNotifications();
}

async function loadCompanyTitle() {
    const titleElement = document.getElementById("app-title");
    if (!titleElement) return;

    const cachedName = localStorage.getItem('companyName');
    if (cachedName) {
        titleElement.textContent = cachedName;
    }

    try {
        const token = localStorage.getItem('token');
        if (!token) return;

        const response = await fetch('http://localhost:3000/api/settings/general', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.ok) {
            const config = await response.json();
            if (config.nombre_empresa) {

                titleElement.textContent = config.nombre_empresa;
                localStorage.setItem('companyName', config.nombre_empresa);
            }
        }
    } catch (error) {
        console.error("Error cargando nombre de empresa:", error);
    }
}

function setupMobileMenu() {
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const sidebar = document.getElementById("sidebar");

  if (mobileMenuBtn && sidebar) {
    mobileMenuBtn.addEventListener("click", () => {
      sidebar.classList.toggle("open");
      document.body.classList.toggle("sidebar-open");

      let overlay = document.querySelector(".sidebar-overlay");
      if (!overlay) {
        overlay = document.createElement("div");
        overlay.className = "sidebar-overlay";
        document.body.appendChild(overlay);

        overlay.addEventListener("click", () => {
          sidebar.classList.remove("open");
          document.body.classList.remove("sidebar-open");
          overlay.classList.remove("show");
        });
      }
      overlay.classList.toggle("show");
    });
  }
}

function setupSearch() {
  const searchInput = document.querySelector(".search-input");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      clearTimeout(searchInput.searchTimeout);
      searchInput.searchTimeout = setTimeout(() => {
        handleSearch(e.target.value);
      }, 300);
    });
  }
}

function handleSearch(query) { 
    console.log("Searching for:", query); 
}
function setupNotifications() {
    const notificationBtn = document.querySelector(".notification-btn");
    const badge = document.querySelector(".notification-badge");

    if (!notificationBtn || !badge) return; 

    let currentCount = parseInt(localStorage.getItem('notificationCount')) || 0;
    if (currentCount > 0) {
        badge.textContent = currentCount;
        badge.style.display = 'block';
    } else {
        badge.style.display = 'none';
    }

    notificationBtn.addEventListener("click", () => {
        currentCount = 0;
        localStorage.setItem('notificationCount', '0'); 
        badge.textContent = '0';
        badge.style.display = 'none'; 
        
        alert("Notificaciones (simuladas):\n- (Contador reseteado)");
    });
}

function initSocketIO() {
    const token = localStorage.getItem('token');
    if (!token) { return; }

    let userId = null;

    try {
        const payload = parseJwt(token);
        userId = payload.id;
    } catch (e) {
        console.error("Token inválido o corrupto, limpiando sesión:", e);
        window.logout(); 
        return;
    }

    if (!userId) {
        console.error("No se pudo encontrar el ID de usuario en el token.");
        return;
    }

    window.socket = io("http://localhost:3000");

    window.socket.on('connect', () => {
        console.log(`[Socket.IO] Conectado (ID: ${window.socket.id}).`);
        window.socket.emit('userLoggedIn', { userId: userId });
        window.socket.on('newProblemAlert', (data) => {
            if (window.showAlert) {
                window.showAlert(data.message, "warning"); 
            }
            
            const badge = document.querySelector(".notification-badge");
            if (badge) {
                let currentCount = parseInt(localStorage.getItem('notificationCount')) || 0;
                currentCount++;
                localStorage.setItem('notificationCount', currentCount.toString());
                badge.textContent = currentCount;
                badge.style.display = 'block'; 
            }
        });
    });

    window.socket.on('disconnect', () => {
        console.log('[Socket.IO] Desconectado del servidor.');
    });
}

function parseJwt(token) {
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));

        return JSON.parse(jsonPayload);
    } catch (e) {
        throw new Error('Invalid token');
    }
}
function formatDate(date) {
  if (!date) return '-';
  return new Date(date).toLocaleDateString("es-ES", {
    year: "numeric", month: "2-digit", day: "2-digit",
  });
}

function formatDateTime(date) {
  if (!date) return '-';
  return new Date(date).toLocaleString("es-ES", {
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit",
  });
}

function showAlert(message, type = "info") {
  let alertContainer = document.getElementById("alert-container");
  if (!alertContainer) {
      alertContainer = document.querySelector(".content");
  }
  if (!alertContainer) { 
      alertContainer = document.body;
  }
  
  const alert = document.createElement("div");
  alert.className = `alert alert-${type}`;
  alert.innerHTML = `<span>${getAlertIcon(type)}</span> <span>${message}</span>`;
  alertContainer.insertBefore(alert, alertContainer.firstChild);
  
  setTimeout(() => { 
      alert.style.opacity = '0';
      setTimeout(() => alert.remove(), 500);
  }, 5000);
}

function getAlertIcon(type) {
  const icons = { success: "✅", error: "❌", warning: "⚠️", info: "ℹ️" };
  return icons[type] || icons.info;
}

function capitalizeFirst(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

window.formatDate = formatDate;
window.formatDateTime = formatDateTime;
window.showAlert = showAlert;
window.capitalizeFirst = capitalizeFirst;