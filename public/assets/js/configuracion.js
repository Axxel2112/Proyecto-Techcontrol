document.addEventListener("DOMContentLoaded", () => {
  const configManager = {
    init: function () {
      this.loadSystemInfo();
      this.loadUserList();
      this.loadGeneralSettings();
      this.loadAuditLogs(); 
      this.setupEventListeners();
    },

    setupEventListeners: function () {
      const userForm = document.getElementById("addUserForm");
      if (userForm) {
          userForm.addEventListener("submit", (e) => this.handleUserFormSubmit(e));
      }
      const generalForm = document.getElementById("generalConfigForm");
      if (generalForm) {
          generalForm.addEventListener("submit", (e) => this.handleSaveGeneralSettings(e));
      }
      const backupBtn = document.querySelector('button[onclick="createBackup()"]');
      if (backupBtn) {
          backupBtn.setAttribute('onclick', null);
          backupBtn.addEventListener('click', (e) => {
              e.preventDefault();
              this.handleBackup();
          });
      }
    },
    
    getAuthToken: function() { return localStorage.getItem('token'); },

    loadGeneralSettings: async function() {
        try {
            const response = await fetch('http://localhost:3000/api/settings/general', {
                headers: { 'Authorization': `Bearer ${this.getAuthToken()}` }
            });
            const config = await response.json();
            
            if(document.getElementById("companyName")) 
                document.getElementById("companyName").value = config.nombre_empresa || '';
            
            if(document.getElementById("companyAddress")) 
                document.getElementById("companyAddress").value = config.direccion_empresa || '';
                
            if(document.getElementById("companyEmail")) 
                document.getElementById("companyEmail").value = config.email_empresa || '';
                
            if(document.getElementById("companyPhone")) 
                document.getElementById("companyPhone").value = config.telefono_empresa || '';
            
        } catch (error) { 
            console.error("Error cargando configuración:", error); 
        }
    },

    handleSaveGeneralSettings: async function(e) {
        e.preventDefault();
        const formData = new FormData(e.target);
        const data = {
            nombre_empresa: formData.get('companyName'),
            direccion_empresa: formData.get('direccion_empresa'),
            email_empresa: formData.get('email_empresa'),
            telefono_empresa: formData.get('telefono_empresa')
        };

        try {
            const response = await fetch('http://localhost:3000/api/settings/general', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.getAuthToken()}`
                },
                body: JSON.stringify(data)
            });
            
            if(response.ok) {
    this.showAlert("Datos de la empresa actualizados correctamente.", "success");
    
    const sidebarTitle = document.getElementById('app-title');
    if(sidebarTitle && data.nombre_empresa) {
        sidebarTitle.textContent = data.nombre_empresa;
        localStorage.setItem('companyName', data.nombre_empresa); 
    }
    
    this.loadAuditLogs();
            } else {
                this.showAlert("Error al guardar la configuración.", "error");
            }
        } catch (error) { 
            console.error(error);
            this.showAlert("Error de conexión.", "error");
        }
    },
    loadAuditLogs: async function() {
        const tbody = document.getElementById("auditLogsBody");
        if (!tbody) return;

        try {
            const response = await fetch('http://localhost:3000/api/settings/audit-logs', {
                headers: { 'Authorization': `Bearer ${this.getAuthToken()}` }
            });
            const logs = await response.json();

            if (logs.length === 0) {
                tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding: 1rem;">Sin actividad reciente.</td></tr>';
                return;
            }

            tbody.innerHTML = logs.map(log => `
                <tr>
                    <td style="font-size: 0.85rem; color: #666;">
                        ${window.formatDateTime(log.fecha)}
                    </td>
                    <td style="font-weight: 500;">${log.usuario}</td>
                    <td>${log.accion}</td>
                </tr>
            `).join('');
        } catch (error) {
            console.error(error);
            tbody.innerHTML = '<tr><td colspan="3" style="color:red; text-align:center;">Error cargando logs.</td></tr>';
        }
    },

    handleBackup: async function() {
        this.showAlert("Generando respaldo de seguridad...", "info");
        
        try {
            const response = await fetch('http://localhost:3000/api/settings/backup', {
                method: 'GET',
                headers: { 'Authorization': `Bearer ${this.getAuthToken()}` }
            });
            
            if(response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `Respaldo_TechControl_${new Date().toISOString().split('T')[0]}.json`;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                a.remove();
                
                this.showAlert("Respaldo descargado correctamente.", "success");
            } else {
                this.showAlert("Error al generar el archivo de respaldo.", "error");
            }
        } catch (error) { 
            console.error(error); 
            this.showAlert("Error de conexión.", "error");
        }
    },
    loadSystemInfo: async function () {
      try {
        const token = this.getAuthToken();
        if (!token) { window.logout(); return; }
        
        const headers = { 'Authorization': `Bearer ${token}` };
        const [equipRes, empRes, assignRes] = await Promise.all([
          fetch('http://localhost:3000/api/equipments', { headers }),
          fetch('http://localhost:3000/api/employees', { headers }),
          fetch('http://localhost:3000/api/assignments', { headers })
        ]);

        if (equipRes.status === 401) { window.logout(); return; }

        const equipments = await equipRes.json();
        const employees = await empRes.json();
        const assignments = await assignRes.json();

        if(document.getElementById("totalEquipments"))
            document.getElementById("totalEquipments").textContent = equipments.length;
        if(document.getElementById("totalEmployees"))
            document.getElementById("totalEmployees").textContent = employees.length;
        if(document.getElementById("activeAssignments"))
            document.getElementById("activeAssignments").textContent = assignments.filter(a => a.estado === 'Asignado').length;
        
      } catch (error) { console.error("Error cargando info sistema:", error); }
    },

    loadUserList: async function () {
      const userListContainer = document.querySelector(".user-list");
      if (!userListContainer) return;

      try {
        const response = await fetch('http://localhost:3000/api/users', {
            headers: { 'Authorization': `Bearer ${this.getAuthToken()}` }
        });
        
        if (response.status === 403) {
            userListContainer.innerHTML = "<p>No tienes permiso de Administrador.</p>";
            const addBtn = document.querySelector('button[onclick="openAddUserModal()"]');
            if(addBtn) addBtn.style.display = 'none';
            return;
        }
        
        const users = await response.json();
        
        userListContainer.innerHTML = users.map(user => {
            const initials = (user.nombre_completo || user.nombre_usuario).split(" ").map((n) => n[0]).join("").toUpperCase();
            return `
            <div class="user-item">
                <div class="user-info">
                    <div class="user-avatar">${initials}</div>
                    <div class="user-details">
                        <span class="user-name">${user.nombre_completo} (${user.nombre_usuario})</span>
                        <span class="user-role">${user.rol}</span>
                    </div>
                </div>
                <div class="user-actions">
                    <button class="btn btn-outline btn-sm" onclick="configManager.openEditUserModal(${user.id_usuario})">Editar</button>
                    <button class="btn btn-danger btn-sm" onclick="configManager.deleteUser(${user.id_usuario})">Eliminar</button>
                </div>
            </div>
            `;
        }).join("");

      } catch (error) { console.error(error); }
    },

    handleUserFormSubmit: async function (e) {
      e.preventDefault();
      const formData = new FormData(e.target);
      const userId = formData.get('editUserId');

      const data = {
        username: formData.get('newUsername'),
        email: formData.get('newUserEmail'),
        password: formData.get('newUserPassword'),
        name: formData.get('newUsername'),
        role: formData.get('newUserRole')
      };
      
      let url = 'http://localhost:3000/api/users';
      let method = 'POST';

      if (userId) {
        url = `http://localhost:3000/api/users/${userId}`;
        method = 'PUT';
        delete data.password; 
      }

      try {
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.getAuthToken()}`
            },
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        if (!response.ok) throw new Error(result.message);
        
        this.showAlert(userId ? 'Usuario actualizado' : 'Usuario creado', 'success');
        this.closeAddUserModal();
        this.loadUserList();

      } catch (error) {
        this.showAlert(error.message, "error");
      }
    },

    openAddUserModal: function() {
      const form = document.getElementById("addUserForm");
      form.reset();
      document.getElementById('editUserId').value = ''; 
      document.getElementById('addUserModal').querySelector('h2').textContent = 'Agregar Usuario';
      
      const passwordField = document.getElementById('newUserPassword');
      passwordField.disabled = false;
      passwordField.required = true;
      passwordField.parentElement.style.display = 'block';

      document.getElementById('addUserModal').classList.add('show');
    },

    openEditUserModal: async function (id) {
      try {
        const response = await fetch(`http://localhost:3000/api/users/${id}`, {
            headers: { 'Authorization': `Bearer ${this.getAuthToken()}` }
        });
        if (!response.ok) throw new Error('Error cargando usuario');
        
        const user = await response.json();
        
        document.getElementById('editUserId').value = user.id_usuario;
        document.getElementById('newUsername').value = user.nombre_usuario;
        document.getElementById('newUserEmail').value = user.email;
        document.getElementById('newUserRole').value = user.rol;

        const passwordField = document.getElementById('newUserPassword');
        passwordField.disabled = true;
        passwordField.required = false;
        passwordField.parentElement.style.display = 'none';

        document.getElementById('addUserModal').querySelector('h2').textContent = 'Editar Usuario';
        document.getElementById('addUserModal').classList.add('show');

      } catch (error) { this.showAlert(error.message, "error"); }
    },

    closeAddUserModal: function() {
      document.getElementById('addUserModal').classList.remove('show');
      document.getElementById("addUserForm").reset();
    },

    deleteUser: async function (id) {
        if (!confirm('¿Eliminar este usuario permanentemente?')) return;
        
        try {
            const response = await fetch(`http://localhost:3000/api/users/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${this.getAuthToken()}` }
            });
            
            const result = await response.json();
            if (!response.ok) throw new Error(result.message);
            
            this.showAlert("Usuario eliminado.", "success");
            this.loadUserList();
            
        } catch (error) { this.showAlert(error.message, "error"); }
    },

    showAlert: (message, type = "info") => {
      if (window.showAlert) window.showAlert(message, type);
      else alert(message);
    }
  };

  window.configManager = configManager;
  window.openAddUserModal = () => configManager.openAddUserModal();
  window.closeAddUserModal = () => configManager.closeAddUserModal();
  
  configManager.init();
});