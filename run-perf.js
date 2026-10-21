import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

function findPerfFiles(dir, fileList = []) {
    const files = fs.readdirSync(dir);

    for (const file of files) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat.isDirectory()) {
            if (!["node_modules", ".git", "dist", "build"].includes(file)) {
                findPerfFiles(filePath, fileList);
            }
        } else if (file.endsWith(".perf.js")) {
            fileList.push(filePath);
        }
    }

    return fileList;
}

const rootDir = process.cwd();
const perfFiles = findPerfFiles(rootDir);

if (perfFiles.length === 0) {
    console.log("Nenhum arquivo de performance (*.perf.js) encontrado.");
    process.exit(0);
}

console.log(`Encontrados ${perfFiles.length} arquivos de performance. Executando...\n`);

for (const file of perfFiles) {
    const relativePath = path.relative(rootDir, file);
    const fileDir = path.dirname(file);
    const fileName = path.basename(file);

    console.log(`----------------------------------------`);
    console.log(`Executando: ${relativePath}`);
    console.log(`----------------------------------------`);

    try {
        // Executa dentro do diretório do próprio arquivo para respeitar o contexto de módulos e dependências
        execSync(`node "${fileName}"`, { 
            cwd: fileDir, 
            stdio: "inherit" 
        });
    } catch (error) {
        console.error(`Erro ao executar o arquivo ${relativePath}`);
        process.exit(1);
    }
}