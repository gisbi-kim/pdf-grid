'use strict';

window.PDFGridDocumentActions = (() => {
  const defaultPrintDpi = 200;
  const quickPrintDpi = 120;
  const printSettingsThreshold = 100;

  async function choosePrintSettings(count, openOriginal, signal) {
    const dialog = document.createElement('dialog');
    dialog.id = 'pdfGridPrintSettings';
    dialog.setAttribute('aria-labelledby', 'pdfGridPrintHeading');
    dialog.innerHTML = `
      <style>
        #pdfGridPrintSettings { box-sizing: border-box; width: min(440px, calc(100vw - 32px)); border: 1px solid #607647; border-radius: 14px; background: #20252b; color: #e5e9ed; padding: 24px; font: 14px/1.6 sans-serif; }
        #pdfGridPrintSettings::backdrop { background: #0007; }
        #pdfGridPrintSettings h2 { font-size: 18px; margin: 0 0 12px; }
        #pdfGridPrintSettings label { display: grid; gap: 4px; margin: 0 0 12px; }
        #pdfGridPrintSettings input, #pdfGridPrintSettings select, #pdfGridPrintSettings button { font: inherit; color: inherit; background: #303740; border: 1px solid #607647; border-radius: 7px; padding: 7px 10px; }
        #pdfGridPrintSettings p { margin: 0 0 12px; }
        #pdfGridPrintSettings p[role="alert"] { color: #ffb3a3; }
        #pdfGridPrintSettings footer { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
        #pdfGridPrintSettings button[type="submit"] { background: #c7f481; color: #172516; }
      </style>
      <h2 id="pdfGridPrintHeading">인쇄 설정 · ${count}쪽</h2>
      <form>
        <label>원본 PDF 쪽 번호
          <input name="range" type="text" placeholder="전체 · 예: 1-5, 8" autofocus aria-describedby="pdfGridPrintHelp">
        </label>
        <p id="pdfGridPrintHelp">범위를 입력하면 해당 쪽만 준비하며 미리보기의 쪽 번호는 1부터 시작합니다.</p>
        <label>해상도
          <select name="dpi">
            <option value="${defaultPrintDpi}">표준 (${defaultPrintDpi} DPI)</option>
            <option value="${quickPrintDpi}">빠른 인쇄 (${quickPrintDpi} DPI)</option>
          </select>
        </label>
        <p role="alert" hidden></p>
        <footer>
          <button type="button" data-open-original hidden>Edge에서 원본 열기</button>
          <button type="button" data-cancel>취소</button>
          <button type="submit">미리보기</button>
        </footer>
      </form>`;
    const form = dialog.querySelector('form');
    const range = form.elements.namedItem('range');
    const errorMessage = dialog.querySelector('[role="alert"]');
    let settings;
    form.addEventListener('submit', event => {
      event.preventDefault();
      try {
        const indexes = range.value.trim() ? window.PDFGridTools.parsePages(range.value, count) : null;
        settings = { indexes, dpi: Number(form.elements.namedItem('dpi').value) };
        dialog.close();
      } catch (error) {
        errorMessage.textContent = error.message;
        errorMessage.hidden = false;
        range.focus();
      }
    });
    dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
    if (openOriginal) {
      const openButton = dialog.querySelector('[data-open-original]');
      openButton.hidden = false;
      openButton.onclick = async () => {
        openButton.disabled = true;
        try {
          await openOriginal();
          dialog.close();
        } catch (error) {
          errorMessage.textContent = error.message;
          errorMessage.hidden = false;
          openButton.disabled = false;
        }
      };
    }
    const close = () => dialog.close();
    signal.addEventListener('abort', close, { once: true });
    document.body.append(dialog);
    try {
      signal.throwIfAborted();
      const closed = new Promise(resolve => dialog.addEventListener('close', resolve, { once: true }));
      dialog.showModal();
      await closed;
      return settings;
    } finally {
      signal.removeEventListener('abort', close);
      dialog.remove();
    }
  }

  async function renderPages(pdf, pages, canvas, { indexes, dpi }, signal) {
    const sizes = new Map();
    const imageLoads = [];
    const pageCount = indexes?.length ?? pdf.numPages;
    for (let index = 0; index < pageCount; index++) {
      const number = (indexes?.[index] ?? index) + 1;
      const page = await pdf.getPage(number);
      signal.throwIfAborted();
      const { width, height } = page.getViewport({ scale: 1 });
      const scale = Math.min(dpi / 72, Math.sqrt(12000000 / (width * height)), 8192 / Math.max(width, height));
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

      const data = canvas.toDataURL();
      if (data === 'data:,') throw new Error(`${number}쪽 이미지를 만들지 못했습니다.`);

      const size = `${width}pt ${height}pt`;
      if (!sizes.has(size)) sizes.set(size, `pdfGridPage${sizes.size}`);
      const sheet = document.createElement('div');
      sheet.style.page = sizes.get(size);
      // Leave room for Chromium to round fractional paper dimensions to device pixels.
      sheet.style.height = `${Math.max(height - 1, height / 2)}pt`;
      const image = document.createElement('img');
      image.alt = '';
      imageLoads.push(new Promise(resolve => {
        image.onload = () => resolve(null);
        image.onerror = () => resolve(number);
      }));
      sheet.append(image);
      pages.append(sheet);
      image.src = data;
    }
    const failedPage = (await Promise.all(imageLoads)).find(Number.isInteger);
    if (failedPage) throw new Error(`${failedPage}쪽 인쇄 이미지를 불러오지 못했습니다.`);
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

  async function printDocument(source, job, settings) {
    const { signal } = job.controller;
    const pages = document.createElement('div');
    pages.id = 'pdfGridPrintPages';
    pages.setAttribute('aria-hidden', 'true');
    pages.style.display = 'none';
    const style = document.createElement('style');
    style.media = 'print';
    // PDF.js registers embedded fonts in the viewer document's FontFaceSet.
    const canvas = source.ownerDocument.createElement('canvas');
    const title = document.title;
    let abort;
    const aborted = new Promise((_, reject) => { abort = () => reject(signal.reason); });
    signal.addEventListener('abort', abort, { once: true });
    document.body.append(pages);
    try {
      const pageRules = await Promise.race([renderPages(source.pdf, pages, canvas, settings, signal), aborted]);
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
      printButton.textContent = job && !job.choosing && !job.showing ? '인쇄 준비 중…' : '인쇄';
      printButton.setAttribute('aria-busy', String(!!job));
    }

    async function print() {
      if (job) return;
      const source = getDocument();
      if (!source) { notify('인쇄할 PDF를 먼저 열어 주세요.'); return; }
      const controller = new AbortController();
      const choosing = source.pdf.numPages >= printSettingsThreshold;
      job = { owner: source.owner, controller, choosing, showing: false };
      syncPrint();
      try {
        const settings = choosing
          ? await choosePrintSettings(source.pdf.numPages, source.openOriginal, controller.signal)
          : { indexes: null, dpi: defaultPrintDpi };
        if (!settings || controller.signal.aborted) return;
        job.choosing = false;
        syncPrint();
        await printDocument(source, job, settings);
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
          if (job?.choosing || event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) return;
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
