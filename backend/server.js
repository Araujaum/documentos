import express from 'express';
import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import { fixDocxTemplate } from './docx-preprocessor.js'; // <-- nova importação
import { promisify } from 'util';
import libre from 'libreoffice-convert';
import { convertToPDF } from './lib/convert-wrapper.js';
import https from 'https';

const libreConvert = promisify(libre.convert);

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev_jwt_change_in_prod';

// Configurações
app.use(express.json());
app.use(express.static(join(__dirname, '../frontend')));
app.use('/uploads', express.static(join(__dirname, 'uploads')));

// Configuração do Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'uploads/templates';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});
const upload = multer({ storage });

// Banco de dados
const db = new sqlite3.Database('database.db');

// Criar tabelas
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS empresas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT UNIQUE,
    config TEXT DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    empresa_id INTEGER,
    email TEXT UNIQUE,
    senha TEXT,
    nome TEXT,
    role TEXT DEFAULT 'user',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(empresa_id) REFERENCES empresas(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS clientes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    empresa_id INTEGER,
    dados TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(empresa_id) REFERENCES empresas(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    empresa_id INTEGER,
    nome TEXT,
    arquivo TEXT,
    campos TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(empresa_id) REFERENCES empresas(id)
  )`);

  // Criar usuário master apenas se variáveis de ambiente MASTER_EMAIL e MASTER_PASS estiverem definidas.
  const MASTER_EMAIL = process.env.MASTER_EMAIL;
  const MASTER_PASS = process.env.MASTER_PASS;
  if (MASTER_EMAIL && MASTER_PASS) {
    db.get("SELECT COUNT(*) as count FROM usuarios WHERE email = ?", [MASTER_EMAIL], (err, row) => {
      if (!err && row && row.count === 0) {
        const senhaHash = bcrypt.hashSync(MASTER_PASS, 10);
        db.run("INSERT INTO usuarios (email, senha, nome, role) VALUES (?, ?, ?, 'master')",
          [MASTER_EMAIL, senhaHash, "Administrador Master"]);
        console.log('✅ Usuário master criado a partir de variáveis de ambiente.');
      }
    });
  } else {
    // Não criar usuário padrão automaticamente em ambientes de produção sem variáveis de ambiente definidas.
    console.log('⚠️ MASTER_EMAIL / MASTER_PASS não definidos — nenhum usuário master será criado automaticamente.');
  }
});

// Middleware de autenticação
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Token não fornecido' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Token inválido' });
    req.user = user;
    next();
  });
};

// Adicione esta função após as importações
async function downloadFontAwesome() {
    const cssPath = join(__dirname, '../frontend/css/fontawesome.min.css');
    const fontsDir = join(__dirname, '../frontend/webfonts');

    // Criar diretório de fontes se não existir
    if (!fs.existsSync(fontsDir)) {
        fs.mkdirSync(fontsDir, { recursive: true });
    }

    // Baixar CSS se não existir
    if (!fs.existsSync(cssPath)) {
        const cssUrl = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css';
        await downloadFile(cssUrl, cssPath);
        console.log('✅ Font Awesome CSS baixado com sucesso!');
    }
}

function downloadFile(url, dest) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(dest);
        https.get(url, response => {
            response.pipe(file);
            file.on('finish', () => {
                file.close();
                resolve();
            });
        }).on('error', err => {
            fs.unlink(dest, () => {});
            reject(err);
        });
    });
}

// Adicione esta linha antes do app.listen
await downloadFontAwesome();

// Adicione estas linhas após as configurações iniciais do app
app.use((req, res, next) => {
    res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; " +
        "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; " +
        "font-src 'self' https://cdnjs.cloudflare.com; " +
        "img-src 'self' data: https:; " +
        "script-src 'self' 'unsafe-inline'"
    );
    next();
});

// ========== ROTAS PÚBLICAS ==========
app.post('/api/login', (req, res) => {
  const { email, senha } = req.body;

  if (!email || !senha) {
    return res.status(400).json({ error: 'Email e senha são obrigatórios' });
  }

  db.get("SELECT * FROM usuarios WHERE email = ?", [email], (err, usuario) => {
    if (err || !usuario) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    if (!bcrypt.compareSync(senha, usuario.senha)) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    const token = jwt.sign(
      {
        id: usuario.id,
        empresa_id: usuario.empresa_id,
        role: usuario.role,
        nome: usuario.nome,
        email: usuario.email
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Buscar nome da empresa se houver
    if (usuario.empresa_id) {
      db.get("SELECT nome FROM empresas WHERE id = ?", [usuario.empresa_id], (err, empresa) => {
        res.json({
          token,
          usuario: {
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email,
            role: usuario.role,
            empresa_id: usuario.empresa_id,
            empresa_nome: empresa ? empresa.nome : null
          }
        });
      });
    } else {
      res.json({
        token,
        usuario: {
          id: usuario.id,
          nome: usuario.nome,
          email: usuario.email,
          role: usuario.role,
          empresa_id: null,
          empresa_nome: null
        }
      });
    }
  });
});

// ========== ROTAS DE EMPRESAS ==========
app.get('/api/empresas', authenticateToken, (req, res) => {
  if (req.user.role !== 'master') {
    return res.status(403).json({ error: 'Acesso negado' });
  }

  db.all("SELECT * FROM empresas ORDER BY nome", (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/empresas', authenticateToken, (req, res) => {
  if (req.user.role !== 'master') {
    return res.status(403).json({ error: 'Acesso negado' });
  }

  const { nome } = req.body;
  if (!nome) {
    return res.status(400).json({ error: 'Nome é obrigatório' });
  }

  db.run("INSERT INTO empresas (nome) VALUES (?)", [nome], function (err) {
    if (err) return res.status(400).json({ error: 'Empresa já existe' });
    res.json({ id: this.lastID, nome });
  });
});

// ========== ROTAS DE USUÁRIOS ==========
app.get('/api/usuarios', authenticateToken, (req, res) => {
  if (req.user.role !== 'master') {
    return res.status(403).json({ error: 'Acesso negado' });
  }

  db.all(`
    SELECT u.*, e.nome as empresa_nome 
    FROM usuarios u 
    LEFT JOIN empresas e ON u.empresa_id = e.id 
    WHERE u.role != 'master'
    ORDER BY u.nome
  `, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/usuarios', authenticateToken, (req, res) => {
  if (req.user.role !== 'master') {
    return res.status(403).json({ error: 'Acesso negado' });
  }

  const { empresa_id, email, senha, nome } = req.body;

  if (!email || !senha || !nome) {
    return res.status(400).json({ error: 'Email, senha e nome são obrigatórios' });
  }

  const senhaHash = bcrypt.hashSync(senha, 10);

  db.run("INSERT INTO usuarios (empresa_id, email, senha, nome, role) VALUES (?, ?, ?, ?, 'user')",
    [empresa_id, email, senhaHash, nome], function (err) {
      if (err) return res.status(400).json({ error: 'Erro ao criar usuário' });
      res.json({
        id: this.lastID,
        empresa_id,
        email,
        nome,
        role: 'user',
        created_at: new Date().toISOString()
      });
    });
});

// NOVA ROTA: Excluir usuário (apenas master)
app.delete('/api/usuarios/:id', authenticateToken, (req, res) => {
  if (req.user.role !== 'master') {
    return res.status(403).json({ error: 'Acesso negado' });
  }
  const { id } = req.params;
  db.run("DELETE FROM usuarios WHERE id = ? AND role != 'master'", [id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado ou não pode excluir master' });
    }
    res.json({ message: 'Usuário excluído com sucesso', id: parseInt(id) });
  });
});

// ========== ROTAS DE CLIENTES ==========
// Substituir a implementação atual por esta versão que permite master acessar todos os clientes
// e trata corretamente o parâmetro de busca.
app.get('/api/clientes', authenticateToken, (req, res) => {
  const { search } = req.query;

  // Se usuário master, não filtrar por empresa_id
  let sql = "SELECT * FROM clientes";
  const params = [];

  if (req.user.role !== 'master') {
    sql += " WHERE empresa_id = ?";
    params.push(req.user.empresa_id);
  }

  if (search && search.trim() !== '') {
    if (params.length === 0) {
      sql += " WHERE dados LIKE ?";
    } else {
      sql += " AND dados LIKE ?";
    }
    params.push(`%${search}%`);
  }

  sql += " ORDER BY created_at DESC";

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    try {
      const clientes = rows.map(row => ({
        ...row,
        dados: JSON.parse(row.dados)
      }));
      res.json(clientes);
    } catch (parseError) {
      res.status(500).json({ error: 'Erro ao processar dados dos clientes' });
    }
  });
});

app.post('/api/clientes', authenticateToken, (req, res) => {
  const dadosCliente = req.body;

  if (!dadosCliente.nome) {
    return res.status(400).json({ error: 'Nome é obrigatório' });
  }

  const dadosString = JSON.stringify(dadosCliente);

  db.run("INSERT INTO clientes (empresa_id, dados) VALUES (?, ?)",
    [req.user.empresa_id, dadosString], function (err) {
      if (err) return res.status(500).json({ error: err.message });

      res.json({
        id: this.lastID,
        empresa_id: req.user.empresa_id,
        dados: dadosCliente,
        created_at: new Date().toISOString()
      });
    });
});

app.put('/api/clientes/:id', authenticateToken, (req, res) => {
  const { id } = req.params;
  const dadosCliente = req.body;

  if (!dadosCliente.nome) {
    return res.status(400).json({ error: 'Nome é obrigatório' });
  }

  const dadosString = JSON.stringify(dadosCliente);

  if (req.user.role === 'master') {
    db.run("UPDATE clientes SET dados = ? WHERE id = ?",
      [dadosString, id], function (err) {
        if (err) return res.status(500).json({ error: err.message });

        if (this.changes === 0) {
          return res.status(404).json({ error: 'Cliente não encontrado' });
        }

        res.json({
          id: parseInt(id),
          dados: dadosCliente
        });
      });
  } else {
    db.run("UPDATE clientes SET dados = ? WHERE id = ? AND empresa_id = ?",
      [dadosString, id, req.user.empresa_id], function (err) {
        if (err) return res.status(500).json({ error: err.message });

        if (this.changes === 0) {
          return res.status(404).json({ error: 'Cliente não encontrado' });
        }

        res.json({
          id: parseInt(id),
          empresa_id: req.user.empresa_id,
          dados: dadosCliente
        });
      });
  }
});

app.delete('/api/clientes/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  if (req.user.role === 'master') {
    db.run("DELETE FROM clientes WHERE id = ?",
      [id], function (err) {
        if (err) return res.status(500).json({ error: err.message });

        if (this.changes === 0) {
          return res.status(404).json({ error: 'Cliente não encontrado' });
        }

        res.json({ message: 'Cliente deletado com sucesso', id: parseInt(id) });
      });
  } else {
    db.run("DELETE FROM clientes WHERE id = ? AND empresa_id = ?",
      [id, req.user.empresa_id], function (err) {
        if (err) return res.status(500).json({ error: err.message });

        if (this.changes === 0) {
          return res.status(404).json({ error: 'Cliente não encontrado' });
        }

        res.json({ message: 'Cliente deletado com sucesso', id: parseInt(id) });
      });
  }
});

// Atualizar rota duplicate para permitir master (sem filtrar por empresa_id quando master)
app.post('/api/clientes/:id/duplicate', authenticateToken, (req, res) => {
  const { id } = req.params;

  const selectSql = req.user.role === 'master'
    ? "SELECT * FROM clientes WHERE id = ?"
    : "SELECT * FROM clientes WHERE id = ? AND empresa_id = ?";

  const selectParams = req.user.role === 'master' ? [id] : [id, req.user.empresa_id];

  db.get(selectSql, selectParams, (err, row) => {
    if (err || !row) {
      return res.status(404).json({ error: 'Cliente não encontrado' });
    }

    try {
      const dados = JSON.parse(row.dados);
      dados.nome = `${dados.nome} (cópia)`;
      const dadosString = JSON.stringify(dados);

      db.run("INSERT INTO clientes (empresa_id, dados) VALUES (?, ?)",
        [row.empresa_id || null, dadosString], function (err) {
          if (err) return res.status(500).json({ error: err.message });

          res.json({
            id: this.lastID,
            empresa_id: row.empresa_id,
            dados: dados,
            created_at: new Date().toISOString()
          });
        });
    } catch (parseError) {
      res.status(500).json({ error: 'Erro ao processar dados do cliente' });
    }
  });
});

// ROTA: Obter cliente por ID (permitir master obter sem filtro por empresa)
app.get('/api/clientes/:id', authenticateToken, (req, res) => {
  const { id } = req.params;

  const selectSql = req.user.role === 'master'
    ? "SELECT * FROM clientes WHERE id = ?"
    : "SELECT * FROM clientes WHERE id = ? AND empresa_id = ?";

  const params = req.user.role === 'master' ? [id] : [id, req.user.empresa_id];

  db.get(selectSql, params, (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Cliente não encontrado' });

    try {
      const cliente = {
        ...row,
        dados: JSON.parse(row.dados)
      };
      res.json(cliente);
    } catch (parseError) {
      res.status(500).json({ error: 'Erro ao processar dados do cliente' });
    }
  });
});

// ========== ROTAS DE TEMPLATES ==========
app.get('/api/templates', authenticateToken, (req, res) => {
  let sql = "SELECT * FROM templates";
  let params = [];

  if (req.user.role === 'master' && req.query.empresa_id) {
    sql += " WHERE empresa_id = ?";
    params = [req.query.empresa_id];
  } else if (req.user.role !== 'master') {
    sql += " WHERE empresa_id = ?";
    params = [req.user.empresa_id];
  }

  sql += " ORDER BY nome";

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    try {
      const templates = rows.map(row => ({
        ...row,
        campos: JSON.parse(row.campos)
      }));
      res.json(templates);
    } catch (parseError) {
      res.status(500).json({ error: 'Erro ao processar templates' });
    }
  });
});

app.post('/api/templates', authenticateToken, upload.single('arquivo'), (req, res) => {
  // APENAS MASTER PODE CRIAR TEMPLATES
  if (req.user.role !== 'master') {
    return res.status(403).json({ error: 'Acesso negado. Apenas usuários master podem criar templates.' });
  }

  const { nome, campos, empresa_id } = req.body;

  if (!nome || !campos || !req.file) {
    return res.status(400).json({ error: 'Nome, campos e arquivo são obrigatórios' });
  }

  if (!empresa_id) {
    return res.status(400).json({ error: 'Empresa é obrigatória' });
  }

  try {
    const camposArray = JSON.parse(campos);
    const camposString = JSON.stringify(camposArray);

    db.run("INSERT INTO templates (empresa_id, nome, arquivo, campos) VALUES (?, ?, ?, ?)",
      [empresa_id, nome, req.file.filename, camposString], function (err) {
        if (err) return res.status(500).json({ error: err.message });

        res.json({
          id: this.lastID,
          empresa_id: empresa_id,
          nome,
          arquivo: req.file.filename,
          campos: camposArray,
          created_at: new Date().toISOString()
        });
      });
  } catch (parseError) {
    res.status(400).json({ error: 'Formato inválido para campos' });
  }
});

// ========== ROTA DE GERAÇÃO DE DOCUMENTOS ==========
app.post('/api/gerar-documentos', authenticateToken, async (req, res) => {
  const { clienteIds, templateIds } = req.body;

  if (!clienteIds || !templateIds || clienteIds.length === 0 || templateIds.length === 0) {
    return res.status(400).json({ error: 'Selecione clientes e templates' });
  }

  const documentosGerados = [];
  const errosGeracao = [];

  // Helpers para sqlite com Promise
  const dbGet = (sql, params = []) => {
    return new Promise((resolve, reject) => {
      db.get(sql, params, (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
  };

  // Preparar tarefas para cada combinação cliente x template
  const tarefas = [];

  for (const clienteId of clienteIds) {
    // obter cliente
    tarefas.push((async () => {
      try {
        // master pode acessar qualquer cliente; usuário normal apenas os da sua empresa
        const clienteRow = req.user.role === 'master'
          ? await dbGet("SELECT * FROM clientes WHERE id = ?", [clienteId])
          : await dbGet("SELECT * FROM clientes WHERE id = ? AND empresa_id = ?", [clienteId, req.user.empresa_id]);

         if (!clienteRow) {
           errosGeracao.push({ clienteId, error: 'Cliente não encontrado ou sem permissão' });
           return;
         }
         const cliente = JSON.parse(clienteRow.dados);
         
         // Construir mapa normalizado das chaves do cliente (case-insensitive, sem espaços)
         const clienteMap = {};
         Object.keys(cliente).forEach(k => {
           const keyNorm = String(k).toLowerCase().replace(/\s+/g, '');
           clienteMap[keyNorm] = cliente[k];
         });

        for (const templateId of templateIds) {
          // cada combinação vira uma tarefa encadeada aqui
          try {
            const templateRow = await dbGet("SELECT * FROM templates WHERE id = ?", [templateId]);
            if (!templateRow) {
              errosGeracao.push({ clienteId, templateId, error: 'Template não encontrado' });
              continue;
            }

            // Permissão: templates de outras empresas só Master pode usar
            if (req.user.role !== 'master' && templateRow.empresa_id !== req.user.empresa_id) {
              errosGeracao.push({ clienteId, templateId, error: 'Sem permissão para usar este template' });
              continue;
            }

            const templatePath = join(__dirname, 'uploads/templates', templateRow.arquivo);
            if (!fs.existsSync(templatePath)) {
              errosGeracao.push({ clienteId, templateId, error: 'Arquivo do template não encontrado' });
              continue;
            }

            // Pré-processar o .docx para juntar runs quebrados (resolve duplicate tag)
            let zip;
            try {
              const fixedBuffer = await fixDocxTemplate(templatePath);
              zip = new PizZip(fixedBuffer);
            } catch (preErr) {
              // se pré-processador falhar, tentar usar arquivo raw como fallback
              console.warn('Preprocessor failed, using raw file as fallback:', preErr);
              const raw = fs.readFileSync(templatePath);
              zip = new PizZip(raw);
            }

            const doc = new Docxtemplater(zip, {
              paragraphLoop: true,
              linebreaks: true,
            });

            // Preparar dados para substituição (usar mapa normalizado para suportar variações de case/espacos)
            const data = {};
            const camposTemplate = JSON.parse(templateRow.campos);

            camposTemplate.forEach(campo => {
              const campoKeyNorm = String(campo).toLowerCase().replace(/\s+/g, '');
              // Prioriza clienteMap (normalizado); se não encontrado, tenta a chave original (caso exista)
              const val = (clienteMap.hasOwnProperty(campoKeyNorm) ? clienteMap[campoKeyNorm] : (cliente[campo] !== undefined ? cliente[campo] : undefined));
              data[campo] = (val !== undefined && val !== null && String(val).trim() !== '') ? val : `[${campo.toUpperCase()} NÃO INFORMADO]`;
            });

            try {
              doc.render(data);
            } catch (renderErr) {
              // capturar e registrar erro de render, não interromper todo o processo
              errosGeracao.push({ clienteId, templateId, error: renderErr.message || 'Erro ao renderizar template', details: renderErr });
              continue;
            }

            const buf = doc.getZip().generate({ type: 'nodebuffer' });

            // Nome do arquivo
            const formatFileName = (str) => {
              return str
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '') // Remove acentos
                .replace(/[^a-zA-Z0-9\s-]/g, '') // Remove caracteres especiais
                .replace(/\s+/g, ' ') // Remove espaços múltiplos
                .trim();
            };

            // Usar valores normalizados para nome e cpf também
            const clienteNomeRaw = clienteMap['nome'] || cliente.nome || 'cliente';
            const clienteCpfRaw = clienteMap['cpf'] || cliente.cpf || 'sem-cpf';
            const clienteNome = formatFileName(clienteNomeRaw);
            const clienteCpf = String(clienteCpfRaw).replace(/[^\d]/g, '');

            const templateNome = formatFileName(templateRow.nome);

            // Se cliente tem múltiplos do mesmo template, adicionar contador
            const existingCount = documentosGerados.filter(d => 
              d.template === templateRow.nome && d.cliente === cliente.nome
            ).length;

            const suffix = existingCount > 0 ? `_${existingCount + 1}` : '';
            const nomeArquivo = `${templateNome} - ${clienteNome} - ${clienteCpf}${suffix}.docx`;
            const outputDir = join(__dirname, 'uploads/gerados');
            if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

            const outputPath = join(outputDir, nomeArquivo);

            // Salvar apenas DOCX por enquanto
            fs.writeFileSync(outputPath, buf);

            documentosGerados.push({
                nome: nomeArquivo,
                url: `/uploads/gerados/${nomeArquivo}`,
                cliente: cliente.nome || 'cliente',
                template: templateRow.nome,
                cpf: cliente.cpf || 'N/A'
            });

          } catch (innerErr) {
            errosGeracao.push({ clienteId, templateId, error: innerErr.message || String(innerErr) });
          }
        }
      } catch (err) {
        errosGeracao.push({ clienteId, error: err.message || String(err) });
      }
    })());
  }

  // Executar todas tarefas e aguardar
  try {
    await Promise.all(tarefas); // tarefas já são Promises
  } catch (execErr) {
    console.error('Erro ao executar tarefas de geração:', execErr);
    // não abortar, vamos retornar o que foi gerado junto com os erros
  }

  // Responder com sucessos e erros
  res.json({
    success: true,
    documentos: documentosGerados,
    total: documentosGerados.length,
    errors: errosGeracao
  });
});

// ========== ROTA PARA DOWNLOAD DE DOCUMENTOS ==========
app.get('/api/download/:filename', authenticateToken, async (req, res) => {
  const filename = req.params.filename;
  const format = req.query.format?.toLowerCase() || 'docx';
  const filePath = join(__dirname, 'uploads/gerados', filename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Arquivo não encontrado' });
  }

  try {
    if (format === 'pdf') {
      const pdfPath = filePath.replace(/\.docx$/, '.pdf');
      
      // Converter apenas se PDF não existe
      if (!fs.existsSync(pdfPath)) {
        const success = await convertToPDF(filePath, pdfPath);
        if (!success) {
          return res.status(500).json({ error: 'Erro na conversão para PDF' });
        }
      }
      
      res.download(pdfPath, filename.replace(/\.docx$/, '.pdf'));
    } else {
      res.download(filePath, filename);
    }
  } catch (err) {
    console.error('Erro no download:', err);
    res.status(500).json({ error: 'Erro ao processar download' });
  }
});

// ========== ROTAS PARA PÁGINAS ==========
app.get('/', (req, res) => {
  res.sendFile(join(__dirname, '../frontend/index.html'));
});

app.get('/dashboard', (req, res) => {
  res.sendFile(join(__dirname, '../frontend/dashboard.html'));
});

app.get('/clientes', (req, res) => {
  res.sendFile(join(__dirname, '../frontend/clientes.html'));
});

app.get('/documentos', (req, res) => {
  res.sendFile(join(__dirname, '../frontend/documentos.html'));
});

app.get('/templates', (req, res) => {
  res.sendFile(join(__dirname, '../frontend/templates.html'));
});

app.get('/empresas', (req, res) => {
  res.sendFile(join(__dirname, '../frontend/empresas.html'));
});

app.get('/usuarios', (req, res) => {
  res.sendFile(join(__dirname, '../frontend/usuarios.html'));
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
});