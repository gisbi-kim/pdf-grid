PDF Grid 1.8.4 pre-renders up to two screens in the reading direction and retains recently drawn pages for quick reversals within a memory budget. Page Down and Page Up preserve horizontal position. Zooming in long documents and moving between search results require less layout work. Image-heavy pages may still take time to appear during rapid paging.

PDF Grid 1.8.3 prioritizes visible pages, speeds up repeated searches and reuses the source document when splitting a PDF into multiple files. Rendering resolution is unchanged.

PDF Grid 1.8.2 lets you choose the original page range before preparing the print preview for PDFs with 100 pages or more. An optional 120 DPI mode prepares the preview faster. Standard printing uses up to 200 DPI.

PDF Grid 1.8.1 fixes missing characters in print previews and printouts for PDFs with embedded fonts.

PDF Grid 1.8.0 adds printing and fullscreen reading. Click **인쇄** or use Command+P on Mac and Ctrl+P on Ubuntu to print the active PDF tab. Click **전체 화면** or press F11 to enter fullscreen. Esc or F11 exits fullscreen.

- **Apple Silicon Mac** uses the `mac-arm64.dmg` file on macOS 13 or later.
- **Intel Mac** uses the `mac-x64.dmg` file on macOS 13 or later.
- **Ubuntu 24.04 LTS, x86-64** uses the `linux-amd64.deb` file. Run `sudo apt install ./PDF-Grid-1.8.4-linux-amd64.deb` from the download folder.

On Mac, open the disk image and drag PDF Grid to Applications. This build uses an ad hoc signature and has not been notarized by Apple. Check the downloaded file against `SHA256SUMS.txt`. If the first launch is blocked, see [Apple’s instructions for opening an app that hasn’t been notarized](https://support.apple.com/en-us/102445).

Includes PDF tabs, reopening a closed tab, independent side-by-side reading, live PDF refresh, citation previews and session restoration. On Mac, use Command+W, Command+Shift+T and Command+R. On Ubuntu, use Ctrl. Install future releases by downloading the new package. The Windows WebView2 installer is available separately from the [downloads table](https://github.com/gisbi-kim/pdf-grid#설치).
