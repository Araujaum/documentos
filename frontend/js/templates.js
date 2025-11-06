// templates.js - Gerenciamento de templates
class TemplatesManager {
    constructor() {
        this.templates = [];
        this.empresas = [];
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadTemplates();
        this.checkUserPermissions();
    }

    setupEventListeners() {
        // Botão de adicionar template (apenas para master)
        const addTemplateBtn = document.getElementById('addTemplateBtn');
        if (addTemplateBtn) {
            addTemplateBtn.addEventListener('click', () => {
                this.openTemplateModal();
            });
        }

        // Formulário de template
        document.getElementById('templateForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.uploadTemplate();
        });
    }

    checkUserPermissions() {
        const usuario = window.auth.getUsuario();
        if (usuario && usuario.role !== 'master') {
            // Esconder botão de upload
            const addTemplateBtn = document.getElementById('addTemplateBtn');
            if (addTemplateBtn) addTemplateBtn.style.display = 'none';
            
            // Mostrar mensagem para usuários normais
            const userMessage = document.getElementById('userMessage');
            if (userMessage) userMessage.style.display = 'block';
        }
    }

    async loadTemplates() {
        try {
            const token = window.auth.getToken();
            let url = '/api/templates';
            // Se master e empresa selecionada, filtra por empresa
            const usuario = window.auth.getUsuario();
            if (usuario && usuario.role === 'master') {
                const empresaSelect = document.getElementById('empresaFiltroTemplates');
                if (empresaSelect && empresaSelect.value) {
                    url += '?empresa_id=' + encodeURIComponent(empresaSelect.value);
                }
            }
            const response = await fetch(url, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
                this.templates = await response.json();
                this.renderTemplates();
            } else {
                window.auth.showNotification('Erro ao carregar templates', 'error');
            }
        } catch (error) {
            console.error('Erro:', error);
            window.auth.showNotification('Erro ao carregar templates', 'error');
        }
    }

    renderTemplates() {
        const container = document.getElementById('templatesList');
        
        if (this.templates.length === 0) {
            container.innerHTML = `
                <div class="no-data">
                    <i class="fas fa-file-alt fa-3x"></i>
                    <h3>Nenhum template disponível</h3>
                    <p>Nenhum template foi configurado para sua empresa</p>
                </div>
            `;
            return;
        }

        container.innerHTML = this.templates.map(template => `
            <div class="card template-card">
                <div class="card-header">
                    <h3>${template.nome}</h3>
                    <span class="badge">${template.campos.length} campos</span>
                </div>
                <div class="card-body">
                    <div class="template-info">
                        <p><strong>Arquivo:</strong> ${template.arquivo}</p>
                        <p><strong>Campos:</strong> ${template.campos.join(', ')}</p>
                        <p><strong>Empresa:</strong> ${template.empresa_id}</p>
                        <small>Criado em: ${new Date(template.created_at).toLocaleDateString('pt-BR')}</small>
                    </div>
                </div>
                <div class="card-footer">
                    <button class="btn btn-danger" onclick="templatesManager.deletarTemplate(${template.id})">
                        <i class="fas fa-trash"></i> Excluir
                    </button>
                </div>
            </div>
        `).join('');
    }

    async openTemplateModal() {
        const usuario = window.auth.getUsuario();
        if (usuario.role !== 'master') {
            window.auth.showNotification('Apenas usuários master podem criar templates', 'error');
            return;
        }

        await this.loadEmpresas();
        openModal('modalTemplate');
    }

    async loadEmpresas() {
        try {
            const token = window.auth.getToken();
            const response = await fetch('/api/empresas', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
                this.empresas = await response.json();
                // Preencher select do filtro (apenas master)
                const usuario = window.auth.getUsuario();
                if (usuario && usuario.role === 'master') {
                    const select = document.getElementById('empresaFiltroTemplates');
                    if (select) {
                        select.innerHTML = '<option value="">Todas as empresas</option>' +
                            this.empresas.map(empresa => `
                                <option value="${empresa.id}">${empresa.nome}</option>
                            `).join('');
                    }
                }
                // Preencher select do modal de upload
                const selectModal = document.getElementById('templateEmpresa');
                if (selectModal) {
                    selectModal.innerHTML = '<option value="">Selecione uma empresa</option>' +
                        this.empresas.map(empresa => `
                            <option value="${empresa.id}">${empresa.nome}</option>
                        `).join('');
                }
            }
        } catch (error) {
            console.error('Erro ao carregar empresas:', error);
        }
    }

    async uploadTemplate() {
        const usuario = window.auth.getUsuario();
        if (usuario.role !== 'master') {
            window.auth.showNotification('Acesso negado', 'error');
            return;
        }

        const form = document.getElementById('templateForm');
        const formData = new FormData(form);

        // Validar campos
        const nome = document.getElementById('templateNome').value;
        const empresaId = document.getElementById('templateEmpresa').value;
        const arquivo = document.getElementById('templateArquivo').files[0];
        const campos = document.getElementById('templateCampos').value;

        if (!nome || !empresaId || !arquivo || !campos) {
            window.auth.showNotification('Preencha todos os campos obrigatórios', 'error');
            return;
        }

        // Criar FormData para upload
        const uploadData = new FormData();
        uploadData.append('nome', nome);
        uploadData.append('empresa_id', empresaId);
        uploadData.append('arquivo', arquivo);
        uploadData.append('campos', JSON.stringify(campos.split(',').map(c => c.trim())));

        try {
            const token = window.auth.getToken();
            const response = await fetch('/api/templates', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: uploadData
            });

            if (response.ok) {
                window.auth.showNotification('Template cadastrado com sucesso!');
                closeModal('modalTemplate');
                form.reset();
                this.loadTemplates();
            } else {
                const error = await response.json();
                window.auth.showNotification(error.error, 'error');
            }
        } catch (error) {
            window.auth.showNotification('Erro ao fazer upload do template', 'error');
        }
    }

    async deletarTemplate(id) {
        if (!confirm('Tem certeza que deseja excluir este template?')) return;

        try {
            const token = window.auth.getToken();
            const response = await fetch(`/api/templates/${id}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (response.ok) {
                window.auth.showNotification('Template excluído com sucesso!');
                this.loadTemplates();
            } else {
                window.auth.showNotification('Erro ao excluir template', 'error');
            }
        } catch (error) {
            window.auth.showNotification('Erro ao excluir template', 'error');
        }
    }
}

// Inicializar gerenciador de templates
document.addEventListener('DOMContentLoaded', () => {
    window.templatesManager = new TemplatesManager();
    // Se master, carregar empresas e ativar filtro
    const usuario = window.auth.getUsuario && window.auth.getUsuario();
    if (usuario && usuario.role === 'master') {
        window.templatesManager.loadEmpresas();
        const select = document.getElementById('empresaFiltroTemplates');
        if (select) {
            select.addEventListener('change', () => window.templatesManager.loadTemplates());
        }
    }
});