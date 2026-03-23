#!/usr/bin/env node

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const result = spawn(
  'node',
  [join(__dirname, '..', 'dist', 'index.js'), ...process.argv.slice(2)],
  {
    stdio: 'inherit',
    env: { ...process.env }
  }
);

result.on('exit', (code) => {
  process.exit(code || 0);
});