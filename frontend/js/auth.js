// auth.js - Gerenciamento de autenticação
(function () {
    // Helpers para notificações simples
    function createNotification(message, type = 'success') {
        const n = document.createElement('div');
        n.className = 'notification ' + (type === 'success' ? 'success' : (type === 'error' ? 'error' : 'warning'));
        n.textContent = message;
        document.body.appendChild(n);
        setTimeout(() => n.remove(), 4500);
    }

    // Expor API global
    window.auth = {
        getToken() {
            return localStorage.getItem('token');
        },
        setToken(token) {
            localStorage.setItem('token', token);
        },
        getUsuario() {
            try {
                return JSON.parse(localStorage.getItem('usuario') || 'null');
            } catch (e) {
                return null;
            }
        },
        setUsuario(user) {
            localStorage.setItem('usuario', JSON.stringify(user));
        },
        logout() {
            localStorage.removeItem('token');
            localStorage.removeItem('usuario');
            window.location.href = '/';
        },
        showNotification(msg, type = 'success') {
            createNotification(msg, type);
        }
    };

    // Se houver formulário de login, gerenciar submit
    document.addEventListener('DOMContentLoaded', function () {
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const email = document.getElementById('email').value;
                const senha = document.getElementById('senha').value;

                try {
                    const res = await fetch('/api/login', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email, senha })
                    });
                    if (!res.ok) {
                        const err = await res.json();
                        window.auth.showNotification(err.error || 'Erro ao autenticar', 'error');
                        return;
                    }
                    const data = await res.json();
                    window.auth.setToken(data.token);
                    window.auth.setUsuario(data.usuario);
                    window.auth.showNotification('Login realizado com sucesso');
                    window.location.href = '/dashboard';
                } catch (err) {
                    window.auth.showNotification('Erro de conexão', 'error');
                }
            });
        }

        // Atualizar user-info nos templates (sidebar)
        const usuario = window.auth.getUsuario();
        if (usuario) {
            const userNameEl = document.getElementById('userName');
            const userRoleEl = document.getElementById('userRole');
            if (userNameEl) userNameEl.textContent = usuario.nome || usuario.email || 'Usuário';
            if (userRoleEl) userRoleEl.textContent = usuario.role === 'master' ? '👑 Master' : '👤 Usuário';
            if (usuario.role === 'master') {
                document.body.classList.add('user-master');
            }
        }

        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                window.auth.logout();
            });
        }
    });
})();

// Funções auxiliares globais para abrir/fechar modais (definidas apenas UMA vez)
window.openModal = function(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'block';
};

window.closeModal = function(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'none';
};

// Fechar modal ao clicar fora (definido apenas UMA vez)
window.addEventListener('click', function(e) {
    if (e.target.classList && e.target.classList.contains('modal')) {
        e.target.style.display = 'none';
    }
});

// Fechar modal com ESC (definido apenas UMA vez)
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal').forEach(modal => {
            modal.style.display = 'none';
        });
    }
});

