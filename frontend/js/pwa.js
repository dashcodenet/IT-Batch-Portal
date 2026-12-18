// تسجيل Service Worker وميزة تثبيت التطبيق (PWA Install Prompt)
let deferredPwaPrompt = null;

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then(registration => {
                registration.update();
            })
            .catch(error => {
                console.log('SW registration failed: ', error);
            });
    });

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
    });
}

function bindPwaInstallButton() {
    const btn = document.getElementById('pwa-install-btn');
    if (!btn) return;
    if (deferredPwaPrompt) {
        btn.classList.add('visible');
    }
    if (!btn.dataset.bound) {
        btn.dataset.bound = '1';
        btn.addEventListener('click', async () => {
            if (!deferredPwaPrompt) return;
            deferredPwaPrompt.prompt();
            try {
                const choice = await deferredPwaPrompt.userChoice;
                if (choice && choice.outcome === 'accepted') {
                    btn.classList.remove('visible');
                }
            } catch {}
            deferredPwaPrompt = null;
        });
    }
}

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPwaPrompt = e;
    bindPwaInstallButton();
});

window.addEventListener('appinstalled', () => {
    deferredPwaPrompt = null;
    const btn = document.getElementById('pwa-install-btn');
    if (btn) btn.classList.remove('visible');
});

document.addEventListener('layoutReady', bindPwaInstallButton);
document.addEventListener('DOMContentLoaded', bindPwaInstallButton);
