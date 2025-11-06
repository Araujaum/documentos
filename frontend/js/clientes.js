// clientes.js - Gerenciamento de clientes
class ClientesManager {
    constructor() {
        this.clientes = [];
        this.selectedClientes = new Set();
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadClientes();
    }

    setupEventListeners() {
        // Botão de adicionar cliente
        document.getElementById('addClienteBtn').addEventListener('click', () => {
            this.openClienteModal();
        });

        // Busca de clientes
        document.getElementById('searchClientes').addEventListener('input', (e) => {
            this.filterClientes(e.target.value);
        });

        // Ações em lote
        document.getElementById('deleteMultipleBtn').addEventListener('click', () => {
            this.deleteMultipleClientes();
        });

        document.getElementById('duplicateMultipleBtn').addEventListener('click', () => {
            this.duplicateMultipleClientes();
        });

        // Formulário de cliente
        document.getElementById('clienteForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveCliente();
        });
    }

    async loadClientes() {
        try {
            const token = window.auth.getToken();
            const response = await fetch('/api/clientes', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            
            if (response.ok) {
                this.clientes = await response.json();
                this.renderClientes(this.clientes);
            } else {
                window.auth.showNotification('Erro ao carregar clientes', 'error');
            }
        } catch (error) {
            console.error('Erro:', error);
            window.auth.showNotification('Erro ao carregar clientes', 'error');
        }
    }

    // Adicionar este método para atualizar um cliente específico na interface
    updateClienteCard(clienteId, dadosAtualizados) {
        const card = document.querySelector(`.cliente-card[data-id="${clienteId}"]`);
        if (card) {
            const header = card.querySelector('.card-header h3');
            const info = card.querySelector('.cliente-info');
            
            if (header) header.textContent = dadosAtualizados.nome || 'Sem nome';
            if (info) {
                info.innerHTML = `
                    ${dadosAtualizados.cpf ? `<p><strong>CPF:</strong> ${dadosAtualizados.cpf}</p>` : ''}
                    ${dadosAtualizados.email ? `<p><strong>Email:</strong> ${dadosAtualizados.email}</p>` : ''}
                    ${dadosAtualizados.telefone ? `<p><strong>Telefone:</strong> ${dadosAtualizados.telefone}</p>` : ''}
                    ${dadosAtualizados.endereco ? `<p><strong>Endereço:</strong> ${dadosAtualizados.endereco}</p>` : ''}
                `;
            }
        }
    }

    renderClientes(clientesArray) {
        const container = document.getElementById('clientesList');
        
        if (clientesArray.length === 0) {
            container.innerHTML = `
                <div class="no-data">
                    <i class="fas fa-users fa-3x"></i>
                    <h3>Nenhum cliente cadastrado</h3>
                    <p>Comece adicionando seu primeiro cliente</p>
                    <button class="btn btn-primary" onclick="clientesManager.openClienteModal()">
                        <i class="fas fa-plus"></i> Adicionar Cliente
                    </button>
                </div>
            `;
            return;
        }

        container.innerHTML = clientesArray.map(cliente => `
            <div class="card cliente-card" data-id="${cliente.id}">
                <div class="card-header">
                    <h3>${cliente.dados.nome || 'Sem nome'}</h3>
                    <label class="checkbox">
                        <input type="checkbox" value="${cliente.id}" 
                               onchange="clientesManager.toggleClienteSelection(${cliente.id}, this.checked)">
                        <span class="checkmark"></span>
                    </label>
                </div>
                <div class="card-body">
                    <div class="cliente-info">
                        ${cliente.dados.cpf ? `<p><strong>CPF:</strong> ${cliente.dados.cpf}</p>` : ''}
                        ${cliente.dados.email ? `<p><strong>Email:</strong> ${cliente.dados.email}</p>` : ''}
                        ${cliente.dados.telefone ? `<p><strong>Telefone:</strong> ${cliente.dados.telefone}</p>` : ''}
                        ${cliente.dados.endereco ? `<p><strong>Endereço:</strong> ${cliente.dados.endereco}</p>` : ''}
                    </div>
                    <div class="cliente-meta">
                        <small>Cadastrado em: ${new Date(cliente.created_at).toLocaleDateString('pt-BR')}</small>
                    </div>
                </div>
                <div class="card-footer">
                    <button class="btn btn-secondary" onclick="clientesManager.editarCliente(${cliente.id})">
                        <i class="fas fa-edit"></i> Editar
                    </button>
                    <button class="btn btn-success" onclick="clientesManager.duplicarCliente(${cliente.id})">
                        <i class="fas fa-copy"></i> Duplicar
                    </button>
                    <button class="btn btn-danger" onclick="clientesManager.deletarCliente(${cliente.id})">
                        <i class="fas fa-trash"></i> Excluir
                    </button>
                </div>
            </div>
        `).join('');
    }

    toggleClienteSelection(clienteId, isSelected) {
        if (isSelected) {
            this.selectedClientes.add(clienteId);
        } else {
            this.selectedClientes.delete(clienteId);
        }
        this.updateActionsState();
    }

    updateActionsState() {
        const hasSelection = this.selectedClientes.size > 0;
        document.getElementById('deleteMultipleBtn').disabled = !hasSelection;
        document.getElementById('duplicateMultipleBtn').disabled = !hasSelection;
    }

    filterClientes(termo) {
        const clientesFiltrados = this.clientes.filter(cliente => 
            JSON.stringify(cliente.dados).toLowerCase().includes(termo.toLowerCase())
        );
        this.renderClientes(clientesFiltrados);
    }

    openClienteModal(cliente = null) {
        const modal = document.getElementById('modalCliente');
        const title = document.getElementById('modalClienteTitle');
        const form = document.getElementById('clienteForm');

        title.textContent = cliente ? 'Editar Cliente' : 'Novo Cliente';
        
        // Preencher formulário se for edição
        if (cliente) {
            document.getElementById('nome').value = cliente.dados.nome || '';
            document.getElementById('cpf').value = cliente.dados.cpf || '';
            document.getElementById('email').value = cliente.dados.email || '';
            document.getElementById('telefone').value = cliente.dados.telefone || '';
            document.getElementById('endereco').value = cliente.dados.endereco || '';
            form.dataset.editId = cliente.id;
        } else {
            form.reset();
            delete form.dataset.editId;
        }

        // Abrir modal corretamente passando o id
        openModal('modalCliente');
    }

    async saveCliente() {
        const form = document.getElementById('clienteForm');
        const formData = new FormData(form);
        const dados = Object.fromEntries(formData.entries());

        if (!dados.nome || !dados.cpf) {
            window.auth.showNotification('Nome e CPF são obrigatórios', 'error');
            return;
        }

        try {
            const token = window.auth.getToken();
            let response;

            if (form.dataset.editId) {
                // Editar cliente existente
                response = await fetch(`/api/clientes/${form.dataset.editId}`, {
                    method: 'PUT',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(dados)
                });
            } else {
                // Criar novo cliente
                response = await fetch('/api/clientes', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(dados)
                });
            }

            if (response.ok) {
                window.auth.showNotification(
                    form.dataset.editId ? 'Cliente atualizado com sucesso!' : 'Cliente criado com sucesso!'
                );
                closeModal('modalCliente');
                this.loadClientes();
            } else {
                const error = await response.json();
                window.auth.showNotification(error.error, 'error');
            }
        } catch (error) {
            window.auth.showNotification('Erro ao salvar cliente', 'error');
        }
    }

    editarCliente(id) {
        const cliente = this.clientes.find(c => c.id === id);
        if (cliente) {
            this.openClienteModal(cliente);
        }
    }

    async duplicarCliente(id) {
        if (!confirm('Deseja duplicar este cliente?')) return;

        try {
            const token = window.auth.getToken();
            const response = await fetch(`/api/clientes/${id}/duplicate`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (response.ok) {
                window.auth.showNotification('Cliente duplicado com sucesso!');
                this.loadClientes();
            } else {
                window.auth.showNotification('Erro ao duplicar cliente', 'error');
            }
        } catch (error) {
            window.auth.showNotification('Erro ao duplicar cliente', 'error');
        }
    }

    async deletarCliente(id) {
        if (!confirm('Tem certeza que deseja excluir este cliente?')) return;

        try {
            const token = window.auth.getToken();
            const response = await fetch(`/api/clientes/${id}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (response.ok) {
                window.auth.showNotification('Cliente excluído com sucesso!');
                this.loadClientes();
            } else {
                window.auth.showNotification('Erro ao excluir cliente', 'error');
            }
        } catch (error) {
            window.auth.showNotification('Erro ao excluir cliente', 'error');
        }
    }

    async deleteMultipleClientes() {
        if (this.selectedClientes.size === 0) return;
        
        if (!confirm(`Tem certeza que deseja excluir ${this.selectedClientes.size} cliente(s)?`)) return;

        try {
            const token = window.auth.getToken();
            
            // Excluir um por um (poderia ser otimizado com uma rota batch)
            for (const id of this.selectedClientes) {
                await fetch(`/api/clientes/${id}`, {
                    method: 'DELETE',
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });
            }
            
            window.auth.showNotification(`${this.selectedClientes.size} clientes excluídos com sucesso!`);
            this.selectedClientes.clear();
            this.loadClientes();
        } catch (error) {
            window.auth.showNotification('Erro ao excluir clientes', 'error');
        }
    }

    async duplicateMultipleClientes() {
        if (this.selectedClientes.size === 0) return;

        try {
            const token = window.auth.getToken();
            
            // Duplicar um por um
            for (const id of this.selectedClientes) {
                await fetch(`/api/clientes/${id}/duplicate`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });
            }
            
            window.auth.showNotification(`${this.selectedClientes.size} clientes duplicados com sucesso!`);
            this.selectedClientes.clear();
            this.loadClientes();
        } catch (error) {
            window.auth.showNotification('Erro ao duplicar clientes', 'error');
        }
    }
}

// Inicializar gerenciador de clientes
document.addEventListener('DOMContentLoaded', () => {
    window.clientesManager = new ClientesManager();
});