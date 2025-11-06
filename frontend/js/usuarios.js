// usuarios.js - Gerenciamento de usuários (apenas master)
class UsuariosManager {
    constructor() {
        this.usuarios = [];
        this.empresas = [];

        // Verificar se usuário é master
        const usuario = window.auth.getUsuario();
        if (!usuario || usuario.role !== 'master') {
            // redirect se não for master
            window.location.href = '/dashboard';
            return;
        }

        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadEmpresas();
        this.loadUsuarios();
    }

    setupEventListeners() {
        const addBtn = document.getElementById('addUsuarioBtn');
        if (addBtn) addBtn.addEventListener('click', () => this.abrirModalUsuario());

        const form = document.getElementById('usuarioForm');
        if (form) form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.criarUsuario();
        });
    }

    async loadEmpresas() {
        try {
            const token = window.auth.getToken();
            const res = await fetch('/api/empresas', { headers: { 'Authorization': `Bearer ${token}` } });
            if (!res.ok) { window.auth.showNotification('Erro ao carregar empresas', 'error'); return; }
            this.empresas = await res.json();
            this.popularSelectEmpresas();
        } catch (e) {
            console.error(e);
            window.auth.showNotification('Erro ao carregar empresas', 'error');
        }
    }

    popularSelectEmpresas() {
        const select = document.getElementById('usuarioEmpresa');
        if (!select) return;
        select.innerHTML = '<option value="">Selecione uma empresa</option>' + this.empresas.map(emp => `<option value="${emp.id}">${emp.nome}</option>`).join('');
    }

    async loadUsuarios() {
        try {
            const token = window.auth.getToken();
            const res = await fetch('/api/usuarios', { headers: { 'Authorization': `Bearer ${token}` } });
            if (!res.ok) { window.auth.showNotification('Erro ao carregar usuários', 'error'); return; }
            this.usuarios = await res.json();
            this.renderUsuarios();
        } catch (e) {
            console.error(e);
            window.auth.showNotification('Erro ao carregar usuários', 'error');
        }
    }

    renderUsuarios() {
        const container = document.getElementById('usuariosList');
        if (!container) return;

        if (!this.usuarios || this.usuarios.length === 0) {
            container.innerHTML = `<div class="no-data"><h3>Nenhum usuário cadastrado</h3><p>Crie seu primeiro usuário</p></div>`;
            return;
        }

        container.innerHTML = this.usuarios.map(u => `
            <div class="card">
                <div class="card-header">
                    <h3>${u.nome || u.email}</h3>
                    <span class="badge">${u.role || 'user'}</span>
                </div>
                <div class="card-body">
                    <p><strong>Email:</strong> ${u.email}</p>
                    <p><strong>Empresa:</strong> ${u.empresa_nome || '—'}</p>
                    <small>Criado em: ${new Date(u.created_at || u.created).toLocaleDateString('pt-BR')}</small>
                </div>
                <div class="card-footer">
                    <button class="btn btn-danger" onclick="usuariosManager.deletarUsuario(${u.id})">Excluir</button>
                </div>
            </div>
        `).join('');
    }

    abrirModalUsuario(usuario = null) {
        // abrir modal para criação (não implementamos edição por enquanto)
        const form = document.getElementById('usuarioForm');
        if (form) form.reset();
        // garantir empresas carregadas
        if (this.empresas.length === 0) this.loadEmpresas();
        openModal('modalUsuario');
    }

    async criarUsuario() {
        try {
            const nome = document.getElementById('usuarioNome').value.trim();
            const email = document.getElementById('usuarioEmail').value.trim();
            const senha = document.getElementById('usuarioSenha').value;
            const empresa_id = document.getElementById('usuarioEmpresa').value;

            if (!nome || !email || !senha || !empresa_id) {
                window.auth.showNotification('Preencha todos os campos', 'error');
                return;
            }

            const token = window.auth.getToken();
            const res = await fetch('/api/usuarios', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ nome, email, senha, empresa_id })
            });

            if (!res.ok) {
                const err = await res.json();
                window.auth.showNotification(err.error || 'Erro ao criar usuário', 'error');
                return;
            }

            window.auth.showNotification('Usuário criado com sucesso');
            this.fecharModalUsuario();
            this.loadUsuarios();
        } catch (e) {
            console.error(e);
            window.auth.showNotification('Erro ao criar usuário', 'error');
        }
    }

    editarUsuario(id) {
        // função reservada para futura implementação de edição
        window.auth.showNotification('Edição de usuário em desenvolvimento', 'warning');
    }

    async deletarUsuario(id) {
        if (!confirm('Excluir usuário? Esta ação não pode ser desfeita.')) return;
        try {
            const token = window.auth.getToken();
            const res = await fetch(`/api/usuarios/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) {
                const err = await res.json();
                window.auth.showNotification(err.error || 'Erro ao excluir usuário', 'error');
                return;
            }
            window.auth.showNotification('Usuário excluído');
            this.loadUsuarios();
        } catch (e) {
            console.error(e);
            window.auth.showNotification('Erro ao excluir usuário', 'error');
        }
    }

    fecharModalUsuario() {
        closeModal('modalUsuario');
        const form = document.getElementById('usuarioForm');
        if (form) form.reset();
    }
}

// Inicializar gerenciador de usuários
document.addEventListener('DOMContentLoaded', () => {
    window.usuariosManager = new UsuariosManager();
});

// Funções globais (mantidas para compatibilidade)
function closeUsuarioModal() {
    if (window.usuariosManager) window.usuariosManager.fecharModalUsuario();
}