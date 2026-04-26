import { defineAppConfig } from '../../lib/app-types';

export default defineAppConfig({
    appId: 'com.sharepoint',
    name: 'SharePoint',
    description: 'Scripts for SharePoint properties.',
    enabled: true,
    hostPermissions: ['*://*.sharepoint.com/*'],
    scripts: [
        {
            id: 'main',
            js: ['content.ts'],
            defaults: {
                enabled: true,
                matches: ['*://*.sharepoint.com/*'],
                runAt: 'document_idle',
                allFrames: false,
                matchOriginAsFallback: false,
                world: 'ISOLATED',
                persistAcrossSessions: true,
            },
        },
    ],
});
