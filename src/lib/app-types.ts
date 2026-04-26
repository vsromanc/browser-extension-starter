export const EDITABLE_SCRIPT_FIELDS = [
    'matches',
    'excludeMatches',
    'includeGlobs',
    'excludeGlobs',
    'runAt',
    'allFrames',
    'matchOriginAsFallback',
    'world',
    'persistAcrossSessions',
] as const;

export type EditableScriptField = (typeof EDITABLE_SCRIPT_FIELDS)[number];

export type EditableScriptSettings = {
    enabled: boolean;
    matches: string[];
    excludeMatches?: string[];
    includeGlobs?: string[];
    excludeGlobs?: string[];
    runAt?: chrome.extensionTypes.RunAt;
    allFrames?: boolean;
    matchOriginAsFallback?: boolean;
    world?: chrome.scripting.RegisteredContentScript['world'];
    persistAcrossSessions?: boolean;
};

export type AppScriptConfig = {
    id: string;
    registrationId: string;
    js: string[];
    builtJs: string[];
    defaults: EditableScriptSettings;
};

export type AppConfig = {
    appId: string;
    name: string;
    description?: string;
    enabled?: boolean;
    hostPermissions: string[];
    scripts: Array<{
        id: string;
        js: string[];
        defaults: EditableScriptSettings;
    }>;
};

export type AppRegistryEntry = {
    appId: string;
    name: string;
    description: string;
    enabled: boolean;
    hostPermissions: string[];
    scripts: AppScriptConfig[];
};

export type AppRegistry = AppRegistryEntry[];

export type ScriptOverride = Partial<EditableScriptSettings>;

export type AppOverride = {
    enabled?: boolean;
    scripts?: Record<string, ScriptOverride>;
};

export type StoredAppSettings = {
    apps?: Record<string, AppOverride>;
};

export function defineAppConfig(config: AppConfig): AppConfig {
    return config;
}
