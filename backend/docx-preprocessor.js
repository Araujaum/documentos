import fs from 'fs';
import PizZip from 'pizzip';

/**
 * Lê um .docx, limpa tags handlebars que foram quebradas por runs do Word
 * e retorna um Buffer pronto para passar ao PizZip / Docxtemplater.
 *
 * Uso:
 * const fixedBuffer = await fixDocxTemplate(templatePath);
 * const zip = new PizZip(fixedBuffer);
 */
export async function fixDocxTemplate(filePath) {
	// ...validações simples...
	if (!fs.existsSync(filePath)) throw new Error('Template not found: ' + filePath);
	const content = fs.readFileSync(filePath);
	const zip = new PizZip(content);

	// regex para arquivos XML relevantes dentro do docx
	const xmlFilePatterns = [
		'word/document.xml',
		/^word\/header\d*\.xml$/,
		/^word\/footer\d*\.xml$/,
		'word/footnotes.xml',
		'word/endnotes.xml',
	];

	// percorre arquivos do zip e aplica correção quando o nome combina
	Object.keys(zip.files).forEach((name) => {
		const match = xmlFilePatterns.some((p) => (p instanceof RegExp ? p.test(name) : p === name));
		if (!match) return;
		const xml = zip.file(name).asText();

		// 1) Remove tags XML entre as chaves de handlebars para colar runs quebrados:
		//    Ex: {{NOME</w:t><w:t>}}  ->  {{NOME}}
		let fixed = xml.replace(/\{\{([\s\S]*?)\}\}/g, (m, inner) => {
			const clean = inner.replace(/<\/?[^>]+>/g, ''); // remove tags XML internas
			return '{{' + clean + '}}';
		});

		// 2) Colapsa aberturas/fechamentos de chaves repetidas por algum problema
		fixed = fixed.replace(/\{\{\s*\{+/g, '{{').replace(/\}+\s*\}\}/g, '}}');

		// 3) Remove espaços internos acidentais dentro das chaves (opcional):
		fixed = fixed.replace(/\{\{\s+([^\}]+?)\s+\}\}/g, '{{$1}}');

		zip.file(name, fixed);
	});

	// gera nodebuffer para uso com PizZip/Docxtemplater
	return zip.generate({ type: 'nodebuffer' });
}
