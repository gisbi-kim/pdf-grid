'use strict';

window.PDFGridDocumentActions = (() => {
  const printResolution = 200 / 72;

  async function renderPages(pdf, pages, canvas, urls, signal) {
    const sizes = new Map();
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      signal.throwIfAborted();
      const { width, height } = page.getViewport({ scale: 1 });
      const scale = Math.min(printResolution, Math.sqrt(12000000 / (width * height)), 8192 / Math.max(width, height));
      const viewport = page.getViewport({ scale });
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      const render = page.render({ canvasContext: canvas.getContext('2d'), viewport, intent: 'print' });
      const cancel = () => render.cancel();
      signal.addEventListener('abort', cancel, { once: true });
      try {
        await render.promise;
      } finally {
        signal.removeEventListener('abort', cancel);
        page.cleanup();
      }
      signal.throwIfAborted();

      const blob = await new Promise((resolve, reject) => canvas.toBlob(result => {
        if (result) resolve(result);
        else reject(new Error(`${number}쪽 이미지를 만들지 못했습니다.`));
      }));
      signal.throwIfAborted();

      const size = `${width}pt ${height}pt`;
      if (!sizes.has(size)) sizes.set(size, `pdfGridPage${sizes.size}`);
      const sheet = document.createElement('div');
      sheet.style.page = sizes.get(size);
      // Leave room for Chromium to round fractional paper dimensions to device pixels.
      sheet.style.height = `${Math.max(height - 1, height / 2)}pt`;
      const image = document.createElement('img');
      image.alt = '';
      const loaded = new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error(`${number}쪽 인쇄 이미지를 불러오지 못했습니다.`));
      });
      sheet.append(image);
      pages.append(sheet);
      const url = URL.createObjectURL(blob);
      urls.push(url);
      image.src = url;
      await loaded;
      signal.throwIfAborted();
    }
    return Array.from(sizes, ([size, name]) => `@page ${name} { size: ${size}; }`).join('\n');
  }

  async function showPrintDialog() {
    if (window.pdfGridDesktop?.print) return window.pdfGridDesktop.print();

    // Some browsers return as soon as the print preview opens.
    let didStart = false;
    const started = () => { didStart = true; };
    let finished;
    const done = new Promise(resolve => { finished = resolve; });
    addEventListener('beforeprint', started, { once: true });
    addEventListener('afterprint', finished, { once: true });
    let timer;
    try {
      window.print();
      timer = setTimeout(() => { if (!didStart) finished(false); }, 3000);
      if (await done === false) throw new Error('인쇄 대화상자를 열지 못했습니다.');
    } finally {
      clearTimeout(timer);
      removeEventListener('beforeprint', started);
      removeEventListener('afterprint', finished);
    }
  }

  async function printDocument(source, job) {
    const { signal } = job.controller;
    const pages = document.createElement('div');
    pages.id = 'pdfGridPrintPages';
    pages.setAttribute('aria-hidden', 'true');
    pages.style.display = 'none';
    const style = document.createElement('style');
    style.media = 'print';
    const canvas = document.createElement('canvas');
    const urls = [];
    const title = document.title;
    let abort;
    const aborted = new Promise((_, reject) => { abort = () => reject(signal.reason); });
    signal.addEventListener('abort', abort, { once: true });
    document.body.append(pages);
    try {
      const pageRules = await Promise.race([renderPages(source.pdf, pages, canvas, urls, signal), aborted]);
      signal.throwIfAborted();
      canvas.width = canvas.height = 0;
      job.showing = true;
      style.textContent = `
        @page { margin: 0; }
        ${pageRules}
        html, body {
          width: auto !important;
          height: auto !important;
          min-height: 0 !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow: visible !important;
          background: white !important;
          color-scheme: light;
        }
        body > :not(#pdfGridPrintPages) { display: none !important; }
        #pdfGridPrintPages { display: block !important; }
        #pdfGridPrintPages > div { break-inside: avoid; break-after: page; }
        #pdfGridPrintPages > div:last-child { break-after: auto; }
        #pdfGridPrintPages img { display: block; width: 100%; height: 100%; object-fit: contain; }
      `;
      document.title = source.name.replace(/\.pdf$/i, '');
      document.head.append(style);
      await showPrintDialog();
    } finally {
      signal.removeEventListener('abort', abort);
      document.title = title;
      pages.remove();
      style.remove();
      for (const url of urls) URL.revokeObjectURL(url);
      canvas.width = canvas.height = 0;
    }
  }

  function install({ printButton, fullscreenButton, getDocument, notify, enabled = () => true }) {
    const desktop = window.pdfGridDesktop;
    const nativeFullscreen = desktop?.fullscreen;
    const windowsDesktop = desktop?.platform === 'win32';
    const printShortcut = desktop?.platform === 'darwin' ? '⌘+P' : 'Ctrl/⌘+P';
    printButton.title = windowsDesktop ? '현재 PDF 인쇄' : `현재 PDF 인쇄 (${printShortcut})`;
    let job, nativeActive = false, changingFullscreen = !!nativeFullscreen;
    const isFullscreen = () => nativeFullscreen ? nativeActive : !!document.fullscreenElement;
    const syncFullscreen = () => {
      const active = isFullscreen();
      fullscreenButton.textContent = active ? '전체 화면 종료' : '전체 화면';
      fullscreenButton.title = active ? '전체 화면 종료 (F11, Esc)' : '전체 화면 (F11)';
      fullscreenButton.setAttribute('aria-pressed', String(active));
    };
    fullscreenButton.disabled = !nativeFullscreen && !document.fullscreenEnabled;
    document.addEventListener('fullscreenchange', syncFullscreen);
    syncFullscreen();
    if (nativeFullscreen) {
      desktop.onFullscreenChanged?.(active => { nativeActive = active; syncFullscreen(); });
      // The host can still be fullscreen after the web view reloads.
      nativeFullscreen(null).then(active => { nativeActive = active; }).catch(error => {
        notify(error.message);
      }).finally(() => {
        changingFullscreen = false;
        syncFullscreen();
      });
    }

    async function toggleFullscreen() {
      if (changingFullscreen || fullscreenButton.disabled) return;
      changingFullscreen = true;
      try {
        if (nativeFullscreen) nativeActive = await nativeFullscreen(!nativeActive);
        else if (isFullscreen()) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch (error) {
        notify(error.message || '전체 화면을 전환하지 못했습니다.');
      } finally {
        changingFullscreen = false;
        syncFullscreen();
      }
    }

    function syncPrint() {
      printButton.disabled = !!job || !getDocument();
      printButton.textContent = job && !job.showing ? '인쇄 준비 중…' : '인쇄';
      printButton.setAttribute('aria-busy', String(!!job));
    }

    async function print() {
      if (job) return;
      const source = getDocument();
      if (!source) { notify('인쇄할 PDF를 먼저 열어 주세요.'); return; }
      const controller = new AbortController();
      job = { owner: source.owner, controller, showing: false };
      syncPrint();
      try {
        await printDocument(source, job);
      } catch (error) {
        if (!controller.signal.aborted) notify(`PDF를 인쇄하지 못했습니다. ${error.message}`);
      } finally {
        job = null;
        syncPrint();
      }
    }

    fullscreenButton.onclick = () => void toggleFullscreen();
    printButton.onclick = () => void print();
    syncPrint();
    return {
      syncPrint,
      cancelPrint(owner) {
        if (job && job.owner === owner && !job.showing) job.controller.abort();
      },
      bind(target) {
        target.addEventListener('keydown', event => {
          if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) return;
          const modified = event.ctrlKey || event.metaKey;
          // WebView2 reserves Ctrl+P for printing the underlying browser page.
          const printKey = !windowsDesktop && modified && (event.code === 'KeyP' || event.key.toLowerCase() === 'p') && enabled();
          const fullscreenKey = !modified &&
            (event.key === 'F11' && enabled() || event.key === 'Escape' && isFullscreen());
          if (!printKey && (!fullscreenKey || fullscreenButton.disabled)) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          if (!event.repeat) void (printKey ? print() : toggleFullscreen());
        }, true);
      },
    };
  }

  return { install };
})();
