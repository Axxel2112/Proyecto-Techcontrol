document.addEventListener("DOMContentLoaded", () => {
    
    loadMyProfile();

    const passwordForm = document.getElementById("changePasswordForm");
    if (passwordForm) {
        passwordForm.addEventListener("submit", handleChangePassword);
    }

    const contactForm = document.getElementById("contactInfoForm");
    if (contactForm) {
        contactForm.addEventListener("submit", handleContactInfo);
    }

    const notifyForm = document.getElementById("notificationForm");
    if (notifyForm) {
        notifyForm.addEventListener("submit", handleNotifications);
    }
});

function getAuthToken() {
    return localStorage.getItem('token');
}

async function loadMyProfile() {
    const token = getAuthToken();
    if (!token) { window.logout(); return; }

    try {
        const response = await fetch('http://localhost:3000/api/perfil', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.status === 401) { window.logout(); return; }
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Error al cargar');
        
        document.getElementById("employeePhone").value = data.telefono || '';
        document.getElementById("notifyOnAssign").checked = data.notify_on_assign;
        document.getElementById("notifyOnReport").checked = data.notify_on_report;

        const userName = data.nombre_completo || 'Técnico';
        const userEmail = data.email || 'Sin email';
        const userInitials = userName.split(" ").map((n) => n[0]).join("").toUpperCase() || 'T';

        document.getElementById("profile-name").textContent = userName;
        document.getElementById("profile-email").textContent = userEmail;
        document.getElementById("profile-avatar").textContent = userInitials;

        const headerUsername = document.getElementById("header-username");
        const headerEmail = document.getElementById("header-email");
        const headerAvatar = document.getElementById("header-avatar");

        if (headerUsername) headerUsername.textContent = userName;
        if (headerEmail) headerEmail.textContent = userEmail;
        if (headerAvatar) headerAvatar.textContent = userInitials;

    } catch (error) {
        console.error("Error cargando perfil:", error);
        window.showAlert("No se pudo cargar tu información de perfil.", "error");
    }
}

async function handleContactInfo(e) {
    e.preventDefault();
    const token = getAuthToken();
    const telefono = document.getElementById("employeePhone").value;
    try {
        const response = await fetch('http://localhost:3000/api/perfil/contact', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ telefono: telefono })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message);

        window.showAlert(result.message, "success");
    } catch (error) {
        window.showAlert(error.message, "error");
    }
}

async function handleNotifications(e) {
    e.preventDefault();
    const token = getAuthToken();
    const notifyOnAssign = document.getElementById("notifyOnAssign").checked;
    const notifyOnReport = document.getElementById("notifyOnReport").checked;

    try {
        const response = await fetch('http://localhost:3000/api/perfil/notifications', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ 
                notifyOnAssign: notifyOnAssign,
                notifyOnReport: notifyOnReport
            })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message);
        

        window.showAlert(result.message, "success");
    } catch (error) {
        window.showAlert(error.message, "error");
    }
}


async function handleChangePassword(e) {
    e.preventDefault();
    const btn = document.getElementById("btnChangePassword");
    btn.disabled = true;
    btn.textContent = "Actualizando...";

    const currentPassword = document.getElementById("currentPassword").value;
    const newPassword = document.getElementById("newPassword").value;
    const token = getAuthToken();
    if (!token) { window.logout(); return; }

    try {
        const response = await fetch('http://localhost:3000/api/auth/change-password', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ currentPassword, newPassword })
        });
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.message || 'Error al actualizar');
        }

        window.showAlert(result.message, "success");
        e.target.reset(); 
        closeChangePasswordModal();
    } catch (error) {
        console.error("Error al cambiar contraseña:", error);
        window.showAlert(error.message, "error");
    } finally {
        btn.disabled = false;
        btn.textContent = "Actualizar Contraseña";
    }
}

window.openChangePasswordModal = () => {
    document.getElementById('changePasswordForm').reset();
    document.getElementById('changePasswordModal').classList.add('show');
}
window.closeChangePasswordModal = () => {
    document.getElementById('changePasswordModal').classList.remove('show');
}
