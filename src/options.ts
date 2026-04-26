import {
    loadStoredSettings,
    pruneAppSettings,
    resolveEffectiveApps,
    saveStoredSettings,
    toScriptOverride,
    validateEditableSettings,
} from './lib/app-settings';
import type { EditableScriptSettings, StoredAppSettings } from './lib/app-types';

const style = document.createElement('style');
style.textContent = `
    :root {
        color-scheme: light;
        --bg: #f5f1e8;
        --panel: rgba(255, 252, 245, 0.88);
        --ink: #1f1a14;
        --muted: #645748;
        --accent: #1a6a55;
        --line: rgba(31, 26, 20, 0.12);
        font-family: "IBM Plex Sans", "Segoe UI", sans-serif;
    }

    * {
        box-sizing: border-box;
    }

    body {
        margin: 0;
        background:
            radial-gradient(circle at top left, rgba(216, 143, 45, 0.18), transparent 28%),
            linear-gradient(180deg, #f3ecdf 0%, #e8e0d2 100%);
        color: var(--ink);
    }

    main {
        width: min(980px, calc(100vw - 32px));
        margin: 0 auto;
        padding: 28px 0 48px;
    }

    .hero,
    .app-card {
        border: 1px solid var(--line);
        background: var(--panel);
        box-shadow: 0 20px 40px rgba(65, 51, 34, 0.08);
    }

    .hero {
        margin-bottom: 24px;
        padding: 28px;
        border-radius: 24px;
    }

    .hero h1 {
        margin: 0 0 8px;
        font-size: clamp(28px, 5vw, 42px);
        letter-spacing: -0.04em;
    }

    .hero p,
    .meta,
    #status {
        color: var(--muted);
        line-height: 1.5;
    }

    .app-card {
        margin-bottom: 20px;
        padding: 20px;
        border-radius: 24px;
    }

    .app-header,
    .script-header,
    .actions {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        align-items: start;
    }

    .script-card {
        margin-top: 18px;
        padding: 18px;
        border: 1px solid var(--line);
        border-radius: 18px;
        background: rgba(255, 255, 255, 0.58);
    }

    .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 14px;
        margin-top: 16px;
    }

    label {
        display: grid;
        gap: 6px;
        font-size: 14px;
        color: var(--muted);
    }

    input[type="text"],
    textarea,
    select {
        width: 100%;
        border: 1px solid rgba(31, 26, 20, 0.16);
        border-radius: 14px;
        padding: 11px 12px;
        background: rgba(255, 255, 255, 0.9);
        color: var(--ink);
        font: inherit;
    }

    textarea {
        min-height: 110px;
        resize: vertical;
    }

    .toggle {
        display: inline-flex;
        gap: 10px;
        align-items: center;
        color: var(--ink);
    }

    .actions {
        margin: 22px 0 28px;
        align-items: center;
    }

    button {
        border: 0;
        border-radius: 999px;
        padding: 12px 18px;
        font: inherit;
        cursor: pointer;
    }

    #save {
        background: var(--accent);
        color: #fffaf3;
    }

    #reset {
        background: rgba(31, 26, 20, 0.08);
        color: var(--ink);
    }

    .errors {
        margin-top: 12px;
        color: #9a2a1c;
        font-size: 14px;
        line-height: 1.45;
        white-space: pre-wrap;
    }
`;
document.head.append(style);

function linesToArray(value: string): string[] | undefined {
    const items = value.split('\n').map((item) => item.trim()).filter(Boolean);
    return items.length ? items : undefined;
}

function arrayToLines(value?: string[]): string {
    return value?.join('\n') ?? '';
}

function checked(value: boolean | undefined): string {
    return value ? 'checked' : '';
}

function selected<T extends string>(value: T | undefined, expected: T): string {
    return value === expected ? 'selected' : '';
}

function renderShell() {
    document.body.innerHTML = `
        <main>
            <section class="hero">
                <h1>Registered App Scripts</h1>
                <p>Each app ships defaults from its own config. Changes here are stored as local overrides and immediately reconcile the registered content scripts.</p>
            </section>
            <form id="settings-form">
                <div id="apps"></div>
                <div class="actions">
                    <button id="save" type="submit">Save Changes</button>
                    <button id="reset" type="button">Reset to Defaults</button>
                    <span id="status"></span>
                </div>
            </form>
        </main>
    `;
}

