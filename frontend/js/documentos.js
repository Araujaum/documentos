// documentos.js - Gerenciamento de documentos com edição de campos
class DocumentosManager {
	constructor() {
		this.clientes = [];
		this.templates = [];
		this.selectedClientes = new Set();
		this.selectedTemplates = new Set();
		this.init();
	}

	init() {
		document.addEventListener('DOMContentLoaded', () => {
			this.cache();
			this.bind();
			this.loadAll();
		});
	}

	cache() {
		this.el = {
			searchClientes: document.getElementById('searchClientesDoc'),
			clientesSelection: document.getElementById('clientesSelection'),
			templatesSelection: document.getElementById('templatesSelection'),
			gerarBtn: document.getElementById('gerarDocumentosBtn'),
			clientesCount: document.getElementById('clientesSelecionadosCount'),
			templatesCount: document.getElementById('templatesSelecionadosCount'),
			totalCount: document.getElementById('totalDocumentosCount'),
			editarCamposBtn: document.getElementById('editarCamposBtn')
		};
	}

	bind() {
		if (this.el.searchClientes) {
			this.el.searchClientes.addEventListener('input', (e) => {
				this.renderClientes(this.filterClientes(e.target.value));
			});
		}
		if (this.el.gerarBtn) {
			this.el.gerarBtn.addEventListener('click', () => this.gerarDocumentos());
		}
		if (this.el.editarCamposBtn) {
			this.el.editarCamposBtn.addEventListener('click', () => {
				window.auth.showNotification('Funcionalidade de editar campos disponível por template (em desenvolvimento)', 'warning');
			});
		}
	}

	async loadAll() {
		await Promise.all([this.loadClientes(), this.loadTemplates()]);
		this.updateStats();
	}

	async loadClientes() {
		try {
			const token = window.auth.getToken();
			const res = await fetch('/api/clientes', { headers: { 'Authorization': `Bearer ${token}` } });
			if (!res.ok) { window.auth.showNotification('Erro ao carregar clientes', 'error'); return; }
			this.clientes = await res.json();
			this.renderClientes(this.clientes);
		} catch (e) {
			console.error(e);
			window.auth.showNotification('Erro ao carregar clientes', 'error');
		}
	}

	async loadTemplates() {
		try {
			const token = window.auth.getToken();
			const res = await fetch('/api/templates', { headers: { 'Authorization': `Bearer ${token}` } });
			if (!res.ok) { window.auth.showNotification('Erro ao carregar templates', 'error'); return; }
			this.templates = await res.json();
			this.renderTemplates(this.templates);
		} catch (e) {
			console.error(e);
			window.auth.showNotification('Erro ao carregar templates', 'error');
		}
	}

	filterClientes(term = '') {
		if (!term) return this.clientes;
		term = term.toLowerCase();
		return this.clientes.filter(c => JSON.stringify(c.dados || {}).toLowerCase().includes(term));
	}

	renderClientes(list) {
		if (!this.el.clientesSelection) return;
		if (!list || list.length === 0) {
			this.el.clientesSelection.innerHTML = '<div class="no-data"><p>Nenhum cliente encontrado</p></div>';
			return;
		}
		this.el.clientesSelection.innerHTML = list.map(c => {
			const nome = (c.dados && c.dados.nome) ? c.dados.nome : 'Sem nome';
			const meta = c.dados && c.dados.cpf ? c.dados.cpf : '';
			return `
				<div class="selection-item" data-id="${c.id}">
					<input type="checkbox" id="cliente_sel_${c.id}" ${this.selectedClientes.has(c.id) ? 'checked' : ''}>
					<label for="cliente_sel_${c.id}"><strong>${nome}</strong> <small>${meta}</small></label>
				</div>
			`;
		}).join('');

		// bind checkboxes
		this.el.clientesSelection.querySelectorAll('.selection-item').forEach(node => {
			const id = parseInt(node.dataset.id);
			const input = node.querySelector('input[type="checkbox"]');
			if (!input) return;
			input.addEventListener('change', (e) => {
				if (e.target.checked) this.selectedClientes.add(id); else this.selectedClientes.delete(id);
				this.updateStats();
			});
			// allow clicking item to toggle
			node.addEventListener('click', (e) => {
				if (e.target.tagName.toLowerCase() === 'input') return;
				input.checked = !input.checked;
				input.dispatchEvent(new Event('change'));
			});
		});
	}

