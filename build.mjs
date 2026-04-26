import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import * as esbuild from 'esbuild';

const isDev = process.argv.includes('--watch');
const appsDir = 'src/apps';

const appEntries = (await readdir(appsDir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(appsDir, entry.name, 'content.ts'));

const context = await esbuild.context({
    entryPoints: [
        'src/background.ts',
        ...appEntries,
        'src/popup.ts'
    ],
    bundle: true,
    outdir: 'dist',
    minify: !isDev,
    sourcemap: isDev,
    target: ['chrome100'],
    format: 'esm', // Essential for MV3 Service Workers
    plugins: [
        {
            name: 'inject-app-name',
            setup(build) {
                build.onLoad({ filter: /src\/apps\/[^/]+\/content\.ts$/ }, async ({ path: filePath }) => {
                    const source = await readFile(filePath, 'utf8');
                    const appName = path.basename(path.dirname(filePath));

                    return {
                        contents: `const APP_NAME = ${JSON.stringify(appName)};\n${source}`,
                        loader: 'ts'
                    };
                });
            }
        }
    ]
});

if (isDev) {
    await context.watch();
    console.log('⚡ Watching for changes...');
} else {
    await context.rebuild();
    await context.dispose();
    console.log('✅ Build complete');
}
