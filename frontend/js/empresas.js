// empresas.js - Gerenciamento de empresas (apenas master)
class EmpresasManager {
    constructor() {
        this.empresas = [];
        
        // Verificar se usuário é master
        const usuario = window.auth.getUsuario();
        if (usuario.role !== 'master') {
            window.location.href = '/dashboard';
            return;
        }

        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadEmpresas();
    }

    setupEventListeners() {
        // Botão de adicionar empresa
        document.getElementById('addEmpresaBtn').addEventListener('click', () => {
            this.abrirModalEmpresa();
        });
    }

    async loadEmpresas() {
        try {
            const token = window.auth.getToken();
            const response = await fetch('/api/empresas', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            
            if (response.ok) {
                this.empresas = await response.json();
                this.renderEmpresas();
            } else {
                window.auth.showNotification('Erro ao carregar empresas', 'error');
            }
        } catch (error) {
            console.error('Erro:', error);
            window.auth.showNotification('Erro ao carregar empresas', 'error');
        }
    }

    renderEmpresas() {
        const container = document.getElementById('empresasList');
        
        if (this.empresas.length === 0) {
            container.innerHTML = `
                <div class="no-data">
                    <i class="fas fa-building fa-3x"></i>
                    <h3>Nenhuma empresa cadastrada</h3>
                    <p>Comece criando a primeira empresa</p>
                    <button class="btn btn-primary" onclick="empresasManager.abrirModalEmpresa()">
                        <i class="fas fa-plus"></i> Nova Empresa
                    </button>
                </div>
            `;
            return;
        }

        container.innerHTML = this.empresas.map(empresa => `
            <div class="card empresa-card">
                <div class="card-header">
                    <h3>${empresa.nome}</h3>
                    <span class="badge">ID: ${empresa.id}</span>
                </div>
                <div class="card-body">
                    <div class="empresa-info">
                        <p><strong>ID:</strong> ${empresa.id}</p>
                        <p><strong>Clientes:</strong> Carregando...</p>
                        <p><strong>Templates:</strong> Carregando...</p>
                        <small>Criada em: ${new Date(empresa.created_at).toLocaleDateString('pt-BR')}</small>
                    </div>
                </div>
                <div class="card-footer">
                    <button class="btn btn-secondary" onclick="empresasManager.editarEmpresa(${empresa.id})">
                        <i class="fas fa-edit"></i> Editar
                    </button>
                    <button class="btn btn-danger" onclick="empresasManager.deletarEmpresa(${empresa.id})">
                        <i class="fas fa-trash"></i> Excluir
                    </button>
                </div>
            </div>
        `).join('');

        // Carregar estatísticas para cada empresa
        this.carregarEstatisticasEmpresas();
    }

    async carregarEstatisticasEmpresas() {
        try {
            const token = window.auth.getToken();
            
            for (const empresa of this.empresas) {
                // Carregar quantidade de clientes
                const clientesResponse = await fetch(`/api/clientes?empresa_id=${empresa.id}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                
                // Carregar quantidade de templates
                const templatesResponse = await fetch(`/api/templates?empresa_id=${empresa.id}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });

                let clientesCount = 0;
                let templatesCount = 0;

                if (clientesResponse.ok) {
                    const clientes = await clientesResponse.json();
                    clientesCount = clientes.length;
                }

                if (templatesResponse.ok) {
                    const templates = await templatesResponse.json();
                    templatesCount = templates.length;
                }

                // Atualizar card da empresa
                const card = document.querySelector(`.empresa-card .empresa-info p:nth-child(2)`);
                if (card) {
                    card.innerHTML = `<strong>Clientes:</strong> ${clientesCount}`;
                }
                
                const cardTemplates = document.querySelector(`.empresa-card .empresa-info p:nth-child(3)`);
                if (cardTemplates) {
                    cardTemplates.innerHTML = `<strong>Templates:</strong> ${templatesCount}`;
                }
            }
        } catch (error) {
            console.error('Erro ao carregar estatísticas:', error);
        }
    }

    abrirModalEmpresa(empresa = null) {
        const nome = prompt('Digite o nome da nova empresa:');
        if (!nome) return;

        this.criarEmpresa(nome);
    }

    async criarEmpresa(nome) {
        try {
            const token = window.auth.getToken();
            const response = await fetch('/api/empresas', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ nome })
            });

            if (response.ok) {
                window.auth.showNotification('Empresa criada com sucesso!');
                this.loadEmpresas();
            } else {
                const error = await response.json();
                window.auth.showNotification(error.error, 'error');
            }
        } catch (error) {
            window.auth.showNotification('Erro ao criar empresa', 'error');
        }
    }

    editarEmpresa(id) {
        const empresa = this.empresas.find(e => e.id === id);
        if (empresa) {
            const novoNome = prompt('Digite o novo nome da empresa:', empresa.nome);
            if (novoNome && novoNome !== empresa.nome) {
                this.atualizarEmpresa(id, novoNome);
            }
        }
    }

    async atualizarEmpresa(id, nome) {
        // Nota: Você precisará criar uma rota PUT /api/empresas/:id no backend
        window.auth.showNotification('Funcionalidade de edição em desenvolvimento', 'warning');
    }

    async deletarEmpresa(id) {
        if (!confirm('Tem certeza que deseja excluir esta empresa? Todos os dados associados serão perdidos!')) return;

        // Nota: Você precisará criar uma rota DELETE /api/empresas/:id no backend
        window.auth.showNotification('Funcionalidade de exclusão em desenvolvimento', 'warning');
    }
}

// Inicializar gerenciador de empresas
document.addEventListener('DOMContentLoaded', () => {
    window.empresasManager = new EmpresasManager();
});