	renderTemplates(list) {
		if (!this.el.templatesSelection) return;
		if (!list || list.length === 0) {
			this.el.templatesSelection.innerHTML = '<div class="no-data"><p>Nenhum template disponível</p></div>';
			return;
		}
		this.el.templatesSelection.innerHTML = list.map(t => {
			return `
				<div class="selection-item" data-id="${t.id}">
					<input type="checkbox" id="template_sel_${t.id}" ${this.selectedTemplates.has(t.id) ? 'checked' : ''}>
					<label for="template_sel_${t.id}"><strong>${t.nome}</strong> <small>${t.campos ? t.campos.length + ' campos' : ''}</small></label>
				</div>
			`;
		}).join('');

		this.el.templatesSelection.querySelectorAll('.selection-item').forEach(node => {
			const id = parseInt(node.dataset.id);
			const input = node.querySelector('input[type="checkbox"]');
			if (!input) return;
			input.addEventListener('change', (e) => {
				if (e.target.checked) this.selectedTemplates.add(id); else this.selectedTemplates.delete(id);
				this.updateStats();
			});
			node.addEventListener('click', (e) => {
				if (e.target.tagName.toLowerCase() === 'input') return;
				input.checked = !input.checked;
				input.dispatchEvent(new Event('change'));
			});
		});
	}

	updateStats() {
		if (this.el.clientesCount) this.el.clientesCount.textContent = String(this.selectedClientes.size);
		if (this.el.templatesCount) this.el.templatesCount.textContent = String(this.selectedTemplates.size);
		const total = this.selectedClientes.size * this.selectedTemplates.size;
		if (this.el.totalCount) this.el.totalCount.textContent = String(total);
		if (this.el.gerarBtn) this.el.gerarBtn.disabled = !(this.selectedClientes.size > 0 && this.selectedTemplates.size > 0);
	}

	async gerarDocumentos() {
		if (this.selectedClientes.size === 0 || this.selectedTemplates.size === 0) return;
		if (!confirm(`Gerar ${this.selectedClientes.size} x ${this.selectedTemplates.size} documentos?`)) return;

		try {
			const token = window.auth.getToken();
			const res = await fetch('/api/gerar-documentos', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
				body: JSON.stringify({
					clienteIds: Array.from(this.selectedClientes),
					templateIds: Array.from(this.selectedTemplates)
				})
			});
			if (!res.ok) {
				const err = await res.json();
				window.auth.showNotification(err.error || 'Erro ao gerar documentos', 'error');
				return;
			}
			const data = await res.json();
			window.auth.showNotification(`Documentos gerados: ${data.total}`, 'success');

			// Apresentar links para download em nova janela/modal simples
			if (data.documentos && data.documentos.length > 0) {
				const list = data.documentos.map(d => `
					<li>
						<span>${d.nome}</span>
						<div class="download-buttons">
							<a href="${d.url}" target="_blank" rel="noopener" class="btn btn-sm btn-secondary">DOCX</a>
							<a href="${d.url}?format=pdf" target="_blank" rel="noopener" class="btn btn-sm btn-primary">PDF</a>
						</div>
					</li>`).join('');
				const html = `
					<div style="padding:16px;">
						<h3>Documentos Gerados</h3>
						<ul class="download-list">${list}</ul>
						<p><button id="fecharDocsList" class="btn btn-secondary">Fechar</button></p>
					</div>`;
				const modal = document.createElement('div');
				modal.className = 'modal';
				modal.style.display = 'block';
				modal.innerHTML = `<div class="modal-content" style="max-width:800px">${html}</div>`;
				document.body.appendChild(modal);
				modal.addEventListener('click', (e) => {
					if (e.target === modal) { modal.remove(); }
				});
				modal.querySelector('#fecharDocsList').addEventListener('click', () => modal.remove());
			}

			// limpar seleção após geração
			this.selectedClientes.clear();
			this.selectedTemplates.clear();
			this.updateStats();
			this.loadAll();
		} catch (e) {
			console.error(e);
			window.auth.showNotification('Erro ao gerar documentos', 'error');
		}
	}
}

window.documentosManager = new DocumentosManager();