/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

/**
 * After the build, writes dist/sw.js: the service worker that makes the installed phone app
 * work offline. It precaches every file in dist/, and its version is a hash of them, so each
 * deploy that changes anything replaces the old cache.
 */
function offlinePlugin(): Plugin {
  let outDir = 'dist';
  let root = '.';
  return {
    name: 'offline-service-worker',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
          const full = join(dir, name);
          if (statSync(full).isDirectory()) walk(full);
          else if (name !== 'sw.js' && name !== '.DS_Store') files.push(full);
        }
      };
      walk(outDir);
      files.sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(relative(outDir, f)).update(readFileSync(f));
      const urls = files.map((f) => './' + relative(outDir, f).split('\\').join('/'));
      const template = readFileSync(resolve(root, 'pwa/sw-template.js'), 'utf8');
      const sw = template
        .replace('= __VERSION__;', '= ' + JSON.stringify(hash.digest('hex').slice(0, 12)) + ';')
        .replace('= __PRECACHE__;', '= ' + JSON.stringify(urls, null, 2) + ';');
      writeFileSync(join(outDir, 'sw.js'), sw);
    },
  };
}

// base: './' makes the build work from any sub-path (GitHub Pages) as well as a root domain (Vercel).
export default defineConfig({
  base: './',
  plugins: [react(), offlinePlugin()],
  define: {
    // Vercel sets this at build time to the project's main domain (e.g. my-site.vercel.app).
    __PROD_HOST__: JSON.stringify(process.env.VERCEL_PROJECT_PRODUCTION_URL ?? ''),
  },
  test: { environment: 'node' },
});
