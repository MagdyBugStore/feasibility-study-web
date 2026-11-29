// After `vite build`: keep a clean copy of the SPA shell for the prerender (index.html gets overwritten by it).
import fs from 'node:fs/promises'
await fs.copyFile('dist/index.html', 'dist/spa.html')
console.log('dist/spa.html ready')
