const style = document.createElement('style');
style.textContent = `
    :root {
        color-scheme: light;
        font-family: "IBM Plex Sans", "Segoe UI", sans-serif;
        background: linear-gradient(180deg, #f2efe8 0%, #e5ddcf 100%);
        color: #1b1610;
    }

    body {
        margin: 0;
        min-width: 280px;
    }

    main {
        padding: 18px;
    }

    h1 {
        margin: 0 0 10px;
        font-size: 18px;
    }

    p {
        margin: 0 0 16px;
        line-height: 1.4;
        color: #4f4336;
    }

    button {
        width: 100%;
        border: 0;
        border-radius: 999px;
        padding: 11px 14px;
        background: #1f5c4a;
        color: #fffdf7;
        cursor: pointer;
        font: inherit;
    }
`;
document.head.append(style);

document.body.innerHTML = `
    <main>
        <h1>App Registry</h1>
        <p>Manage domain-specific content scripts and their registration settings.</p>
        <button id="open-options" type="button">Open Settings</button>
    </main>
`;

document.querySelector<HTMLButtonElement>('#open-options')?.addEventListener('click', async () => {
    await chrome.runtime.openOptionsPage();
    window.close();
});
