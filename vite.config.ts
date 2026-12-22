import { createHash } from 'node:crypto';
import { copyFile, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig, normalizePath, type Plugin } from 'vite';
import { writeRollbackPwaManifests } from './scripts/redesign/rollback-pwa';

/**
 * In dev, serve the Learn/Lab app at the same URLs as the packaged web build.
 */
function serveAppShellAtRoot(): Plugin {
  return {
    name: 'serve-app-shell-at-root',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const url = req.url ?? '';
        const path = url.split('?')[0];
        if (path === '/' || path === '/index.html') {
          req.url = '/app.html' + url.slice(path.length);
        }
        next();
      });
    }
  };
}

/** Stamp the public service-worker template with the exact emitted bundle. */
function stampServiceWorkerRevision(): Plugin {
  let rollback = false;
  return {
    name: 'stamp-service-worker-revision',
    apply: 'build',
    configResolved(config) {
      rollback = config.mode === 'legacy-rollback';
    },
    async writeBundle(options) {
      const outputDirectory = resolve(process.cwd(), options.dir ?? 'dist');
      if (rollback) {
        await copyFile(resolve(outputDirectory, 'legacy.html'), resolve(outputDirectory, 'app.html'));
        await writeRollbackPwaManifests(outputDirectory);
      }
      // Vite can remove empty HTML wrapper chunks after generateBundle hooks run.
      // Cache the files actually written, because a missing URL aborts installation.
      const buildAssets = (await readdir(resolve(outputDirectory, 'assets'), { withFileTypes: true }))
        .filter((entry) => entry.isFile())
        .map((entry) => `./assets/${entry.name}`)
        .sort();
      const template = await readFile(resolve(process.cwd(), 'public/sw.js'), 'utf8');
      const hash = createHash('sha256').update(template);
      for (const path of [
        'app.html',
        'next.html',
        'legacy.html',
        'manifest.webmanifest',
        'manifest.ko.webmanifest',
        ...buildAssets
      ]) {
        hash.update(path);
        hash.update(await readFile(resolve(outputDirectory, path)));
      }
      const revision = hash.digest('hex').slice(0, 16);
      const worker = template
        .replaceAll('__BUILD_REVISION__', revision)
        .replace('/* __BUILD_ASSETS__ */', buildAssets.map((asset) => JSON.stringify(asset)).join(', '));
      await writeFile(resolve(outputDirectory, 'sw.js'), worker, 'utf8');
    }
  };
}

function watchPathKey(path: string): string {
  const normalized = normalizePath(resolve(import.meta.dirname, path));
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}

const temporaryArtifactsDirectory = watchPathKey('tmp');
const reloadableModuleOwners: readonly string[] = ['entry', 'application', 'learn'];

function resolveModulePreloads(
  filename: string,
  dependencies: string[],
  { hostId, hostType }: { hostId: string; hostType: 'html' | 'js' }
): string[] {
  // The recovery shell can use its normal module imports without eager HTML hints.
  if (hostType === 'html' && hostId === 'legacy.html') return [];
  // Older WebKit builds can retain a failed modulepreload across a page reload.
  // Let reloadable modules request each import directly while preloading its dependencies.
  if (hostType !== 'js' || !filename.endsWith('.js')) return dependencies;
  const owner = /^assets\/([A-Za-z0-9_-]+)-[A-Za-z0-9_-]{8}\.js$/.exec(hostId)?.[1];
  if (owner && reloadableModuleOwners.includes(owner))
    return dependencies.filter((dependency) => dependency !== filename);
  return dependencies;
}

export default defineConfig({
  appType: 'mpa',
  plugins: [
    serveAppShellAtRoot(),
    stampServiceWorkerRevision(),
    {
      name: 'hash-recovery-preload-policy',
      apply: 'build',
      augmentChunkHash(chunk) {
        // Vite rewrites preload dependencies after Rolldown computes the chunk hash.
        if (reloadableModuleOwners.includes(chunk.name)) {
          return JSON.stringify([reloadableModuleOwners, resolveModulePreloads.toString()]);
        }
      }
    }
  ],
  // Relative asset URLs so the production build works when served from any path
  // (e.g. a GitHub Pages project site under /repo/, or a plain static server),
  // not only from the web root.
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
    watch: {
      // Generated verification artifacts live under the repo-local tmp directory.
      ignored(path: string) {
        const candidate = watchPathKey(path);
        return candidate === temporaryArtifactsDirectory || candidate.startsWith(`${temporaryArtifactsDirectory}/`);
      }
    },
    headers: {
      'Content-Security-Policy': [
        "default-src 'self'",
        "script-src 'self' 'wasm-unsafe-eval'",
        "style-src 'self'",
        "img-src 'self' data: blob:",
        "media-src 'self' blob:",
        "worker-src 'self'",
        "connect-src 'self' ws://127.0.0.1:* ws://localhost:*",
        "manifest-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'"
      ].join('; ')
    }
  },
  worker: {
    format: 'es',
    rolldownOptions: {
      output: {
        // Keep worker entries out of dependency chunks so no chunk imports its entry back.
        // WebKit can fail during initialization when a worker entry is part of an import cycle.
        strictExecutionOrder: true,
        codeSplitting: {
          groups: [
            {
              name: 'worker-runtime',
              test: (id: string) => /[/\\](?:src|node_modules)[/\\]/.test(id) && !/\.worker\.[cm]?[jt]s$/.test(id),
              minSize: 0,
              maxSize: 275_000
            }
          ]
        }
      }
    }
  },
  build: {
    sourcemap: false,
    modulePreload: {
      polyfill: true,
      resolveDependencies: resolveModulePreloads
    },
    target: 'es2022',
    rollupOptions: {
      input: {
        app: 'app.html',
        next: 'next.html',
        legacy: 'legacy.html',
        reviewer: 'reviewer.html'
      },
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
        // Code-split the independent subsystems out of the single application
        // bundle. Runtime app orchestration stays with the entry, while the
        // heavyweight analysis tabs and parity/research UI sit behind dynamic
        // imports. The standalone single-file build (vite.config.standalone.ts)
        // inlines everything and is unaffected.
        manualChunks(id: string) {
          if (id === '\0vite/preload-helper.js') return 'preload-helper';
          const path = id.replace(/\\/g, '/');
          if (!path.includes('/src/')) return undefined;
          if (path.includes('/src/app/parity/') || path.endsWith('/src/app/FeatureParityLayer.ts'))
            return 'research-ui';
          // One chunk per analysis tab so the lazy per-tab mount in
          // bootstrap.ts defers each tab's bytes until activation.
          const tab =
            /\/src\/app\/(LyapunovTab|ValidationTab|SweepTab|CompareTab|BifurcationTab|Phase3DTab|DensityTab|ExpansionLabTab|ResearchMatrixTab|GoldenCenterTab|ZeroOneTab|ClvTab|BasinTab|RqaTab|FtleTab|ResearchPlusTab)\.ts$/.exec(
              path
            );
          if (tab) return `tab-${tab[1]!.toLowerCase()}`;
          if (/\/src\/app\/(?:TabController|resultBadges|DomBinder)\.ts$/.test(path)) return 'app-tabs';
          if (path.includes('/src/physics/')) return 'physics';
          if (path.includes('/src/chaos/')) return 'chaos';
          if (path.includes('/src/research/')) return 'research';
          return undefined;
        }
      }
    }
  }
});
