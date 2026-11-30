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
    console.log("No performance files (*.perf.js) found.");
    process.exit(0);
}

console.log(`Found ${perfFiles.length} performance files. Running...\n`);

for (const file of perfFiles) {
    const relativePath = path.relative(rootDir, file);
    const fileDir = path.dirname(file);
    const fileName = path.basename(file);

    console.log(`----------------------------------------`);
    console.log(`Running: ${relativePath}`);
    console.log(`----------------------------------------`);

    try {
        // Run from the file's own directory to preserve the module and dependency context
        execSync(`node "${fileName}"`, { 
            cwd: fileDir, 
            stdio: "inherit" 
        });
    } catch (error) {
        console.error(`Error running file ${relativePath}`);
        process.exit(1);
    }
}