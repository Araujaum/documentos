import { promisify } from 'util';
import libre from 'libreoffice-convert';
import fs from 'fs';
import { join } from 'path';

const libreConvert = promisify(libre.convert);

export async function convertToPDF(inputPath, outputPath) {
    try {
        const docxBuf = await fs.promises.readFile(inputPath);
        const pdfBuf = await libreConvert(docxBuf, '.pdf', undefined);
        await fs.promises.writeFile(outputPath, pdfBuf);
        return true;
    } catch (error) {
        console.error('Erro na conversão para PDF:', error);
        return false;
    }
}

export async function getOutputPath(originalPath, format = 'pdf') {
    const dir = join(process.cwd(), 'uploads', 'gerados');
    const baseName = originalPath.split('/').pop().replace(/\.[^/.]+$/, '');
    const outputPath = join(dir, `${baseName}.${format}`);
    
    // Garantir que diretório existe
    await fs.promises.mkdir(dir, { recursive: true });
    
    return outputPath;
}
