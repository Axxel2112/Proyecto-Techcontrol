document.addEventListener("DOMContentLoaded", () => {
  const equipmentManager = {
    currentPage: 1,
    itemsPerPage: 10,
    allEquipments: [],
    filteredEquipments: [],
    token: localStorage.getItem('token'), 

    init: function () {
      if (!this.token) { window.logout(); return; } 
      this.loadEquipments(); 
      this.setupEventListeners();
    },

    setupEventListeners: function () {
      document.getElementById("addEquipmentForm")?.addEventListener("submit", (e) => this.handleAddEquipment(e));
      document.getElementById("editEquipmentForm")?.addEventListener("submit", (e) => this.handleEditEquipment(e));
      document.getElementById("searchInput")?.addEventListener("input", (e) => {
          clearTimeout(e.target.searchTimeout);
          e.target.searchTimeout = setTimeout(() => this.applyFilters(), 300);
      });
      document.getElementById("typeFilter")?.addEventListener("change", () => this.applyFilters());
      document.getElementById("statusFilter")?.addEventListener("change", () => this.applyFilters());
      document.getElementById("clearFiltersButton")?.addEventListener("click", () => this.clearFilters());
    },

    getAuthHeaders: function(isFormData = false) {
        const headers = { 'Authorization': `Bearer ${this.token}` };
        if (!isFormData) {
            headers['Content-Type'] = 'application/json';
        }
        return headers;
    },

    loadEquipments: async function () {
      try {
        const response = await fetch('http://localhost:3000/api/equipments', { 
            headers: this.getAuthHeaders(false)
        });
        if (response.status === 401) { window.logout(); return; }
        if (!response.ok) throw new Error('Error al cargar equipos');
        
        const equipments = await response.json();
        this.allEquipments = equipments;
        this.applyFilters();
      } catch (error) {
        console.error(error);
        this.showAlert("No se pudieron cargar los equipos desde el servidor.", "error");
      }
    },

    renderEquipments: function () {
      const tbody = document.getElementById("equipmentTableBody");
      if (!tbody) return;
      
      this.renderPagination();
      const startIndex = (this.currentPage - 1) * this.itemsPerPage;
      const endIndex = startIndex + this.itemsPerPage;
      const pageEquipments = this.filteredEquipments.slice(startIndex, endIndex);

      if (pageEquipments.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state"><h3>No se encontraron equipos</h3><p>No hay equipos que coincidan con los filtros.</p></td></tr>`;
        return;
      }

      tbody.innerHTML = pageEquipments.map((equipment) => {
          const statusText = this.getStatusText(equipment.estado);
          const statusClass = (equipment.estado || 'disponible').toLowerCase();
          
          return `
          <tr>
            <td>${equipment.cliente_nombre || 'N/A'}</td>
            <td>${this.capitalizeFirst(equipment.tipo)} (${equipment.marca} ${equipment.modelo})</td>
            <td>${equipment.nro_serie}</td>
            <td><span class="status-badge status-${statusClass}"><span class="status-dot ${statusClass}"></span>${statusText}</span></td>
            <td>${equipment.asignado_a_tecnico || "-"}</td>
            <td>${this.formatDate(equipment.fecha_ingreso)}</td>
            <td class="actions-cell">
              <button class="action-btn action-btn-edit" onclick="editEquipment(${equipment.id_equipo})" title="Editar">✏️</button>
              ${statusClass === "disponible" ? `<button class="action-btn action-btn-assign" onclick="assignEquipment(${equipment.id_equipo})" title="Asignar a Técnico">👤</button>` : ""}
              <button class="action-btn action-btn-delete" onclick="deleteEquipment(${equipment.id_equipo})" title="Eliminar">🗑️</button>
            </td>
          </tr>
        `}).join("");
    },

    renderPagination: function () {
      const pagination = document.getElementById("pagination");
      if (!pagination) return;
      const totalPages = Math.ceil(this.filteredEquipments.length / this.itemsPerPage);
      if (totalPages <= 1) { pagination.innerHTML = ""; return; }
      pagination.innerHTML = `
        <button class="btn btn-outline btn-sm" onclick="goToEquipmentPage(${this.currentPage - 1})" ${this.currentPage === 1 ? "disabled" : ""}>← Anterior</button>
        <span style="margin: 0 1rem;">Página ${this.currentPage} de ${totalPages}</span>
        <button class="btn btn-outline btn-sm" onclick="goToEquipmentPage(${this.currentPage + 1})" ${this.currentPage === totalPages ? "disabled" : ""}>Siguiente →</button>
      `;
    },

  handleAddEquipment: async function (e) {
      e.preventDefault();

      const elmType = document.getElementById("equipmentType");
      const elmBrand = document.getElementById("equipmentBrand");
      const elmModel = document.getElementById("equipmentModel");
      const elmSerial = document.getElementById("equipmentSerial");
      const elmObs = document.getElementById("equipmentObservations");
      const elmCliente = document.getElementById("cliente_nombre"); 

      if (!elmType || !elmBrand || !elmModel || !elmSerial) {
          console.error("Error: Faltan IDs en el HTML.");
          this.showAlert("Error interno del formulario.", "error");
          return;
      }

      const newEquipment = {
          tipo: elmType.value,
          marca: elmBrand.value,
          modelo: elmModel.value,
          nro_serie: elmSerial.value,   
          observaciones: elmObs.value,
          cliente_nombre: elmCliente.value
      };

      console.log("Enviando al servidor:", newEquipment);

      try {
        const response = await fetch('http://localhost:3000/api/equipments', {
            method: 'POST',
            headers: this.getAuthHeaders(false), 
            body: JSON.stringify(newEquipment) 
        });

        if (response.status === 401) { window.logout(); return; }
        
        const result = await response.json();
        
        if (!response.ok) throw new Error(result.message || 'Error al crear equipo');
        
        this.showAlert(`Equipo registrado correctamente. Estado: ${result.assignedStatus || 'En Taller'}`, "success");
        this.closeAddEquipmentModal();
        this.loadEquipments(); 
      } catch (error) {
        console.error(error);
        this.showAlert(error.message, "error");
      }
    },
    

    applyFilters: function () {
        const typeFilter = document.getElementById("typeFilter").value;
        const statusFilter = document.getElementById("statusFilter").value;
        const searchQuery = document.getElementById("searchInput").value.toLowerCase();
        
        let equipments = [...this.allEquipments];
        
        if (typeFilter) { equipments = equipments.filter((eq) => eq.tipo === typeFilter); }
        if (statusFilter) { equipments = equipments.filter((eq) => eq.estado_inicial === statusFilter); }
        if (searchQuery) {
            equipments = equipments.filter((eq) =>
                (eq.cliente_nombre && eq.cliente_nombre.toLowerCase().includes(searchQuery)) ||
                (eq.nro_serie && eq.nro_serie.toLowerCase().includes(searchQuery))
            );
        }
        
        this.filteredEquipments = equipments;
        this.currentPage = 1;
        this.renderEquipments();
    },

    editEquipment: async function (id) {
        try {
            const response = await fetch(`http://localhost:3000/api/equipments/${id}`, {
                headers: this.getAuthHeaders(false) 
            });
            if (response.status === 401) { window.logout(); return; }
            if (!response.ok) throw new Error('Equipo no encontrado');
            const equipment = await response.json();

            document.getElementById("editEquipmentId").value = equipment.id_equipo;
            document.getElementById("edit_cliente_nombre").value = equipment.cliente_nombre;
            document.getElementById("edit_cliente_telefono").value = equipment.cliente_telefono;
            document.getElementById("edit_cliente_email").value = equipment.cliente_email;
            document.getElementById("editEquipmentType").value = equipment.tipo;
            document.getElementById("editEquipmentBrand").value = equipment.marca;
            document.getElementById("editEquipmentModel").value = equipment.modelo;
            document.getElementById("editEquipmentSerial").value = equipment.nro_serie;
            document.getElementById("editEquipmentObservations").value = equipment.observaciones || "";
            
            this.openEditEquipmentModal();
        } catch (error) {
            console.error(error);
            this.showAlert(error.message, "error");
        }
    },

    deleteEquipment: async function (id) {
        if (!confirm(`¿Está seguro de que desea eliminar este equipo?`)) return;
        try {
            const response = await fetch(`http://localhost:3000/api/equipments/${id}`, {
                method: 'DELETE',
                headers: this.getAuthHeaders(false)
            });
            if (response.status === 401) { window.logout(); return; }
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || 'Error al eliminar');
            this.showAlert("Equipo eliminado exitosamente", "success");
            this.loadEquipments(); 
        } catch (error) {
            console.error(error);
            this.showAlert(error.message, "error");
        }
    },

    assignEquipment: (id) => { 
        window.location.href = `asignaciones.html?equipment=${id}`; 
    },
    
    openAddEquipmentModal: () => { document.getElementById("addEquipmentModal").classList.add("show"); },
    closeAddEquipmentModal: () => { 
        document.getElementById("addEquipmentModal").classList.remove("show");
        document.getElementById("addEquipmentForm").reset();
    },
    openEditEquipmentModal: () => { document.getElementById("editEquipmentModal").classList.add("show"); },
    closeEditEquipmentModal: () => { 
        document.getElementById("editEquipmentModal").classList.remove("show");
        document.getElementById("editEquipmentForm").reset();
    },
    
    clearFilters: function () {
        document.getElementById("typeFilter").value = "";
        document.getElementById("statusFilter").value = "";
        document.getElementById("searchInput").value = "";
        this.applyFilters();
    },
    
    getStatusText: (status) => {
        const statusMap = { 'Disponible': "Pendiente", 'Asignado': "Asignado", 'Reparación': "En Reparación", 'Retirado': 'Retirado', 'Sin Asignar': 'Sin Asignar' };
        return statusMap[status] || status;
    },
    formatDate: (dateString) => new Date(dateString).toLocaleDateString("es-ES"),
    capitalizeFirst: (str) => (str ? str.charAt(0).toUpperCase() + str.slice(1) : ""),
    showAlert: (message, type) => window.showAlert(message, type)
  };
  
  window.equipmentManager = equipmentManager;
  equipmentManager.init();
  
  window.openAddEquipmentModal = () => equipmentManager.openAddEquipmentModal();
  window.closeAddEquipmentModal = () => equipmentManager.closeAddEquipmentModal();
  window.openEditEquipmentModal = () => equipmentManager.openEditEquipmentModal();
  window.closeEditEquipmentModal = () => equipmentManager.closeEditEquipmentModal();
  window.clearFilters = () => equipmentManager.clearFilters();
  window.editEquipment = (id) => equipmentManager.editEquipment(id);
  window.deleteEquipment = (id) => equipmentManager.deleteEquipment(id);
  window.assignEquipment = (id) => equipmentManager.assignEquipment(id);
  window.goToEquipmentPage = (page) => {
    equipmentManager.currentPage = page;
    equipmentManager.renderEquipments();
  };
});