function renderApps(settings: StoredAppSettings) {
    const apps = resolveEffectiveApps(settings);
    const container = document.querySelector<HTMLDivElement>('#apps');
    if (!container) {
        return;
    }

    container.innerHTML = apps.map((app) => `
        <section class="app-card" data-app-id="${app.appId}">
            <div class="app-header">
                <div>
                    <h2>${app.name}</h2>
                    <p class="meta">${app.description || app.appId}</p>
                </div>
                <label class="toggle">
                    <input type="checkbox" data-role="app-enabled" ${checked(app.effectiveEnabled)} />
                    App enabled
                </label>
            </div>
            ${app.scripts.map((script) => `
                <article class="script-card" data-script-id="${script.id}">
                    <div class="script-header">
                        <div>
                            <h3>${script.id}</h3>
                            <p class="meta">${script.registrationId}<br />Files: ${script.builtJs.join(', ')}</p>
                        </div>
                        <label class="toggle">
                            <input type="checkbox" data-role="script-enabled" ${checked(script.effective.enabled)} />
                            Script enabled
                        </label>
                    </div>
                    <div class="grid">
                        <label>Matches
                            <textarea data-field="matches">${arrayToLines(script.effective.matches)}</textarea>
                        </label>
                        <label>Exclude matches
                            <textarea data-field="excludeMatches">${arrayToLines(script.effective.excludeMatches)}</textarea>
                        </label>
                        <label>Include globs
                            <textarea data-field="includeGlobs">${arrayToLines(script.effective.includeGlobs)}</textarea>
                        </label>
                        <label>Exclude globs
                            <textarea data-field="excludeGlobs">${arrayToLines(script.effective.excludeGlobs)}</textarea>
                        </label>
                        <label>Run at
                            <select data-field="runAt">
                                <option value="document_start" ${selected(script.effective.runAt, 'document_start')}>document_start</option>
                                <option value="document_end" ${selected(script.effective.runAt, 'document_end')}>document_end</option>
                                <option value="document_idle" ${selected(script.effective.runAt, 'document_idle')}>document_idle</option>
                            </select>
                        </label>
                        <label>Execution world
                            <select data-field="world">
                                <option value="ISOLATED" ${selected(script.effective.world, 'ISOLATED')}>ISOLATED</option>
                                <option value="MAIN" ${selected(script.effective.world, 'MAIN')}>MAIN</option>
                            </select>
                        </label>
                        <label class="toggle">
                            <input type="checkbox" data-field="allFrames" ${checked(script.effective.allFrames)} />
                            All frames
                        </label>
                        <label class="toggle">
                            <input type="checkbox" data-field="matchOriginAsFallback" ${checked(script.effective.matchOriginAsFallback)} />
                            Match origin as fallback
                        </label>
                        <label class="toggle">
                            <input type="checkbox" data-field="persistAcrossSessions" ${checked(script.effective.persistAcrossSessions)} />
                            Persist across sessions
                        </label>
                    </div>
                    <div class="errors" data-role="errors"></div>
                </article>
            `).join('')}
        </section>
    `).join('');
}

function readScriptSettings(scriptCard: HTMLElement): EditableScriptSettings {
    const field = (name: string) => scriptCard.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[data-field="${name}"]`);

    return {
        enabled: scriptCard.querySelector<HTMLInputElement>('[data-role="script-enabled"]')?.checked ?? true,
        matches: linesToArray((field('matches') as HTMLTextAreaElement).value) ?? [],
        excludeMatches: linesToArray((field('excludeMatches') as HTMLTextAreaElement).value),
        includeGlobs: linesToArray((field('includeGlobs') as HTMLTextAreaElement).value),
        excludeGlobs: linesToArray((field('excludeGlobs') as HTMLTextAreaElement).value),
        runAt: (field('runAt') as HTMLSelectElement).value as chrome.extensionTypes.RunAt,
        allFrames: (field('allFrames') as HTMLInputElement).checked,
        matchOriginAsFallback: (field('matchOriginAsFallback') as HTMLInputElement).checked,
        world: (field('world') as HTMLSelectElement).value as chrome.scripting.RegisteredContentScript['world'],
        persistAcrossSessions: (field('persistAcrossSessions') as HTMLInputElement).checked,
    };
}

async function collectFormState(): Promise<{ settings: StoredAppSettings; errors: string[] }> {
    const current = await loadStoredSettings();
    const effectiveApps = resolveEffectiveApps(current);
    const nextSettings: StoredAppSettings = { apps: {} };
    const errors: string[] = [];

    document.querySelectorAll<HTMLElement>('.app-card').forEach((appCard) => {
        const appId = appCard.dataset.appId;
        const app = effectiveApps.find((entry) => entry.appId === appId);
        if (!app || !appId) {
            return;
        }

        const appOverride: NonNullable<StoredAppSettings['apps']>[string] = {};
        const appEnabled = appCard.querySelector<HTMLInputElement>('[data-role="app-enabled"]')?.checked ?? app.enabled;

        if (appEnabled !== app.enabled) {
            appOverride.enabled = appEnabled;
        }

        appCard.querySelectorAll<HTMLElement>('.script-card').forEach((scriptCard) => {
            const scriptId = scriptCard.dataset.scriptId;
            const script = app.scripts.find((entry) => entry.id === scriptId);
            if (!script || !scriptId) {
                return;
            }

            const formSettings = readScriptSettings(scriptCard);
            const fieldErrors = validateEditableSettings(formSettings);
            const errorsNode = scriptCard.querySelector<HTMLElement>('[data-role="errors"]');

            if (errorsNode) {
                errorsNode.textContent = fieldErrors.join('\n');
            }

            if (fieldErrors.length) {
                errors.push(`${app.name}/${script.id}: ${fieldErrors.join(', ')}`);
                return;
            }

            const override = toScriptOverride(script, formSettings);
            if (Object.keys(override).length) {
                appOverride.scripts = {
                    ...(appOverride.scripts ?? {}),
                    [script.id]: override,
                };
            }
        });

        if (Object.keys(appOverride).length) {
            nextSettings.apps = {
                ...(nextSettings.apps ?? {}),
                [appId]: appOverride,
            };
        }
    });

    return {
        settings: pruneAppSettings(nextSettings),
        errors,
    };
}

async function loadAndRender() {
    renderShell();
    const settings = await loadStoredSettings();
    renderApps(settings);
}

document.addEventListener('submit', async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || form.id !== 'settings-form') {
        return;
    }

    event.preventDefault();
    const status = document.querySelector<HTMLElement>('#status');
    if (status) {
        status.textContent = '';
    }

    const { settings, errors } = await collectFormState();
    if (errors.length) {
        if (status) {
            status.textContent = 'Fix the highlighted validation errors.';
        }
        return;
    }

    await saveStoredSettings(settings);
    if (status) {
        status.textContent = 'Saved.';
    }
});

document.addEventListener('click', async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || target.id !== 'reset') {
        return;
    }

    await saveStoredSettings({});
    await loadAndRender();
    const status = document.querySelector<HTMLElement>('#status');
    if (status) {
        status.textContent = 'Defaults restored.';
    }
});

void loadAndRender();
