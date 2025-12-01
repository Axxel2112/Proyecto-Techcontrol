document.addEventListener("DOMContentLoaded", () => {
  const assetManager = {
    currentPage: 1,
    itemsPerPage: 10,
    allAssets: [],
    filteredAssets: [],
    token: localStorage.getItem('token'), 

    API_URL: 'http://localhost:3000/api/activos-internos',

    init: function () {
      if (!this.token) { window.logout(); return; } 
      this.loadAssets();
      this.setupEventListeners();
    },

    setupEventListeners: function () {
      document.getElementById("dataForm")?.addEventListener("submit", (e) => this.handleFormSubmit(e));
      document.getElementById("searchInput")?.addEventListener("input", (e) => {
          clearTimeout(e.target.searchTimeout);
          e.target.searchTimeout = setTimeout(() => this.applyFilters(), 300);
      });
      document.getElementById("typeFilter")?.addEventListener("change", () => this.applyFilters());
      document.getElementById("statusFilter")?.addEventListener("change", () => this.applyFilters());
      document.getElementById("clearFiltersButton")?.addEventListener("click", () => this.clearFilters());
    },

    getAuthHeaders: function(includeContentType = true) {
        const headers = { 'Authorization': `Bearer ${this.token}` };
        if (includeContentType) {
            headers['Content-Type'] = 'application/json';
        }
        return headers;
    },

    loadAssets: async function () {
      try {
        const response = await fetch(this.API_URL, { headers: this.getAuthHeaders(false) });
        if (response.status === 401) { window.logout(); return; }
        if (!response.ok) throw new Error('Error al cargar activos');
        
        this.allAssets = await response.json();
        this.applyFilters();
      } catch (error) {
        console.error(error);
        this.showAlert("No se pudieron cargar los activos internos.", "error");
      }
    },

    renderTable: function () {
      const tbody = document.getElementById("dataTableBody");
      if (!tbody) return;
      
      this.renderPagination();
      const startIndex = (this.currentPage - 1) * this.itemsPerPage;
      const endIndex = startIndex + this.itemsPerPage;
      const pageAssets = this.filteredAssets.slice(startIndex, endIndex);

      if (pageAssets.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state"><h3>No se encontraron activos</h3><p>No hay activos que coincidan con los filtros.</p></td></tr>`;
        return;
      }

      tbody.innerHTML = pageAssets.map((asset) => {
          const statusClass = (asset.estado || 'disponible').toLowerCase();
          return `
          <tr>
            <td>${this.capitalizeFirst(asset.tipo)}</td>
            <td>${asset.marca} ${asset.modelo}</td>
            <td>${asset.nro_serie}</td>
            <td><span class="status-badge status-${statusClass}">${asset.estado}</span></td>
            <td>${asset.asignado_a || "-"}</td>
            <td>${asset.fecha_compra ? this.formatDate(asset.fecha_compra) : '-'}</td>
            <td class="actions-cell">
              <button class="action-btn action-btn-edit" onclick="openEditModal(${asset.id_activo})" title="Editar">✏️</button>
              ${asset.estado === "Disponible" ? `<button class="action-btn action-btn-assign" onclick="assignAsset(${asset.id_activo})" title="Asignar Activo">👤</button>` : ""}
              <button class="action-btn action-btn-delete" onclick="deleteAsset(${asset.id_activo})" title="Eliminar">🗑️</button>
            </td>
          </tr>
        `}).join("");
    },

    renderPagination: function () {
      const pagination = document.getElementById("pagination");
      if (!pagination) return;
      const totalPages = Math.ceil(this.filteredAssets.length / this.itemsPerPage);
      if (totalPages <= 1) { pagination.innerHTML = ""; return; }
      pagination.innerHTML = `
        <button class="btn btn-outline btn-sm" onclick="goToPage(${this.currentPage - 1})" ${this.currentPage === 1 ? "disabled" : ""}>← Anterior</button>
        <span style="margin: 0 1rem;">Página ${this.currentPage} de ${totalPages}</span>
        <button class="btn btn-outline btn-sm" onclick="goToPage(${this.currentPage + 1})" ${this.currentPage === totalPages ? "disabled" : ""}>Siguiente →</button>
      `;
    },

    handleFormSubmit: async function (e) {
      e.preventDefault();
      const formData = new FormData(e.target);
      const assetId = formData.get("id");
      const data = Object.fromEntries(formData.entries());
      
      const url = assetId ? `${this.API_URL}/${assetId}` : this.API_URL;
      const method = assetId ? 'PUT' : 'POST';

      try {
        const response = await fetch(url, {
            method: method,
            headers: this.getAuthHeaders(),
            body: JSON.stringify(data) 
        });
        if (response.status === 401) { window.logout(); return; }
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Error al guardar activo');
        
        this.showAlert(assetId ? "Activo actualizado" : "Activo agregado", "success");
        this.closeModal();
        this.loadAssets();
      } catch (error) {
        console.error(error);
        this.showAlert(error.message, "error");
      }
    },

    applyFilters: function () {
        const typeFilter = document.getElementById("typeFilter").value;
        const statusFilter = document.getElementById("statusFilter").value;
        const searchQuery = document.getElementById("searchInput").value.toLowerCase();
        
        let assets = [...this.allAssets];
        
        if (typeFilter) { assets = assets.filter((a) => a.tipo === typeFilter); }
        if (statusFilter) { assets = assets.filter((a) => a.estado === statusFilter); }
        if (searchQuery) {
            assets = assets.filter((a) =>
                (a.marca && a.marca.toLowerCase().includes(searchQuery)) ||
                (a.modelo && a.modelo.toLowerCase().includes(searchQuery)) ||
                (a.nro_serie && a.nro_serie.toLowerCase().includes(searchQuery))
            );
        }
        
        this.filteredAssets = assets;
        this.currentPage = 1;
        this.renderTable();
    },

    deleteAsset: async function (id) {
        if (!confirm(`¿Está seguro de que desea eliminar este activo?`)) return;
        try {
            const response = await fetch(`${this.API_URL}/${id}`, {
                method: 'DELETE',
                headers: this.getAuthHeaders(false)
            });
            if (response.status === 401) { window.logout(); return; }
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || 'Error al eliminar');
            
            this.showAlert("Activo eliminado exitosamente", "success");
            this.loadAssets(); // Recargar
        } catch (error) {
            console.error(error);
            this.showAlert(error.message, "error");
        }
    },

    assignAsset: (id) => { 
        window.location.href = `asignaciones_internas.html?activo=${id}`; 
    },
    openModal: () => { 
        document.getElementById("dataModal").classList.add("show"); 
    },
    
    closeModal: () => { 
        document.getElementById("dataModal").classList.remove("show");
        document.getElementById("dataForm").reset();
        document.getElementById("modalTitle").textContent = "Agregar Activo";
        document.getElementById("editAssetId").value = "";
        const estadoField = document.getElementById("estado").parentElement;
        if (estadoField) {
            estadoField.style.display = 'block';
        }
    },
    
    openAddModal: function() {
        document.getElementById("dataForm").reset();
        document.getElementById("modalTitle").textContent = "Agregar Activo";
        document.getElementById("editAssetId").value = "";
        const estadoField = document.getElementById("estado").parentElement;
        if (estadoField) {
            estadoField.style.display = 'none';
        }
        
        this.openModal();
    },

    openEditModal: async function (id) {
        try {
            const response = await fetch(`${this.API_URL}/${id}`, {
                headers: this.getAuthHeaders(false) 
            });
            if (response.status === 401) { window.logout(); return; }
            if (!response.ok) throw new Error('Activo no encontrado');
            const asset = await response.json();

            document.getElementById("modalTitle").textContent = "Editar Activo";
            document.getElementById("editAssetId").value = asset.id_activo;
            document.getElementById("tipo").value = asset.tipo;
            document.getElementById("marca").value = asset.marca;
            document.getElementById("modelo").value = asset.modelo;
            document.getElementById("nro_serie").value = asset.nro_serie;
            document.getElementById("fecha_compra").value = asset.fecha_compra ? new Date(asset.fecha_compra).toISOString().split('T')[0] : '';
            document.getElementById("observaciones").value = asset.observaciones || "";
  
            const estadoField = document.getElementById("estado").parentElement;
            if (estadoField) {
                estadoField.style.display = 'block';
            }
            document.getElementById("estado").value = asset.estado;
            
            this.openModal();
        } catch (error) {
            console.error(error);
            this.showAlert(error.message, "error");
        }
    },
    
    clearFilters: function () {
        document.getElementById("typeFilter").value = "";
        document.getElementById("statusFilter").value = "";
        document.getElementById("searchInput").value = "";
        this.applyFilters();
    },
    
    formatDate: (dateString) => new Date(dateString).toLocaleDateString("es-ES"),
    capitalizeFirst: (str) => (str ? str.charAt(0).toUpperCase() + str.slice(1) : ""),
    showAlert: (message, type) => window.showAlert(message, type)
  };
  
  window.assetManager = assetManager;
  assetManager.init();
  window.openAddModal = () => assetManager.openAddModal();
  window.closeModal = () => assetManager.closeModal();
  window.openEditModal = (id) => assetManager.openEditModal(id);
  window.deleteAsset = (id) => assetManager.deleteAsset(id);
  window.assignAsset = (id) => assetManager.assignAsset(id);
  window.goToPage = (page) => {
    assetManager.currentPage = page;
    assetManager.renderTable();
  };
});