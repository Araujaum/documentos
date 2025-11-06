// Controle do sidebar retrátil
document.addEventListener('DOMContentLoaded', () => {
	// Elements
	const sidebar = document.querySelector('.sidebar');
	const sidebarToggle = document.querySelector('.sidebar-toggle');
	const mobileToggles = document.querySelectorAll('.mobile-sidebar-toggle');
	const overlay = document.querySelector('.sidebar-overlay');
	const logoutBtn = document.getElementById('logoutBtn');

	// Restore collapsed state
	try {
		if (localStorage.getItem('sidebarCollapsed') === '1') sidebar.classList.add('collapsed');
	} catch (e) {}

	// Desktop toggle
	if (sidebarToggle) {
		sidebarToggle.addEventListener('click', () => {
			sidebar.classList.toggle('collapsed');
			try { localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed') ? '1' : '0'); } catch (e) {}
		});
	}

	// Mobile toggles open/close
	mobileToggles.forEach(btn => {
		btn.addEventListener('click', () => {
			sidebar.classList.toggle('active');
			if (overlay) overlay.classList.toggle('active');
		});
	});
	if (overlay) overlay.addEventListener('click', () => {
		sidebar.classList.remove('active');
		overlay.classList.remove('active');
	});

	// Highlight active nav-item based on pathname
	const path = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
	document.querySelectorAll('.sidebar-nav .nav-item').forEach(a => {
		const href = (a.getAttribute('href') || '').toLowerCase();
		if (!href) return;
		if (href.endsWith(path) || (href === 'index.html' && (path === '' || path === 'index.html'))) {
			a.classList.add('active');
		} else {
			a.classList.remove('active');
		}
	});

	// Populate user info if available
	const usuario = window.auth && window.auth.getUsuario && window.auth.getUsuario();
	if (usuario) {
		const userNameEl = document.getElementById('userName');
		const userRoleEl = document.getElementById('userRole');
		if (userNameEl) userNameEl.textContent = usuario.nome || usuario.email || 'Usuário';
		if (userRoleEl) userRoleEl.textContent = usuario.role === 'master' ? '👑 Master' : '👤 Usuário';
		if (usuario.role === 'master') document.body.classList.add('user-master');
	}

	// Logout
	if (logoutBtn) logoutBtn.addEventListener('click', () => {
		if (window.auth && window.auth.logout) window.auth.logout();
	});

	// Close modal buttons
	document.querySelectorAll('.modal-close').forEach(btn => {
		btn.addEventListener('click', (e) => {
			const modal = e.target.closest('.modal');
			if (modal) modal.style.display = 'none';
		});
	});
});

// Funções auxiliares para modais
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'block';
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
    }
}

// Fechar modal ao clicar fora
window.addEventListener('click', function(event) {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });
});