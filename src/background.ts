import {
    SCRIPT_ID_PREFIX,
    allKnownRegistrationIds,
    getDesiredRegisteredScripts,
    loadStoredSettings,
    registeredScriptEquals,
} from './lib/app-settings';

async function reconcileRegisteredScripts() {
    const stored = await loadStoredSettings();
    const desiredScripts = getDesiredRegisteredScripts(stored);
    const desiredById = new Map(desiredScripts.map((script) => [script.id, script]));
    const currentScripts = await chrome.scripting.getRegisteredContentScripts();
    const currentById = new Map(currentScripts.map((script) => [script.id, script]));
    const knownIds = new Set(allKnownRegistrationIds());

    const scriptsToRemove = currentScripts
        .filter((script) => script.id.startsWith(SCRIPT_ID_PREFIX))
        .filter((script) => !desiredById.has(script.id) || knownIds.has(script.id))
        .filter((script) => {
            const desired = desiredById.get(script.id);
            return !desired || !registeredScriptEquals(script, desired);
        })
        .map((script) => script.id);

    if (scriptsToRemove.length) {
        await chrome.scripting.unregisterContentScripts({ ids: scriptsToRemove });
    }

    const scriptsToRegister = desiredScripts.filter((script) => {
        const current = currentById.get(script.id);
        return !current || !registeredScriptEquals(current, script);
    });

    if (scriptsToRegister.length) {
        await chrome.scripting.registerContentScripts(scriptsToRegister);
    }
}

let reconciliationQueue = Promise.resolve();

async function reconcileWithLogging(reason: string) {
    reconciliationQueue = reconciliationQueue
        .catch(() => undefined)
        .then(async () => {
            try {
                await reconcileRegisteredScripts();
                console.log(`[background] content scripts reconciled (${reason})`);
            } catch (error) {
                console.error(`[background] failed to reconcile content scripts (${reason})`, error);
            }
        });

    await reconciliationQueue;
}

chrome.runtime.onInstalled.addListener(() => {
    void reconcileWithLogging('installed');
});

chrome.runtime.onStartup.addListener(() => {
    void reconcileWithLogging('startup');
});

chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local' || !changes.appSettings) {
        return;
    }

    void reconcileWithLogging('settings-updated');
});

void reconcileWithLogging('service-worker-load');
