import { APP_REGISTRY } from '../generated/app-registry';
import { EDITABLE_SCRIPT_FIELDS } from './app-types';
import type {
    AppOverride,
    AppRegistryEntry,
    AppScriptConfig,
    EditableScriptSettings,
    ScriptOverride,
    StoredAppSettings,
} from './app-types';

export const STORAGE_KEY = 'appSettings';
export const SCRIPT_ID_PREFIX = 'app:';

export type EffectiveAppScript = AppScriptConfig & {
    appEnabled: boolean;
    effective: EditableScriptSettings;
};

export type EffectiveApp = Omit<AppRegistryEntry, 'scripts'> & {
    effectiveEnabled: boolean;
    scripts: EffectiveAppScript[];
};

export function normalizeStringList(values?: string[]): string[] | undefined {
    if (!values?.length) {
        return undefined;
    }

    const normalized = values.map((value) => value.trim()).filter(Boolean);
    return normalized.length ? normalized : undefined;
}

export function normalizeEditableSettings(settings: EditableScriptSettings): EditableScriptSettings {
    return {
        enabled: settings.enabled,
        matches: settings.matches.map((value) => value.trim()).filter(Boolean),
        excludeMatches: normalizeStringList(settings.excludeMatches),
        includeGlobs: normalizeStringList(settings.includeGlobs),
        excludeGlobs: normalizeStringList(settings.excludeGlobs),
        runAt: settings.runAt ?? 'document_idle',
        allFrames: settings.allFrames ?? false,
        matchOriginAsFallback: settings.matchOriginAsFallback ?? false,
        world: settings.world ?? 'ISOLATED',
        persistAcrossSessions: settings.persistAcrossSessions ?? true,
    };
}

export function mergeScriptSettings(defaults: EditableScriptSettings, override?: ScriptOverride): EditableScriptSettings {
    return normalizeEditableSettings({
        ...defaults,
        ...override,
        matches: override?.matches ?? defaults.matches,
        excludeMatches: override?.excludeMatches ?? defaults.excludeMatches,
        includeGlobs: override?.includeGlobs ?? defaults.includeGlobs,
        excludeGlobs: override?.excludeGlobs ?? defaults.excludeGlobs,
    });
}

export function resolveEffectiveApps(stored: StoredAppSettings = {}): EffectiveApp[] {
    return APP_REGISTRY.map((app) => {
        const appOverride = stored.apps?.[app.appId];
        const effectiveEnabled = appOverride?.enabled ?? app.enabled;
        const scripts: EffectiveAppScript[] = app.scripts.map((script) => ({
            ...script,
            appEnabled: effectiveEnabled,
            effective: mergeScriptSettings(script.defaults, appOverride?.scripts?.[script.id]),
        }));

        return {
            ...app,
            effectiveEnabled,
            scripts,
        } satisfies EffectiveApp;
    });
}

export function toRegisteredScript(script: EffectiveAppScript): chrome.scripting.RegisteredContentScript {
    return {
        id: script.registrationId,
        js: script.builtJs,
        matches: script.effective.matches,
        excludeMatches: script.effective.excludeMatches,
        runAt: script.effective.runAt,
        allFrames: script.effective.allFrames,
        matchOriginAsFallback: script.effective.matchOriginAsFallback,
        world: script.effective.world,
        persistAcrossSessions: script.effective.persistAcrossSessions,
        ...(script.effective.includeGlobs ? { includeGlobs: script.effective.includeGlobs } : {}),
        ...(script.effective.excludeGlobs ? { excludeGlobs: script.effective.excludeGlobs } : {}),
    } as chrome.scripting.RegisteredContentScript;
}

export function getDesiredRegisteredScripts(stored: StoredAppSettings = {}): chrome.scripting.RegisteredContentScript[] {
    return resolveEffectiveApps(stored)
        .flatMap((app) => app.scripts)
        .filter((script) => script.appEnabled && script.effective.enabled)
        .map(toRegisteredScript);
}

export async function loadStoredSettings(): Promise<StoredAppSettings> {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    return (result[STORAGE_KEY] as StoredAppSettings | undefined) ?? {};
}

export async function saveStoredSettings(settings: StoredAppSettings): Promise<void> {
    await chrome.storage.local.set({ [STORAGE_KEY]: settings });
}

function isEmptyObject(value: object | undefined): boolean {
    return !value || Object.keys(value).length === 0;
}

export function pruneAppSettings(settings: StoredAppSettings): StoredAppSettings {
    const apps = Object.fromEntries(
        Object.entries(settings.apps ?? {}).flatMap(([appId, appOverride]) => {
            const scripts = Object.fromEntries(
                Object.entries(appOverride.scripts ?? {}).flatMap(([scriptId, scriptOverride]) =>
                    isEmptyObject(scriptOverride) ? [] : [[scriptId, scriptOverride]],
                ),
            );

            const cleaned: AppOverride = {};
            if (typeof appOverride.enabled === 'boolean') {
                cleaned.enabled = appOverride.enabled;
            }
            if (Object.keys(scripts).length) {
                cleaned.scripts = scripts;
            }

            return isEmptyObject(cleaned) ? [] : [[appId, cleaned]];
        }),
    );

    return Object.keys(apps).length ? { apps } : {};
}

function stableValue(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(stableValue);
    }

    if (value && typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value as Record<string, unknown>)
                .filter(([, innerValue]) => innerValue !== undefined)
                .sort(([left], [right]) => left.localeCompare(right))
                .map(([key, innerValue]) => [key, stableValue(innerValue)]),
        );
    }

    return value;
}

export function registeredScriptEquals(
    left: chrome.scripting.RegisteredContentScript,
    right: chrome.scripting.RegisteredContentScript,
): boolean {
    return JSON.stringify(stableValue(left)) === JSON.stringify(stableValue(right));
}

export function allKnownRegistrationIds(): string[] {
    return APP_REGISTRY.flatMap((app) => app.scripts.map((script) => script.registrationId));
}

export function validateMatchPattern(pattern: string): string | null {
    const trimmed = pattern.trim();
    if (trimmed === '<all_urls>') {
        return null;
    }

    const matchPattern = /^(\*|http|https|file|ftp):\/\/(\*|(?:\*\.)?[^/*]+|)\/.*$/;
    if (!matchPattern.test(trimmed)) {
        return `Invalid match pattern: ${pattern}`;
    }

    return null;
}

export function validateEditableSettings(settings: EditableScriptSettings): string[] {
    const errors: string[] = [];
    const matches = normalizeStringList(settings.matches);

    if (!matches?.length) {
        errors.push('At least one match pattern is required.');
    } else {
        matches.forEach((pattern) => {
            const error = validateMatchPattern(pattern);
            if (error) {
                errors.push(error);
            }
        });
    }

    normalizeStringList(settings.excludeMatches)?.forEach((pattern) => {
        const error = validateMatchPattern(pattern);
        if (error) {
            errors.push(error);
        }
    });

    return errors;
}

export function toScriptOverride(script: AppScriptConfig, current: EditableScriptSettings): ScriptOverride {
    const normalizedCurrent = normalizeEditableSettings(current);
    const override = Object.fromEntries(
        ['enabled', ...EDITABLE_SCRIPT_FIELDS].flatMap((fieldName) => {
            const field = fieldName as keyof EditableScriptSettings;
            return JSON.stringify(script.defaults[field]) === JSON.stringify(normalizedCurrent[field])
                ? []
                : [[field, normalizedCurrent[field]]];
        }),
    );

    return override as ScriptOverride;
}
