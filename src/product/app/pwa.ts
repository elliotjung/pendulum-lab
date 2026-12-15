/// <reference types="vite/client" />

interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

const messages = {
  ko: {
    install: '앱 설치',
    update: '새 버전이 준비되었습니다. 작업을 저장한 뒤 Pendulum Lab 탭을 모두 닫고 다시 여세요.'
  },
  en: {
    install: 'Install app',
    update: 'An update is ready. Save your work, close all Pendulum Lab tabs, and reopen the app.'
  }
};

/** Install the built worker without replacing a document that may still have live work. */
export async function registerProductWorker(window: Window): Promise<void> {
  if (!import.meta.env.PROD || window.location.protocol === 'file:' || !window.isSecureContext) return;
  const workers = window.navigator.serviceWorker;
  if (!workers) return;

  const document = window.document;
  const manifest = document.querySelector<HTMLLinkElement>('#pwaManifest');
  const footer = document.querySelector('.product-footer');
  const install = document.createElement('button');
  install.type = 'button';
  install.className = 'product-action product-action-secondary';
  install.setAttribute('data-product-locale-skip', '');
  const update = document.createElement('p');
  update.setAttribute('role', 'status');
  update.setAttribute('data-product-locale-skip', '');

  function updateLocale() {
    const locale = document.documentElement.lang === 'en' ? 'en' : 'ko';
    const href = locale === 'ko' ? './manifest.ko.webmanifest' : './manifest.webmanifest';
    if (manifest && manifest.getAttribute('href') !== href) manifest.setAttribute('href', href);
    install.textContent = messages[locale].install;
    update.textContent = messages[locale].update;
  }
  updateLocale();
  window.addEventListener('pendulum-product:locale-changed', updateLocale);

  let prompt: InstallPromptEvent | undefined;
  window.addEventListener('beforeinstallprompt', (event) => {
    if (!footer) return;
    event.preventDefault();
    prompt = event as InstallPromptEvent;
    footer.append(install);
  });
  install.addEventListener('click', () => {
    if (!prompt) return;
    const pending = prompt;
    prompt = undefined;
    install.remove();
    void pending.prompt().catch(() => undefined);
  });
  window.addEventListener('appinstalled', () => {
    prompt = undefined;
    install.remove();
  });

  const scope = new URL('./', window.location.href);
  try {
    const registration = await workers.register(new URL('sw.js', scope), { scope: scope.pathname });
    const showWaitingUpdate = () => {
      if (registration.waiting && workers.controller) {
        if (!update.isConnected) footer?.append(update);
      } else {
        update.remove();
      }
    };
    const observeInstall = () => {
      registration.installing?.addEventListener('statechange', showWaitingUpdate);
    };
    registration.addEventListener('updatefound', observeInstall);
    workers.addEventListener('controllerchange', showWaitingUpdate);
    observeInstall();
    showWaitingUpdate();
  } catch (error) {
    console.warn('Pendulum Lab service worker registration failed.', error);
  }
}
