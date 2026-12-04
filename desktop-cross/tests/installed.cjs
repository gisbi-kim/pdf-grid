'use strict';

const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { mkdtemp, realpath, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');
const { _electron } = require('playwright-core');
const pdfLib = require('../../dev/vendor/pdf-lib.min.js');
const fixture = require('../../desktop-webview2/tests/pdf-fixtures.js');

const run = promisify(execFile);

async function main() {
  const directory = await mkdtemp(path.join(tmpdir(), 'pdf-grid-smoke-'));
  const args = [`--user-data-dir=${path.join(directory, 'profile')}`];
  const executablePath = process.env.PDF_GRID_EXECUTABLE;
  if (!executablePath) args.unshift(path.resolve(__dirname, '..'));

  const paperA = path.join(directory, 'Paper A.pdf');
  const paperB = path.join(directory, '논문 B.pdf');
  const freshPaper = path.join(directory, 'New PDF.pdf');
  await writeFile(paperA, await fixture(pdfLib, 20));
  await writeFile(paperB, await fixture(pdfLib, 17));
  await writeFile(freshPaper, await fixture(pdfLib, 19));
  const mac = process.platform === 'darwin';
  const modifier = mac ? 'Meta' : 'Control';
  let application;
  let page;

  async function launch(files = []) {
    application = await _electron.launch({ executablePath, args: [...args, ...files], chromiumSandbox: true });
    page = await application.firstWindow();
    await page.evaluate(async () => window.PDFGridSession?.ready);
    page.setDefaultTimeout(15000);
  }

  const tab = name => page.getByRole('tab', { name, exact: true });
  async function stage(name) {
    let panel;
    try {
      panel = await tab(name).getAttribute('aria-controls');
    } catch (error) {
      console.error('Open PDF tabs:', await page.getByRole('tab').allTextContents());
      throw error;
    }
    const locator = page.frameLocator('#' + panel + ' iframe').locator('#stage.ready');
    await locator.waitFor();
    return locator;
  }

  try {
    await launch([paperA]);
    await stage('Paper A.pdf');
    assert.equal(await page.evaluate(() => typeof require), 'undefined');
    assert.equal(await page.evaluate(async () => {
      try {
        await pdfGridDesktop.openExternal('file:///etc/passwd');
        return false;
      } catch {
        return true;
      }
    }), true);

    if (mac && executablePath) {
      await run('open', ['-a', path.resolve(executablePath, '../../..'), paperB]);
    } else if (executablePath) {
      await run(executablePath, [...args, paperB], { timeout: 10000 });
    } else {
      // The unpackaged Windows developer run uses the same second-instance route.
      await run(require('electron'), [...args, paperB], { timeout: 10000 });
    }
    const right = await stage('논문 B.pdf');
    assert.equal(await page.getByRole('tab').count(), 2);
    const rightPanel = await tab('논문 B.pdf').getAttribute('aria-controls');
    await page.frameLocator('#' + rightPanel + ' iframe').locator('#searchInput').focus();
    await page.keyboard.press('Control+Tab');
    await page.getByRole('tab', { name: 'Paper A.pdf', exact: true, selected: true }).waitFor();
    await page.keyboard.press('Control+Shift+Tab');
    await page.getByRole('tab', { name: '논문 B.pdf', exact: true, selected: true }).waitFor();
    console.log('Ctrl+Tab and Ctrl+Shift+Tab switched PDF tabs from the search field and tab bar.');
    await page.locator('#toggleFullscreen').click();
    await page.locator('#toggleFullscreen[aria-pressed="true"]').waitFor();
    await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    await page.locator('#toggleFullscreen[aria-pressed="false"]').waitFor();

    // Exercise the native print IPC and inspect the sheets without prompting the CI runner.
    await application.evaluate(({ BrowserWindow }) => {
      const contents = BrowserWindow.getAllWindows()[0].webContents;
      const originalPrint = contents.print;
      contents.print = (_settings, done) => {
        contents.print = originalPrint;
        contents.printToPDF({ preferCSSPageSize: true }).then(pdf => {
          globalThis.pdfGridPrinted = pdf.toString('base64');
          done(true);
        }, error => done(false, error.message));
      };
    });
    await page.locator('#printPDF').click();
    await page.locator('#printPDF:enabled').waitFor({ timeout: 45000 });
    const printed = await application.evaluate(() => globalThis.pdfGridPrinted);
    assert.ok(printed, 'Native print did not prepare a PDF');
    const printedPages = (await pdfLib.PDFDocument.load(Buffer.from(printed, 'base64'))).getPages();
    assert.equal(printedPages.length, 17);
    assert.ok(printedPages[0].getWidth() < printedPages[0].getHeight());
    assert.ok(printedPages[3].getWidth() > printedPages[3].getHeight());
    console.log('Fullscreen toggled and printing kept all pages and page rotation.');
    await tab('논문 B.pdf').click({ button: 'right' });
    await page.getByRole('menuitem', { name: '절대경로 복사' }).click();
    const copied = await application.evaluate(({ clipboard }) => clipboard.readText());
    assert.equal((await realpath(copied)).normalize('NFC'), (await realpath(paperB)).normalize('NFC'));
    console.log('Opened PDFs through startup and existing instance; native path clipboard passed.');

    await right.focus();
    await page.keyboard.press(modifier + '+w');
    await tab('논문 B.pdf').waitFor({ state: 'detached' });
    await page.keyboard.press(modifier + '+Shift+t');
    const reopened = await stage('논문 B.pdf');
    // The document can paint before its reopened workspace record is saved.
    await page.locator('#reopenPDFTab:not([aria-busy])').waitFor();
    await writeFile(paperB, await fixture(pdfLib, 23));
    await reopened.focus();
    await page.keyboard.press(modifier + '+r');
    await page.waitForFunction(() =>
      [...document.querySelectorAll('iframe')].some(frame => frame.contentDocument.querySelector('#page')?.max === '23'));
    await page.locator('#toggleSplitView').click();
    await page.locator('.splitLeft iframe').waitFor();
    await page.locator('.splitRight iframe').waitFor();
    await application.close();

    await launch();
    await stage('Paper A.pdf');
    await stage('논문 B.pdf');
    assert.equal(await page.locator('.pdfTabPanel[aria-hidden="false"]').count(), 2);
    console.log('Closed-tab restore, disk reload, and split workspace restart passed.');
    await application.close();

    await launch([freshPaper]);
    await stage('New PDF.pdf');
    assert.equal(await tab('New PDF.pdf').getAttribute('aria-selected'), 'true');
    assert.deepEqual(await page.getByRole('tab').allTextContents(), ['Paper A.pdf', '논문 B.pdf', 'New PDF.pdf']);
    assert.equal(await page.locator('.pdfTabPanel iframe').count(), 1);
    await page.getByRole('button', { name: '논문 B.pdf 닫기', exact: true }).click();
    assert.equal(await page.locator('.pdfTabPanel iframe').count(), 1);
    await page.keyboard.press(modifier + '+Shift+t');
    await stage('논문 B.pdf');
    await page.locator('#reopenPDFTab:not([aria-busy])').waitFor();
    assert.equal(await page.locator('.pdfTabPanel iframe').count(), 2);

    // Pause a restored document after its viewer mounts to exercise Ctrl/Cmd+W
    // while the loader still has a result in flight.
    await page.evaluate(() => {
      const saved = pdfTabs.find(tab => tab.name === 'Paper A.pdf');
      const mount = saved.mount;
      saved.mount = async () => {
        await mount();
        saved.frame.contentWindow.openFile = () => new Promise(resolve => {
          window.finishDelayedPDF = () => resolve(true);
        });
      };
    });
    await tab('Paper A.pdf').click();
    await page.waitForFunction(() => typeof window.finishDelayedPDF === 'function');
    await page.keyboard.press(modifier + '+w');
    await tab('Paper A.pdf').waitFor({ state: 'detached' });
    assert.equal(await page.locator('.pdfTabPanel iframe').count(), 2);
    await page.evaluate(() => window.finishDelayedPDF());
    await page.keyboard.press(modifier + '+Shift+t');
    await stage('Paper A.pdf');
    await page.locator('#reopenPDFTab:not([aria-busy])').waitFor();
    assert.equal(await page.locator('.pdfTabPanel iframe').count(), 3);
    assert.equal(await tab('Paper A.pdf').count(), 1);
    console.log('Cold-start priority, immediate close during restore, and reopening passed.');

    await tab('Paper A.pdf').click();
    const single = page.locator('.pdfTabPanel[aria-hidden="false"]');
    const left = page.locator('.splitLeft');
    const rightPane = page.locator('.splitRight');
    const heading = pane => pane.locator('.pdfPaneHeading').innerText();
    async function dragTab(name, pane, { side, cancel = false } = {}) {
      const source = await tab(name).boundingBox();
      const target = await pane.locator('iframe').boundingBox();
      const fraction = side === 'left' ? 0.25 : side === 'right' ? 0.75 : 0.5;
      await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
      await page.mouse.down();
      await page.mouse.move(target.x + target.width * fraction, target.y + target.height / 2, { steps: 8 });
      if (side) await page.locator(`#pdfTabPanels[data-tab-drop-side="${side}"]`).waitFor();
      else await pane.and(page.locator('.tabDropTarget')).waitFor();
      if (cancel) await page.keyboard.press('Escape');
      await page.mouse.up();
      assert.equal(await page.locator('.tabDropTarget, .tabDragActive, .tabDragSource, [data-tab-drop-side]').count(), 0);
    }

    await dragTab('논문 B.pdf', single, { side:'left', cancel:true });
    assert.equal(await page.locator('.splitView').count(), 0);
    assert.equal(await tab('Paper A.pdf').getAttribute('aria-selected'), 'true');
    await dragTab('논문 B.pdf', single, { side:'left' });
    await page.evaluate(() => pendingPdfLayout);
    assert.equal(await heading(left), '왼쪽 · 논문 B.pdf');
    assert.equal(await heading(rightPane), '오른쪽 · Paper A.pdf');
    await page.locator('#toggleSplitView').click();
    await tab('Paper A.pdf').click();
    await page.evaluate(() => pendingPdfLayout);
    await dragTab('논문 B.pdf', single, { side:'right' });
    await page.evaluate(() => pendingPdfLayout);
    assert.equal(await heading(left), '왼쪽 · Paper A.pdf');
    assert.equal(await heading(rightPane), '오른쪽 · 논문 B.pdf');
    await dragTab('New PDF.pdf', left, { cancel:true });
    assert.equal(await heading(left), '왼쪽 · Paper A.pdf');
    assert.equal(await heading(rightPane), '오른쪽 · 논문 B.pdf');
    await dragTab('New PDF.pdf', rightPane);
    await page.evaluate(() => pendingPdfLayout);
    assert.equal(await heading(left), '왼쪽 · Paper A.pdf');
    assert.equal(await heading(rightPane), '오른쪽 · New PDF.pdf');
    assert.equal(await tab('논문 B.pdf').count(), 1);
    const readable = await stage('Paper A.pdf');
    const original = await readable.evaluate(el => {
      const viewer = el.ownerDocument.defaultView;
      viewer.setGridViewportRows(1);
      viewer.go(9);
      return viewer.gridReloadState();
    });
    await dragTab('Paper A.pdf', rightPane);
    await page.evaluate(() => pendingPdfLayout);
    assert.equal(await heading(left), '왼쪽 · New PDF.pdf');
    assert.equal(await heading(rightPane), '오른쪽 · Paper A.pdf');
    assert.equal(await tab('Paper A.pdf').getAttribute('aria-selected'), 'true');
    const moved = await readable.evaluate(el => el.ownerDocument.defaultView.gridReloadState());
    assert.equal(moved.key, original.key);
    assert.ok(Math.abs(moved.view.top - original.view.top) < 4,
      `Reading position changed from ${original.view.top} to ${moved.view.top}`);
    assert.equal(await page.getByRole('tab').count(), 3);
    console.log('Drag to start either side, cancel drag, replace a pane, swap PDFs, and retain reading position passed.');

    const middle = page.locator('.splitMiddle');
    const tripleButton = page.locator('#toggleTripleView');
    const panes = () => Promise.all(['.splitLeft','.splitMiddle','.splitRight'].map(selector => heading(page.locator(selector))));
    const positions = () => page.getByRole('separator').evaluateAll(dividers => dividers.map(divider => divider.getAttribute('aria-valuenow')));
    await tripleButton.click();
    await page.evaluate(() => pendingPdfLayout);
    assert.deepEqual(await panes(), ['왼쪽 · New PDF.pdf', '가운데 · Paper A.pdf', '오른쪽 · 논문 B.pdf']);
    assert.equal(await page.getByRole('separator').count(), 2);
    await dragTab('논문 B.pdf', middle);
    await page.evaluate(() => pendingPdfLayout);
    const swapped = ['왼쪽 · New PDF.pdf', '가운데 · 논문 B.pdf', '오른쪽 · Paper A.pdf'];
    assert.deepEqual(await panes(), swapped);

    const initialDividerPositions = (await positions()).map(Number);
    await page.locator('#pdfSplitDivider').press('ArrowRight');
    await page.evaluate(() => pendingPdfLayout);
    const secondDivider = page.locator('#pdfSplitDivider2');
    const dividerBox = await secondDivider.boundingBox();
    await page.mouse.move(dividerBox.x + dividerBox.width / 2, dividerBox.y + dividerBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(dividerBox.x + dividerBox.width / 2 - 40, dividerBox.y + dividerBox.height / 2, { steps:6 });
    await page.mouse.up();
    await page.evaluate(() => pendingPdfLayout);
    const savedDividerPositions = await positions();
    assert.ok(Number(savedDividerPositions[0]) > initialDividerPositions[0]);
    assert.ok(Number(savedDividerPositions[1]) < initialDividerPositions[1]);
    await application.close();
    await launch();
    assert.deepEqual(await panes(), swapped);
    assert.deepEqual(await positions(), savedDividerPositions);
    assert.equal(await tab('논문 B.pdf').getAttribute('aria-selected'), 'true');

    await page.getByRole('button', { name:'논문 B.pdf 닫기', exact:true }).click();
    assert.equal(await page.locator('.pdfTabPanel[aria-hidden="false"]').count(), 2);
    assert.equal(await heading(page.locator('.splitLeft')), swapped[0]);
    assert.equal(await heading(page.locator('.splitRight')), swapped[2]);
    assert.equal(await page.getByRole('separator').count(), 1);
    assert.equal(await page.locator('#toggleTripleView').isDisabled(), true);
    console.log('Three panes, middle-pane drag, two dividers, restart, and closing one pane passed.');
  } finally {
    await application?.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
