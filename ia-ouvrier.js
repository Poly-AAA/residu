// L'IA tourne ici, à part, pour ne pas figer l'image
import { WebWorkerMLCEngineHandler } from 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/lib/index.js';
const h = new WebWorkerMLCEngineHandler();
self.onmessage = m => h.onmessage(m);
