import { readFileSync } from 'node:fs';
import { createVontaApp } from '../build/vonta-server.mjs';

const demoSigningKey = readFileSync(new URL('../build/demo-session.bin', import.meta.url));
export default createVontaApp({ demoSigningKey });
