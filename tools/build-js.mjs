// Build wrapper: runs the standard Vite build (client + server environments
// configured by the Devvit plugin) but writes bundle output through JS fs
// instead of the bundler's native writer. Output files are identical to a
// plain `vite build`: dist/client/* and dist/server/*.
import fs from 'node:fs';
import path from 'node:path';
import { createBuilder } from 'vite';

const root = process.cwd();
const watch = process.argv.includes('--watch');

const outDirs = {
  client: path.resolve(root, 'dist/client'),
  server: path.resolve(root, 'dist/server'),
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function writeWithRetry(target, data) {
  let lastError;
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      fs.writeFileSync(target, data);
      return;
    } catch (e) {
      lastError = e;
      if (e.code !== 'EPERM' && e.code !== 'EACCES') throw e;
      await sleep(1500 + attempt * 500);
    }
  }
  throw lastError;
}

async function writeBundle(environmentName, bundle) {
  const outDir = outDirs[environmentName] ?? path.resolve(root, 'dist', environmentName);
  fs.mkdirSync(outDir, { recursive: true });
  for (const [fileName, item] of Object.entries(bundle)) {
    const target = path.join(outDir, fileName);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (item.type === 'chunk') {
      await writeWithRetry(target, item.code);
      if (item.map) {
        const mapName = `${fileName}.map`;
        if (!bundle[mapName]) {
          await writeWithRetry(path.join(outDir, mapName), JSON.stringify(item.map));
        }
      }
    } else if (item.type === 'asset') {
      await writeWithRetry(target, item.source);
    }
    await sleep(250);
  }
}

const captureWritePlugin = {
  name: 'capture-write',
  enforce: 'post',
  config() {
    return {
      environments: {
        client: { build: { write: false, emptyOutDir: false } },
        server: { build: { write: false, emptyOutDir: false } },
      },
    };
  },
  async generateBundle(_options, bundle) {
    const environmentName = this.environment?.name ?? 'client';
    await writeBundle(environmentName, bundle);
  },
};

for (const dir of Object.values(outDirs)) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

const builder = await createBuilder({
  configFile: path.resolve(root, 'vite.config.cjs'),
  plugins: [captureWritePlugin],
  build: {
    write: false,
    emptyOutDir: false,
    ...(watch ? { watch: {} } : {}),
  },
});

let result;
if (watch) {
  result = await builder.buildApp();
} else {
  for (const name of Object.keys(builder.environments)) {
    console.log(`[build-js] building environment ${name}`);
    await builder.build(builder.environments[name]);
  }
}

if (watch) {
  console.log('[build-js] watching for changes…');
  result.on('event', (event) => {
    if (event.code === 'BUNDLE_END') console.log('[build-js] rebuild complete');
    if (event.code === 'ERROR') console.error('[build-js] rebuild error', event.error);
  });
} else {
  console.log('[build-js] build complete');
}
