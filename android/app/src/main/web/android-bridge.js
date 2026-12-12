(() => {
  'use strict';
  const host = window.PDFGridAndroid;
  if (!host || window.top !== window) return;
  let saving = false, fullscreen = false;
  async function transfer(blob, name, kind) {
    if (saving) throw new Error('다른 파일을 처리하고 있습니다.');
    saving = true;
    let started = false;
    try {
      started = host.begin(name, kind, blob.size);
      if (!started) throw new Error('파일을 저장할 수 없습니다.');
      for (let i = 0; i < blob.size; i += 192 * 1024) {
        const bytes = new Uint8Array(await blob.slice(i, i + 192 * 1024).arrayBuffer());
        let binary = '';
        for (let j = 0; j < bytes.length; j += 8192) binary += String.fromCharCode(...bytes.subarray(j, j + 8192));
        if (!host.append(btoa(binary))) throw new Error('파일 쓰기 실패');
      }
      if (!host.finish()) throw new Error('파일 저장 실패');
      started = false;
    } finally {
      if (started) host.abort();
      saving = false;
    }
  }
  const notify = e => host.notify(String(e?.message || e));
  const handle = a => {
    if (!a?.download || !a.href.startsWith('blob:')) return false;
    // Capture the Blob before the shared application revokes its temporary URL.
    fetch(a.href).then(r => r.blob()).then(b => transfer(b, a.download, 'save')).catch(notify);
    return true;
  };
  const original = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!handle(this)) return original.call(this);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[download]');
    if (handle(a)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  document.addEventListener('click', e => {
    if (e.target.closest?.('#toggleFullscreen')) {
      e.preventDefault(); e.stopImmediatePropagation();
      fullscreen = !fullscreen;
      host.fullscreen(fullscreen);
      window.androidFullscreenChanged(fullscreen);
    } else if (e.target.closest?.('#printPDF')) {
      e.preventDefault(); e.stopImmediatePropagation();
      const active = document.querySelector('.pdfTabPanel[aria-hidden="false"] iframe');
      // Resolve the active document by the selected tab, even in split view.
      const selected = document.querySelector('#pdfTabList [aria-selected="true"]');
      const panel = selected?.getAttribute('aria-controls');
      const frame = (panel && document.getElementById(panel)?.querySelector('iframe')) || active;
      const source = frame?.contentWindow?.gridPrintDocument?.();
      if (!source) { host.notify('먼저 PDF를 열어 주세요.'); return; }
      source.pdf.getData().then(bytes => transfer(new Blob([bytes], {type:'application/pdf'}), source.name, 'print')).catch(notify);
    }
  }, true);
  window.androidFullscreenChanged = value => {
    fullscreen = value;
    const button = document.getElementById('toggleFullscreen');
    if (button) { button.disabled = false; button.textContent = value ? '전체 화면 종료' : '전체 화면'; button.setAttribute('aria-pressed', String(value)); }
  };
  window.androidOpenPDF = async (url, name) => {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('PDF 읽기 실패');
      await window.openPdfTabs([new File([await response.blob()], name, {type:'application/pdf'})]);
    } catch (e) { notify(e); }
    finally { host.releaseIncoming(url); }
  };
  window.androidFullscreenChanged(false);
  document.getElementById('desktopDownload')?.remove();
  host.ready();
})();
