import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const outDir = path.join(root, 'combined-dist');

console.log('[build:combined] Installing Dental Dashbaord dependencies...');
execSync('npm --prefix "Dental Dashbaord" install', { stdio: 'inherit' });
console.log('[build:combined] Building Dental Dashbaord...');
execSync('npm --prefix "Dental Dashbaord" run build', { stdio: 'inherit' });

console.log('[build:combined] Installing super admin dependencies...');
execSync('npm --prefix "super admin" install', { stdio: 'inherit' });
console.log('[build:combined] Building super admin (base: /ZNS/)...');
execSync('npm --prefix "super admin" run build', { stdio: 'inherit' });

fs.rmSync(outDir, { recursive: true, force: true });
fs.cpSync(path.join(root, 'Dental Dashbaord', 'dist'), outDir, { recursive: true });
fs.cpSync(path.join(root, 'super admin', 'dist'), path.join(outDir, 'ZNS'), { recursive: true });

console.log('[build:combined] Done! Combined output ready at combined-dist/');
