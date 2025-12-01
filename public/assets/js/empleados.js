document.addEventListener("DOMContentLoaded", () => {
  
  const empleadosManager = {
    token: localStorage.getItem('token'), 
    allEmployees: [], 
    userPresenceMap: new Map(), 
    onlineStatusMap: new Map(),

    init: function () {
      if (!this.token) { window.logout(); return; } 
      this.loadEmployees();
      this.setupEventListeners();
      this.setupSocketListeners(); 
    },

    getAuthHeaders: function(includeContentType = true) {
        const headers = { 'Authorization': `Bearer ${this.token}` };
        if (includeContentType) {
            headers['Content-Type'] = 'application/json';
        }
        return headers;
    },

    setupEventListeners: function () {
      const addForm = document.getElementById("addEmployeeForm");
      if (addForm) { 
          addForm.addEventListener("submit", (e) => this.handleAddEmployee(e)); 
          
          const emailInput = document.getElementById('employeeEmail');
          emailInput.addEventListener('blur', () => this.validateEmailOnBlur(emailInput));
      }
      
      const editForm = document.getElementById("editEmployeeForm");
      if (editForm) { editForm.addEventListener("submit", (e) => this.handleEditEmployee(e)); }
      
      document.getElementById('departmentFilter').addEventListener('change', () => this.applyFilters());
      document.getElementById('statusFilter').addEventListener('change', () => this.applyFilters());
    },
    
    validateEmailOnBlur: async function(emailInput) {
        const email = emailInput.value;
        const errorMsg = document.getElementById('emailErrorMsg');
        const submitBtn = document.querySelector('#addEmployeeForm button[type="submit"]');

        if (email.length < 5 || !email.includes('@')) {
            errorMsg.style.display = 'none';
            submitBtn.disabled = false;
            return;
        }

        try {
            const response = await fetch(`http://localhost:3000/api/check/email?email=${encodeURIComponent(email)}`);
            const data = await response.json();

            if (data.exists) {
                errorMsg.style.display = 'block';
                submitBtn.disabled = true;
            } else {
                errorMsg.style.display = 'none';
                submitBtn.disabled = false;
            }
        } catch (error) {
            console.error("Error validando email:", error);
            errorMsg.style.display = 'none';
            submitBtn.disabled = false;
        }
    },

    setupSocketListeners: function() {
        setTimeout(() => {
            if (window.socket) {
                window.socket.on('presenceUpdate', (onlineUserIds) => {
                    this.onlineStatusMap.clear();
                    onlineUserIds.forEach(id => this.onlineStatusMap.set(id, true));
                    this.applyFilters(); 
                });
            } else {
                this.setupSocketListeners(); 
            }
        }, 500);
    },

    loadEmployees: async function () {
      try {
        const response = await fetch('http://localhost:3000/api/employees', {
            headers: this.getAuthHeaders(false)
        });
        if (response.status === 401) { window.logout(); return; }
        if (!response.ok) throw new Error('No se pudo conectar con el servidor.');
        
        const employees = await response.json();
        
        this.allEmployees = employees;
        
        this.userPresenceMap.clear();
        this.allEmployees.forEach(emp => {
            if (emp.id_usuario) {
                this.userPresenceMap.set(emp.id_empleado, emp.id_usuario);
            }
        });

        this.applyFilters();
        
      } catch (error) {
        console.error("Error al cargar empleados:", error);
        this.showErrorInTable("Error al cargar empleados. Revisa si el backend está funcionando.");
      }
    },

    applyFilters: function() {
        const deptFilter = document.getElementById('departmentFilter').value;
        const statusFilter = document.getElementById('statusFilter').value;

        let filteredEmployees = [...this.allEmployees]; 

        if (deptFilter) {
            filteredEmployees = filteredEmployees.filter(emp => emp.departamento === deptFilter);
        }
        if (statusFilter) {
            filteredEmployees = filteredEmployees.filter(emp => emp.estado === statusFilter);
        }

        this.renderEmployees(filteredEmployees);
    },
    
    clearFilters: function() {
        document.getElementById('departmentFilter').value = "";
        document.getElementById('statusFilter').value = "";
        this.applyFilters(); 
    },

    renderEmployees: function (employees) {
      const tbody = document.getElementById("employeeTableBody");
      if (!tbody) return;
      
      if (employees.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; padding: 2rem;">No se encontraron empleados que coincidan con los filtros.</td></tr>`;
        return;
      }
      
      tbody.innerHTML = employees.map(employee => {
          
          const userId = this.userPresenceMap.get(employee.id_empleado);
          const isOnline = userId ? this.onlineStatusMap.has(userId) : false;
          
          const statusIcon = `
            <span class="status-icon" 
                  style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background-color: ${isOnline ? '#22c55e' : '#9ca3af'};" 
                  title="${isOnline ? 'Conectado' : 'Desconectado'}">
            </span>
          `;
          
          return `
            <tr data-employee-id="${employee.id_empleado}"> 
              <td>${employee.nombre_completo}</td>
              <td>${employee.email}</td>
              <td>${employee.departamento}</td>
              <td>${employee.cargo}</td>
              <td>${employee.telefono || "-"}</td>
              <td>${new Date(employee.fecha_ingreso).toLocaleDateString()}</td>
              <td style="text-align: center;">${statusIcon}</td>
              <td>${employee.equipos_asignados_count || 0}</td>
              <td class="actions-cell">
                <button class="action-btn action-btn-edit" onclick="editEmployee(${employee.id_empleado})" title="Editar">✏️</button>
                <button class="action-btn action-btn-delete" onclick="deleteEmployee(${employee.id_empleado})" title="Eliminar">🗑️</button>
              </td>
            </tr>
          `;
      }).join('');
    },
    
    showErrorInTable: function(message) {
        const tbody = document.getElementById("employeeTableBody");
        if(tbody) { tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; padding: 2rem; color: red;">${message}</td></tr>`; }
    },

    handleAddEmployee: async function (e) {
      e.preventDefault();
      const form = e.target;
      const formData = new FormData(form);
      const employeeData = Object.fromEntries(formData.entries());
      
      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;

      try {
        const response = await fetch('http://localhost:3000/api/employees', {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify(employeeData)
        });
        
        const result = await response.json(); 

        if (!response.ok) {
          throw new Error(result.message || 'Error al crear el empleado.');
        }
        
        window.showAlert("Empleado creado exitosamente", "success");
        this.closeAddEmployeeModal();
        this.loadEmployees(); 
        form.reset();

      } catch (error) {
        console.error("Error:", error);
        window.showAlert(error.message, "error")
      } finally {
          submitBtn.disabled = false; 
      }
    },

    handleEditEmployee: async function (e) {
      e.preventDefault();
      const form = e.target;
      const formData = new FormData(form);
      const employeeId = formData.get('id_empleado'); 
      const employeeData = Object.fromEntries(formData.entries());
      delete employeeData.id_empleado; 

      try {
        const response = await fetch(`http://localhost:3000/api/employees/${employeeId}`, {
          method: 'PUT',
          headers: this.getAuthHeaders(),
          body: JSON.stringify(employeeData)
        });
        
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.message || 'Error al actualizar el empleado.');
        }
        
        window.showAlert("Empleado actualizado exitosamente", "success");
        this.closeEditEmployeeModal();
        this.loadEmployees(); 
        
      } catch (error) {
        console.error("Error:", error);
        window.showAlert(error.message, "error");
      }
    },

    deleteEmployee: async function (id) {
        if (!confirm('¿Estás seguro de que quieres eliminar a este empleado?')) return;
        
        try {
            const response = await fetch(`http://localhost:3000/api/employees/${id}`, {
                method: 'DELETE',
                headers: this.getAuthHeaders(false)
            });
            
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.message || 'Error al eliminar el empleado.');
            }
            
            window.showAlert("Empleado eliminado exitosamente", "success");
            this.loadEmployees(); 
            
        } catch (error) {
            console.error("Error:", error);
            window.showAlert(error.message, "error");
        }
    },

    fillEditForm: async function (id) {
        try {
            const response = await fetch(`http://localhost:3000/api/employees/${id}`, {
                headers: this.getAuthHeaders(false)
            });
            if (!response.ok) throw new Error('No se pudo obtener la información del empleado.');
            
            const employee = await response.json();
            
            document.getElementById("editEmployeeId").value = employee.id_empleado;
            document.getElementById("editEmployeeName").value = employee.nombre_completo;
            document.getElementById("editEmployeeEmail").value = employee.email;
            document.getElementById("editEmployeeDepartment").value = employee.departamento;
            document.getElementById("editEmployeePosition").value = employee.cargo;
            document.getElementById("editEmployeePhone").value = employee.telefono || "";
            document.getElementById("editEmployeeStartDate").value = new Date(employee.fecha_ingreso).toISOString().split('T')[0];
            document.getElementById("editEmployeeStatus").value = employee.estado || "Activo";

            this.openEditEmployeeModal();
        } catch (error) {
            console.error('Error al obtener datos del empleado:', error);
            window.showAlert('[ERROR] No se pudo obtener la información del empleado.', "error");
        }
    },

    openAddEmployeeModal: function() { 
        document.getElementById('addEmployeeModal').classList.add('show'); 
        document.getElementById('emailErrorMsg').style.display = 'none';
        document.querySelector('#addEmployeeForm button[type="submit"]').disabled = false;
    },
    closeAddEmployeeModal: function() { 
        document.getElementById('addEmployeeModal').classList.remove('show'); 
        document.getElementById("addEmployeeForm").reset();
    },
    openEditEmployeeModal: function() { document.getElementById('editEmployeeModal').classList.add('show'); },
    closeEditEmployeeModal: function() { document.getElementById('editEmployeeModal').classList.remove('show'); }
  };
  
  empleadosManager.init();
  window.editEmployee = (id) => { empleadosManager.fillEditForm(id); };
  window.deleteEmployee = (id) => { empleadosManager.deleteEmployee(id); };
  window.openAddEmployeeModal = () => empleadosManager.openAddEmployeeModal();
  window.closeAddEmployeeModal = () => empleadosManager.closeAddEmployeeModal();
  window.closeEditEmployeeModal = () => empleadosManager.closeEditEmployeeModal();
  window.clearFilters = () => empleadosManager.clearFilters();
});