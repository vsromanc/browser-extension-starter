import { defineAppConfig } from '../../lib/app-types';

export default defineAppConfig({
    appId: 'com.google',
    name: 'Google',
    description: 'Scripts for Google properties.',
    enabled: true,
    hostPermissions: ['*://*.google.com/*'],
    scripts: [
        {
            id: 'main',
            js: ['content.ts'],
            defaults: {
                enabled: true,
                matches: ['*://*.google.com/*'],
                runAt: 'document_idle',
                allFrames: false,
                matchOriginAsFallback: false,
                world: 'ISOLATED',
                persistAcrossSessions: true,
            },
        },
    ],
});
