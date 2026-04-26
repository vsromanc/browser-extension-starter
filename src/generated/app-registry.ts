import type { AppRegistry } from '../lib/app-types';

export const APP_REGISTRY = [
    {
        "appId": "com.google",
        "name": "Google",
        "description": "Scripts for Google properties.",
        "enabled": true,
        "hostPermissions": [
            "*://*.google.com/*"
        ],
        "scripts": [
            {
                "id": "main",
                "js": [
                    "content.ts"
                ],
                "defaults": {
                    "enabled": true,
                    "matches": [
                        "*://*.google.com/*"
                    ],
                    "runAt": "document_idle",
                    "allFrames": false,
                    "matchOriginAsFallback": false,
                    "world": "ISOLATED",
                    "persistAcrossSessions": true
                },
                "registrationId": "app:com.google:main",
                "builtJs": [
                    "apps/com.google/content.js"
                ]
            }
        ]
    },
    {
        "appId": "com.sharepoint",
        "name": "SharePoint",
        "description": "Scripts for SharePoint properties.",
        "enabled": true,
        "hostPermissions": [
            "*://*.sharepoint.com/*"
        ],
        "scripts": [
            {
                "id": "main",
                "js": [
                    "content.ts"
                ],
                "defaults": {
                    "enabled": true,
                    "matches": [
                        "*://*.sharepoint.com/*"
                    ],
                    "runAt": "document_idle",
                    "allFrames": false,
                    "matchOriginAsFallback": false,
                    "world": "ISOLATED",
                    "persistAcrossSessions": true
                },
                "registrationId": "app:com.sharepoint:main",
                "builtJs": [
                    "apps/com.sharepoint/content.js"
                ]
            }
        ]
    }
] satisfies AppRegistry;
