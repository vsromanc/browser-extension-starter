import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as esbuild from 'esbuild';

const isDev = process.argv.includes('--watch');
const rootDir = process.cwd();
const srcDir = path.join(rootDir, 'src');
const appsDir = path.join(srcDir, 'apps');
const generatedDir = path.join(srcDir, 'generated');
const distDir = path.join(rootDir, 'dist');
const manifestTemplatePath = path.join(rootDir, 'manifest.base.json');
const htmlFiles = ['popup.html', 'options.html'];

async function loadTsModule(modulePath) {
    const result = await esbuild.build({
        entryPoints: [modulePath],
        bundle: true,
        format: 'esm',
        platform: 'node',
        target: ['node20'],
        write: false,
        logLevel: 'silent',
    });
    const [{ text }] = result.outputFiles;
    const dataUrl = `data:text/javascript;base64,${Buffer.from(text).toString('base64')}`;

    return import(dataUrl);
}

function toPosix(filePath) {
    return filePath.split(path.sep).join('/');
}

function toBuiltScriptPath(appId, sourcePath) {
    const parsed = path.parse(sourcePath);
    return toPosix(path.join('apps', appId, `${parsed.name}.js`));
}

async function getAppDirectories() {
    const entries = await readdir(appsDir, { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
}

async function loadApps() {
    const appIds = await getAppDirectories();
    const apps = [];

    for (const appId of appIds) {
        const configPath = path.join(appsDir, appId, 'app.config.ts');
        const appDir = path.join(appsDir, appId);
        await stat(configPath);
        const module = await loadTsModule(configPath);
        const appConfig = module.default;

        if (!appConfig || appConfig.appId !== appId) {
            throw new Error(`App config at ${configPath} must export default with appId "${appId}"`);
        }

        const scripts = [];
        for (const script of appConfig.scripts) {
            const builtJs = script.js.map((relativePath) => toBuiltScriptPath(appId, relativePath));

            for (const relativePath of script.js) {
                await stat(path.join(appDir, relativePath));
            }

            scripts.push({
                ...script,
                registrationId: `app:${appId}:${script.id}`,
                builtJs,
            });
        }

        apps.push({
            appId,
            name: appConfig.name,
            description: appConfig.description ?? '',
            enabled: appConfig.enabled ?? true,
            hostPermissions: [...new Set(appConfig.hostPermissions)],
            scripts,
        });
    }

    return apps;
}

function renderGeneratedRegistry(apps) {
    return `import type { AppRegistry } from '../lib/app-types';

export const APP_REGISTRY = ${JSON.stringify(apps, null, 4)} satisfies AppRegistry;
`;
}

async function writeGeneratedRegistry(apps) {
    await mkdir(generatedDir, { recursive: true });
    await writeFile(path.join(generatedDir, 'app-registry.ts'), renderGeneratedRegistry(apps), 'utf8');
}

async function writeManifest(apps) {
    const template = JSON.parse(await readFile(manifestTemplatePath, 'utf8'));
    const hostPermissions = [...new Set(apps.flatMap((app) => app.hostPermissions))];
    const manifest = {
        ...template,
        permissions: [...new Set([...(template.permissions ?? []), 'scripting'])],
        host_permissions: hostPermissions,
    };

    await writeFile(path.join(distDir, 'manifest.json'), `${JSON.stringify(manifest, null, 4)}\n`, 'utf8');
}

async function copyStaticAssets() {
    await mkdir(path.join(distDir, 'icons'), { recursive: true });
    await cp(path.join(rootDir, 'icons'), path.join(distDir, 'icons'), { recursive: true });

    for (const htmlFile of htmlFiles) {
        await cp(path.join(rootDir, htmlFile), path.join(distDir, htmlFile));
    }
}

const apps = await loadApps();
await writeGeneratedRegistry(apps);

const entryPoints = [
    path.join(srcDir, 'background.ts'),
    path.join(srcDir, 'popup.ts'),
    path.join(srcDir, 'options.ts'),
    ...apps.flatMap((app) =>
        app.scripts.flatMap((script) => script.js.map((relativePath) => path.join(appsDir, app.appId, relativePath))),
    ),
];

const context = await esbuild.context({
    entryPoints,
    bundle: true,
    outdir: distDir,
    outbase: srcDir,
    minify: !isDev,
    sourcemap: isDev,
    target: ['chrome100'],
    format: 'esm',
    plugins: [
        {
            name: 'inject-app-name',
            setup(build) {
                build.onLoad({ filter: /src\/apps\/[^/]+\/.+\.ts$/ }, async ({ path: filePath }) => {
                    if (filePath.endsWith('app.config.ts')) {
                        return null;
                    }

                    const source = await readFile(filePath, 'utf8');
                    const appName = path.basename(path.dirname(filePath));

                    return {
                        contents: `const APP_NAME = ${JSON.stringify(appName)};\n${source}`,
                        loader: 'ts',
                    };
                });
            },
        },
        {
            name: 'emit-extension-shell',
            setup(build) {
                build.onStart(async () => {
                    await rm(distDir, { recursive: true, force: true });
                    await mkdir(distDir, { recursive: true });
                    await writeGeneratedRegistry(apps);
                    await writeManifest(apps);
                    await copyStaticAssets();
                });
            },
        },
    ],
});

if (isDev) {
    await context.watch();
    console.log('Watching extension build...');
} else {
    await context.rebuild();
    await context.dispose();
    console.log('Build complete');
}
