// Controle do sidebar retrátil
document.addEventListener('DOMContentLoaded', () => {
	// Toggle desktop collapsed
	const sidebar = document.querySelector('.sidebar');
	const sidebarToggle = document.querySelector('.sidebar-toggle');
	const mobileToggle = document.querySelectorAll('.mobile-sidebar-toggle');
	const overlay = document.querySelector('.sidebar-overlay');

	if (sidebarToggle) {
		sidebarToggle.addEventListener('click', () => {
			sidebar.classList.toggle('collapsed');
			// store preference
			try { localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed') ? '1' : '0'); } catch(e){}
		});
	}

	// Restore state
	try {
		if (localStorage.getItem('sidebarCollapsed') === '1') sidebar.classList.add('collapsed');
	} catch(e){}

	// Mobile toggle / overlay
	mobileToggle.forEach(btn => {
		btn.addEventListener('click', () => {
			sidebar.classList.toggle('active');
			if (overlay) overlay.classList.toggle('active');
		});
	});
	if (overlay) overlay.addEventListener('click', () => {
		sidebar.classList.remove('active');
		overlay.classList.remove('active');
	});

	// Highlight active nav item based on pathname
	const path = window.location.pathname.split('/').pop() || 'index.html';
	document.querySelectorAll('.sidebar-nav .nav-item').forEach(a => {
		const href = a.getAttribute('href');
		if (!href) return;
		if (href === path || (href === 'index.html' && (path === '' || path === '/'))) {
			a.classList.add('active');
		} else {
			a.classList.remove('active');
		}
	});

	// Mostrar info do usuário (se não já populado)
	const usuario = window.auth && window.auth.getUsuario && window.auth.getUsuario();
	if (usuario) {
		const nameEl = document.getElementById('userName');
		const roleEl = document.getElementById('userRole');
		if (nameEl) nameEl.textContent = usuario.nome || usuario.email || 'Usuário';
		if (roleEl) roleEl.textContent = usuario.role === 'master' ? '👑 Master' : '👤 Usuário';
		if (usuario.role === 'master') document.body.classList.add('user-master');
	}

	// Logout
	const logoutBtn = document.getElementById('logoutBtn');
	if (logoutBtn) logoutBtn.addEventListener('click', () => {
		if (window.auth && window.auth.logout) window.auth.logout();
	});

	// Modal close buttons (some pages have modal-close buttons)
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