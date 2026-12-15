import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/**
 * Standalone build: inlines everything (JS + CSS) into a single self-contained
 * HTML file with classic (non-module-fetch) loading, so it can be opened by
 * double-clicking from the file system (`file://`) — no server required.
 *
 * Two adjustments are needed for `file://`:
 *  - the `<meta>` CSP `script-src 'self'` would block the inlined script, so it
 *    is relaxed to allow inline scripts/workers for this local artifact;
 *  - Learn/Lab workers are embedded and started from blob URLs because pages
 *    opened over `file://` cannot start sibling module workers directly.
 *
 * Output: `standalone/index.html`. Run with `npm run build:standalone`.
 */

const CSP_META_TAG = /<meta\b[^>]*\bhttp-equiv\s*=\s*["']Content-Security-Policy["'][^>]*>/i;

export function relaxCspForFileProtocolHtml(html: string): string {
  return html.replace(
    CSP_META_TAG,
    `<meta http-equiv="Content-Security-Policy" content="default-src 'self' 'unsafe-inline' data: blob:; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' data: blob:">`
  );
}

function relaxCspForFileProtocol(): Plugin {
  return {
    name: 'relax-csp-for-file-protocol',
    transformIndexHtml: relaxCspForFileProtocolHtml
  };
}

function preparePortableProductHtml(): Plugin {
  return {
    name: 'prepare-portable-product-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const filePolicy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; worker-src blob:; connect-src data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'">`;
        const fileHtml = html
          .replace(/<link\b[^>]*\brel="(?:manifest|apple-touch-icon)"[^>]*>/gi, '')
          .replace(/<p>\s*<a href="\.\/legacy\.html">[^<]*<\/a>\s*<\/p>/i, '')
          .replace(/<(?:meta|link)\b[^>]*?\s*\/>/gi, (tag) => tag.replace(/\s*\/>$/, '>'));
        return CSP_META_TAG.test(fileHtml)
          ? fileHtml.replace(CSP_META_TAG, filePolicy)
          : fileHtml.replace('<head>', `<head>\n    ${filePolicy}`);
      }
    }
  };
}

export default defineConfig(({ mode }) => {
  const rollback = mode === 'rollback';
  return {
    base: './',
    // Every application chunk is inlined by the plugin, so the Vite preload
    // loader would be dead code in the portable artifact.  Removing it keeps
    // the `file://` release semantically identical while avoiding a duplicate
    // runtime bootstrap.
    publicDir: rollback ? 'public' : false,
    plugins: [
      ...(!rollback ? [preparePortableProductHtml()] : []),
      ...(rollback ? [relaxCspForFileProtocol()] : []),
      viteSingleFile({ removeViteModuleLoader: true })
    ],
    experimental: {
      renderBuiltUrl(filename, context) {
        if (!rollback && context.hostType === 'js' && filename.endsWith('.worker.js')) {
          return { runtime: `__pendulumPortableWorkerUrl(${JSON.stringify(filename)})` };
        }
      }
    },
    worker: {
      format: 'iife',
      // Deterministic, hash-free worker filenames. The standalone build emits the
      // chaos/expansion workers as siblings of index.html; with a content hash in
      // the name every rebuild produced a *new* tracked file (and orphaned the
      // old one in git), churning history and risking an index.html that points at
      // an untracked worker. Stable names keep the tracked filename constant.
      rollupOptions: {
        output: {
          entryFileNames: '[name].js'
        }
      }
    },
    build: {
      outDir: rollback ? 'tmp/standalone-rollback' : 'standalone',
      emptyOutDir: true,
      target: 'es2022',
      modulePreload: false,
      assetsInlineLimit: 100_000_000,
      rollupOptions: {
        input: rollback ? 'legacy.html' : 'app.html',
        output: {
          minify: {
            compress: { target: 'es2022', maxIterations: 20 },
            mangle: { toplevel: true },
            codegen: { removeWhitespace: true, legalComments: 'none' }
          }
        }
      }
    }
  };
});
