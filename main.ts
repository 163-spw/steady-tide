// Sandbox entrypoint: copy the bind receipt to /output (offline, no secrets).
import { copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('/output', { recursive: true });
copyFileSync('/bot/PREDICTED.json', '/output/PREDICTED.json');
