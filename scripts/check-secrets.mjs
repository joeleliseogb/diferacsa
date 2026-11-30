#!/usr/bin/env node
/**
 * Secret Guard — Escáner ligero de credenciales y llaves privadas antes de commit/CI.
 * Bloquea cualquier intento de subir contraseñas, tokens o llaves privadas al repositorio.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_FILES = new Set(['.env.example', 'package-lock.json', 'scripts/check-secrets.mjs']);

// Archivos heredados en remediación programada (Fase B/C — registrados en auditoría EGM)
const LEGACY_ALLOWLIST = new Set([
  'src/lib/digifact-service.ts',
  'src/app/api/fel/certify/route.ts',
  'src/app/api/fel/cancel/route.ts',
  'src/lib/user-service.ts',
  'src/lib/settings-service.ts',
]);

const SECRET_PATTERNS = [
  { name: 'Private Key Header', regex: /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/ },
  { name: 'Sentry Auth Token', regex: /\bsntry[su]_[A-Za-z0-9_]{20,}\b/ },
  { name: 'AWS Access Key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'GitHub Token', regex: /\bgh[pousr]_[A-Za-z0-9]{25,}\b/ },
  {
    name: 'Hardcoded Password Assignment',
    regex:
      /\b(?:password|passwd|api[_-]?secret|client[_-]?secret)\s*[:=]\s*['"`][^'"`\s]{4,}['"`]/i,
  },
];

const checkAll = process.argv.includes('--all');
const includeLegacy = process.argv.includes('--strict');

function getFilesToScan() {
  try {
    const args = checkAll
      ? ['ls-files']
      : ['diff', '--cached', '--name-only', '--diff-filter=ACMR'];
    const output = execFileSync('git', args, { encoding: 'utf8' }).trim();
    if (!output) return [];
    return output.split('\n').filter(Boolean);
  } catch {
    return [];
  }
}

const files = getFilesToScan();
const findings = [];

for (const relPath of files) {
  const normalized = relPath.replace(/\\/g, '/');
  if (ALLOWED_FILES.has(normalized)) continue;
  if (!includeLegacy && LEGACY_ALLOWLIST.has(normalized)) continue;
  if (
    normalized.endsWith('.png') ||
    normalized.endsWith('.jpg') ||
    normalized.endsWith('.pdf') ||
    normalized.endsWith('.db')
  ) {
    continue;
  }

  const fullPath = path.resolve(process.cwd(), normalized);
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) continue;

  const content = fs.readFileSync(fullPath, 'utf8');
  const lines = content.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const rule of SECRET_PATTERNS) {
      if (rule.regex.test(line)) {
        findings.push({
          file: normalized,
          line: i + 1,
          rule: rule.name,
        });
      }
    }
  }
}

if (findings.length > 0) {
  console.error('\n❌ [Secret Guard] Se detectaron posibles secretos o credenciales en el código:');
  for (const f of findings) {
    console.error(`  - ${f.file}:${f.line}  (${f.rule})`);
  }
  console.error(
    '\nMueve cualquier credencial a .env.local (nunca al código fuente) y vuelve a intentar.\n',
  );
  process.exit(1);
}

console.log(`✅ [Secret Guard] ${files.length} archivo(s) verificados sin secretos filtrados.`);
