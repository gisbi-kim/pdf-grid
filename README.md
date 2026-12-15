# PDF Grid

PDF 여러 페이지를 연속 격자로 펼치고, 논문의 인용과 읽던 위치를 오가며 읽는 웹·Windows·macOS·Ubuntu 뷰어입니다.

- 설치 앱을 껐다 켜도 마지막 창 위치·크기·최대화 상태, PDF 탭 순서·활성 탭·각 탭의 보기 위치 복원
- PDF 내부 링크·목차 이동 후 `[` / `]`, 마우스 뒤로/앞으로 버튼 또는 하단 버튼으로 이전·다음 읽기 위치 이동
- 하단에 이전·현재·다음 위치의 쪽 번호 표시 (탭별 최근 100개 이동)
- 논문 인용 링크에 호버하거나 키보드로 포커스하면 문서의 참고문헌 정보를 인플레이스 카드로 미리 보기

**실행:** https://gisbi-kim.github.io/pdf-grid/

**설치 파일:** [Windows · macOS · Ubuntu · Android](#설치)

- 각 PDF 탭 제목 왼쪽의 작은 **↻ 아이콘**으로 해당 PDF만 새로고침 (다른 탭·선택·읽기 위치 유지)
- 설치판: Ctrl+R / F5로 다시 빌드된 현재 PDF를 불러오기 (탭·보기 위치 유지)
- 여러 PDF를 탭으로 열고 전환·닫기
- **인쇄** 버튼으로 활성 탭의 PDF 인쇄. 인쇄 대화상자에서 프린터와 쪽 범위 선택. 웹·macOS·Ubuntu에서는 Ctrl/⌘+P도 지원
- **전체 화면** 또는 F11로 전체화면 전환. Esc 또는 F11로 돌아오기
- 설치판 `Ctrl+Tab` / `Ctrl+Shift+Tab`으로 다음 / 이전 PDF 탭 이동. 첫 탭과 마지막 탭 사이도 순환합니다. 웹에서는 PDF 탭에 포커스를 두고 좌우 방향키로 이동할 수 있습니다.
- **닫은 탭 복원**: 설치판 Ctrl+Shift+T 또는 상단 ↶/탭 우클릭 메뉴. 이번 실행에서 닫은 최근 20개 PDF를 원래 순서·확대율·읽던 위치·이동 이력과 함께 복원
- **두 PDF 나란히 보기**: 상단 버튼 또는 탭 우클릭 메뉴로 좌우 배치, 독립 스크롤·확대, 경계선으로 폭 조절. 화면을 클릭하면 해당 PDF가 활성화됨
- 설치판은 나란히 보던 두 문서·좌우 폭·활성 문서도 재시작 시 복원
- 설치판: PDF 탭 이름 우클릭 → **절대경로 복사**로 해당 원본 PDF의 전체 경로를 클립보드에 복사 (한글·공백 지원)
- 설치판 Ctrl+W: 현재 PDF 탭 닫기 (본문·검색창·탭 바에서 동작, 마지막 PDF를 닫으면 빈 탭 유지)
- PDF 합치기·쪽 범위 추출·분리 및 PDF/ZIP 다운로드
- 텍스트 선택·영역 이미지 복사 (브라우저 클립보드 권한 필요)
- PDF 내부 링크·외부 링크·목차 이동 (원본 PDF에 포함된 경우)
- PDF 파일 선택 또는 끌어 놓기
- 마지막 PDF와 열 수·확대율·스크롤 위치를 브라우저에 저장하고 새로고침 시 복원
- 기본 2열 (1–10열 변경 가능), 행 수는 마지막 페이지까지 자동 계산
- 본문 검색: Ctrl/⌘+F로 검색창 선택, 한글·영문 검색 및 결과 강조 (영문 대소문자 구분 없음)
- Enter / Shift+Enter 또는 ↑ / ↓ 버튼으로 다음 / 이전 검색 결과 이동, Esc로 검색 지우기
- 검색은 전체 페이지를 대상으로 브라우저 안에서 수행하며, 텍스트가 없는 스캔 PDF는 OCR 없이 검색할 수 없음
- 화면 근처 페이지만 지연 로딩·렌더링하고, 멀어진 캔버스는 해제
- 마우스 휠: 스크롤
- Ctrl/⌘ + 휠: 커서 위치 기준 확대·축소 (검색 결과가 남아 있어도 읽던 위치 유지)
- 마우스 드래그: 화면 이동
- 텍스트 선택 모드에서 더블클릭: 단어 선택 (확대율·스크롤 위치 유지)
- 이동 모드에서 더블클릭: 해당 페이지 확대
- Page Down / Page Up으로 한 화면의 약 7/8씩 아래 또는 위로 이동합니다. 가로 위치는 유지됩니다.
- 좌우 방향키: 이전/다음 행 이동
- 0: 화면 맞춤

PDF 파일은 브라우저 안에서 처리되며 서버로 업로드되지 않습니다. 마지막으로 연 PDF 원본은 IndexedDB에, 보기 설정은 로컬 저장소에 저장됩니다. 브라우저의 사이트 데이터를 지우면 저장된 PDF도 삭제됩니다. PDF 비밀번호는 저장하지 않습니다. 저장 공간 부족이나 브라우저의 저장 제한이 있으면 복원 불가 안내를 표시하며 현재 파일은 계속 볼 수 있습니다.
오프라인에서는 아래 설치 앱을 사용하세요. 웹 소스를 직접 실행하려면 저장소 전체를 내려받고 `python -m http.server 8000`으로 실행한 다음 `http://localhost:8000/`을 여세요. 웹 화면은 `dev/`와 `viewer/`의 로컬 자산을 함께 사용합니다.

## 웹·설치판 동기화 (1.4.3)

웹 기본 주소와 기존 `/dev/` 주소는 설치판과 같은 화면·PDF 기능을 사용합니다. DEV 버튼은 이동 없이 “현재 dev 버전과 release 버전이 같습니다.” 안내를 버튼 근처에 표시합니다. GitHub 버튼으로 소스 저장소를 열고, 웹의 설치 버튼에서 운영체제에 맞는 설치 파일을 받을 수 있습니다.

공유 소스는 `dev/`와 `viewer/index.html`입니다. 수정 후 `python scripts/sync-ui.py`로 기본 웹 진입점과 설치 앱 내장 자산을 생성합니다. `python scripts/sync-ui.py --check`는 두 묶음이 같은지 검사하며 Windows 빌드에서도 실행됩니다. 검증: `node --test dev/tests/*.test.cjs`. 자세한 구조·제약은 [공유 UI 안내](dev/README.md)를 참고하세요.

웹에서는 브라우저 다운로드·클립보드를, 설치판에서는 운영체제의 저장 대화상자와 클립보드를 사용합니다. Windows판은 앱 안에서 업데이트할 수 있고, macOS·Ubuntu판은 새 설치 파일을 받아 업데이트합니다. 문서와 보기 상태는 각 브라우저/앱에 따로 저장되며 서로 전송되지 않습니다.

| 버전 | 변경 | 호환성·제약 |
| --- | --- | --- |
| [1.4.2](https://github.com/gisbi-kim/pdf-grid/releases/tag/desktop-v1.4.2-build.16) | Windows 행 이동·PDF 링크·목차·업데이트 확인 | 기존 웹 기본 화면과 별도 UI |
| [1.4.3](https://github.com/gisbi-kim/pdf-grid/releases/tag/desktop-v1.4.3-build.18) | 설치판 UI를 웹 기본 화면에 통합, DEV 상태 안내·GitHub 버튼, 공유 UI 생성·검사 | 브라우저에는 OS 파일 연결·설치판 업데이트 기능 없음 |
| [1.4.4](https://github.com/gisbi-kim/pdf-grid/releases/tag/desktop-v1.4.4-build.23) | 설치판 Ctrl+R/F5로 PDF 원본 다시 읽기, 탭·보기 위치 유지 | 파일 없는 화면은 앱 UI 새로고침, 앱 바이너리 업데이트는 기존 업데이트 버튼 사용 |
| [1.4.5](https://github.com/gisbi-kim/pdf-grid/releases/tag/desktop-v1.4.5-build.25) | 상단 ↻ 새로고침 버튼 추가, 설치판 단축키와 동일한 PDF 다시 읽기 | 웹 버튼은 브라우저 페이지 새로고침 |
| [1.4.6](https://github.com/gisbi-kim/pdf-grid/releases/tag/desktop-v1.4.6-build.29) | 새 PDF 탭을 열 때 현재 창 크기·위치·최대화 상태 유지 | 최소화된 창만 이전 상태로 복원, Windows 활성화 정책 적용 |
| [1.5.0](https://github.com/gisbi-kim/pdf-grid/releases/tag/desktop-v1.5.0-build.36) | 종료 후 창·탭·읽던 위치 복원, 탭별 앞/뒤 이동 이력, 인용 참고문헌 호버 카드 | 복원은 설치판, 이력·호버는 웹/설치판 공통. PDF에 인용 목적지와 텍스트가 있어야 상세 미리보기 가능 |
| [1.5.1](https://github.com/gisbi-kim/pdf-grid/releases/tag/desktop-v1.5.1-build.38) | 밝은 논문 정보 카드, 묶음 인용 넘기기, DOI·arXiv 바로 열기, 리뷰 줄 번호·인접 항목 혼입 수정 | 제목·저자·출처는 문서에서 추출하며 메타데이터 조회 없음. 식별자가 있는 항목에만 논문 페이지 버튼 표시 |
| [1.5.2](https://github.com/gisbi-kim/pdf-grid/releases/tag/desktop-v1.5.2-build.40) | 텍스트 선택 더블클릭 시 페이지 확대·위치 변경 방지 | 단어 선택과 영역 복사 모드에서 더블클릭 확대를 실행하지 않음. 이동 모드의 페이지 확대는 유지 |
| [1.5.3](https://github.com/gisbi-kim/pdf-grid/releases/tag/desktop-v1.5.3-build.42) | Ctrl+휠 확대·축소 시 과거 검색 결과로 튀는 문제 수정 | 확대·축소는 현재 읽기 위치를 유지하며, 검색 이동은 검색 실행·이전/다음 결과 선택 때만 수행 |
| [1.5.4](https://github.com/gisbi-kim/pdf-grid/releases/tag/desktop-v1.5.4-build.44) | 별도 새로고침 버튼을 각 탭 왼쪽의 작은 아이콘으로 이동 | 선택하지 않은 탭도 개별 갱신. 웹은 파일 핸들이 있으면 원본을 다시 읽고, 없으면 보관 중인 PDF를 다시 표시 |
| [1.5.5](https://github.com/gisbi-kim/pdf-grid/releases/tag/desktop-v1.5.5-build.46) | 설치 앱 Ctrl+W로 현재 PDF 탭 닫기 | 마지막 탭은 빈 탭으로 교체. 웹의 Ctrl+W는 브라우저 탭 닫기를 유지 |
| [1.5.6](https://github.com/gisbi-kim/pdf-grid/releases/tag/desktop-v1.5.6-build.48) | 탭 이름 우클릭 메뉴와 절대경로 복사 | 설치 앱에서 원본 경로가 확인되는 PDF에 제공. 웹·경로 없는 생성 PDF에서는 비활성화 및 이유 안내 |
| [1.6.0](https://github.com/gisbi-kim/pdf-grid/releases/tag/desktop-v1.6.0-build.57) | 닫은 탭 복원(Ctrl+Shift+T), 두 PDF 좌우 보기와 폭 조절, 분할 상태 재시작 복원 | 닫은 탭 이력은 실행 중 최근 20개만 기억. 웹은 ↶/메뉴로 복원하며 브라우저 예약 단축키는 유지 |
| [1.6.0 macOS·Ubuntu](https://github.com/gisbi-kim/pdf-grid/releases/tag/desktop-cross-v1.6.0) | 공통 PDF 화면과 작업 복원 기능을 오프라인 설치 앱으로 제공 | Mac Apple Silicon·Intel, Ubuntu 24.04 x86-64. Mac은 ⌘+W, ⌘+Shift+T, ⌘+R 지원 |
| 1.6.1 | 새 PDF로 실행할 때 그 파일을 먼저 표시하고 이전 탭은 필요할 때 로드 | 일반 실행 시 마지막으로 보던 탭 또는 나란히 보던 두 탭만 먼저 복원 |
| 1.6.2 | PDF 로딩, 새로고침 또는 복원 중에도 탭 즉시 닫기 | 설치 앱의 Ctrl+W, Mac의 ⌘+W, 탭의 × 버튼에 적용 |
| 1.6.3 | 나란히 보기에서 탭 제목을 원하는 창으로 끌어서 배치 | 이미 양쪽에 열린 두 문서는 창을 서로 바꾸고 읽던 위치를 유지 |
| 1.6.4 | 일반 보기에서 다른 PDF 탭을 본문 왼쪽이나 오른쪽으로 끌어 나란히 보기 시작 | 끌어온 PDF는 놓은 쪽에, 지금 읽는 PDF는 반대쪽에 표시 |
| 1.7.0 | **3개 나란히**로 왼쪽·가운데·오른쪽 PDF 보기, 각 칸에 탭 끌어 놓기, 두 경계선으로 폭 조절 | 설치 앱을 다시 열면 세 문서의 배치와 폭을 복원. 표시 중인 탭 하나를 닫으면 두 칸으로 전환 |
| 1.7.1 | 설치판에서 `Ctrl+Tab` / `Ctrl+Shift+Tab`으로 다음 / 이전 PDF 탭 이동 | 탭 표시 순서대로 순환하며 PDF 본문과 검색창에서도 동작 |
| 1.8.0 | 활성 PDF 인쇄, 전체화면 전환 | 인쇄는 페이지 크기와 회전을 반영하며 PDF.js로 최대 200 DPI에서 렌더링 |
| 1.8.1 | 일부 PDF의 인쇄 글자 깨짐 수정 | 인쇄용 이미지를 PDF 글꼴이 로드된 뷰어에서 렌더링 |
| 1.8.2 | 100쪽 이상 PDF의 인쇄 준비 개선 | 준비 전 쪽 범위 및 해상도 선택, Windows에서는 Edge로 원본 열기 |
| 1.8.3 | 페이지 이동·본문 검색·PDF 분리 속도 개선 | 화면에 보이는 쪽을 먼저 그리고, 여러 파일로 분리할 때 원본을 한 번만 읽습니다. |
| 1.8.4 | Page Down·Up, 확대·축소 및 검색 개선 | 읽는 방향으로 최대 두 화면을 미리 그립니다. 이미지가 많은 문서를 빠르게 넘기면 일부 쪽이 늦게 표시될 수 있습니다. |

## 설치

Android: [Android APK 배포 목록](https://github.com/gisbi-kim/pdf-grid/releases?q=android-v&expanded=true) · [Android 앱 빌드 안내](android/README.md). Android 8.0 이상에서 설치할 수 있으며 첫 버전은 디버그 서명된 APK입니다. 기존 데스크톱 최신 릴리스는 유지됩니다.

| 운영체제 | 다운로드 | 설치 방법 |
| --- | --- | --- |
| Windows 10/11 x64 | [설치 EXE](https://github.com/gisbi-kim/pdf-grid/releases/latest/download/PDF-Grid-Setup.exe) | 설치 프로그램을 실행합니다. |
| macOS 13 이상, Apple Silicon (M 시리즈) | [Apple Silicon DMG (1.8.3)](https://github.com/gisbi-kim/pdf-grid/releases/download/desktop-cross-v1.8.3/PDF-Grid-1.8.3-mac-arm64.dmg) | DMG를 열고 PDF Grid를 응용 프로그램 폴더에 넣습니다. |
| macOS 13 이상, Intel | [Intel DMG](https://github.com/gisbi-kim/pdf-grid/releases/download/desktop-cross-v1.8.4-x64/PDF-Grid-1.8.4-mac-x64.dmg) | DMG를 열고 PDF Grid를 응용 프로그램 폴더에 넣습니다. |
| Ubuntu 24.04 LTS, x86-64 | [DEB](https://github.com/gisbi-kim/pdf-grid/releases/download/desktop-cross-v1.8.4-x64/PDF-Grid-1.8.4-linux-amd64.deb) | 다운로드 폴더에서 `sudo apt install ./PDF-Grid-1.8.4-linux-amd64.deb`를 실행합니다. |

Mac 배포판은 Apple 공증을 받지 않았습니다. 다운로드 출처와 SHA-256 해시([Apple Silicon](https://github.com/gisbi-kim/pdf-grid/releases/download/desktop-cross-v1.8.3/SHA256SUMS.txt) · [Intel](https://github.com/gisbi-kim/pdf-grid/releases/download/desktop-cross-v1.8.4-x64/SHA256SUMS.txt))를 확인한 뒤, 첫 실행이 차단되면 Apple의 [‘그래도 열기’ 안내](https://support.apple.com/en-us/102445)를 따르세요. macOS·Ubuntu의 소스 빌드와 검증 절차는 [설치판 개발 안내](desktop-cross/README.md)에 있습니다.

### Windows 앱

[Windows 설치 파일](https://github.com/gisbi-kim/pdf-grid/releases/latest/download/PDF-Grid-Setup.exe) · [설치 없이 실행하는 EXE](https://github.com/gisbi-kim/pdf-grid/releases/latest/download/PDF-Grid-Portable.exe) · [소스 및 빌드 안내](desktop-webview2/README.md)

Windows 10/11 x64에서 별도 앱 창으로 실행합니다. 공유 WebView2 Runtime을 사용해 설치 파일은 약 3.4MB, 실행 파일은 약 10MB입니다. WebView2가 없으면 설치 안내가 표시됩니다. 기존 설치 확인과 손상된 제거 프로그램을 건너뛰는 강제 정리 후 재설치를 지원하며, PDF 원본과 사용자 데이터는 유지합니다. 웹 버전은 위 실행 주소에서 계속 사용할 수 있습니다.

같은 Windows VM의 반복 실행 비교에서 창 표시는 빨라졌으나 격자 뷰어 준비는 약 0.09초 느렸습니다. 용량 감소와 전체 시작 속도 개선을 구분합니다. 자세한 측정 조건과 기록은 [Windows 앱 안내](desktop-webview2/README.md)를 참고하세요.

## 읽기 작업 저장과 인용 미리보기

Windows판의 창 배치는 `%LOCALAPPDATA%\PDFGridWebView\window-placement.json`, 다시 읽을 PDF 원본 경로 연결은 같은 폴더의 `pdf-sources.json`에 저장됩니다. macOS·Ubuntu판은 각 Electron 사용자 프로필에 창 배치와 원본 경로 연결을 저장합니다. 탭의 PDF 사본은 앱 프로필의 IndexedDB에, 탭 순서·선택·격자·확대율·스크롤·이동 이력은 로컬 저장소에 저장됩니다. 정상 종료 전에 저장을 마친 다음 창을 닫습니다. 설치 앱 업데이트는 이 프로필을 지우지 않습니다. 창 위치는 운영체제의 창 관리자 정책을 따릅니다.

PDF 파일로 앱을 실행하면 새 파일을 먼저 표시하고 이전 탭은 제목과 보기 정보만 복원합니다. 앱을 직접 실행하면 마지막으로 보던 탭 또는 나란히 보던 탭들을 먼저 엽니다. 나머지 탭은 선택할 때 디스크에서 원본을 읽고, 원본이 없거나 유효하지 않으면 저장된 PDF 사본을 엽니다. 아직 읽지 않은 저장 탭을 닫으면 이번 실행에서 닫은 탭 복원에 필요한 사본만 보관합니다. 비밀번호는 저장하지 않습니다. **1.4.x에는 여러 탭 저장 기능이 없으므로 1.5.0으로 처음 업데이트한 뒤 PDF를 한 번 다시 열어 두면 이후부터 복원됩니다.** 저장 공간 부족·사이트 데이터/프로필 삭제는 복원을 제한할 수 있습니다.

인용 카드는 PDF 안의 인용 목적지와 참고문헌 텍스트에서 추출합니다. 밝은 카드에 제목·저자·출처를 구분하고, 함께 인용된 항목은 상단 번호/화살표로 넘깁니다. 원문은 펼쳐 볼 수 있고 “참조에서 보기”는 선택한 참고문헌 위치로 이동합니다. 텍스트나 해당 항목의 PDF 링크에 DOI·arXiv 식별자가 있으면 논문 페이지 버튼이 나타납니다. 웹에서는 새 탭, 설치판에서는 기본 브라우저로 열며, 버튼을 누르기 전에는 외부 페이지를 요청하지 않습니다. 논문 초록·인용 수 등 PDF에 없는 정보는 만들어 표시하지 않습니다. PDF나 논문 제목을 외부 검색/API로 전송하지 않습니다. 스캔 PDF, 인용 목적지 없는 PDF, 텍스트 배치가 특이한 문서는 카드를 표시하지 않거나 추출 제한이 있을 수 있습니다. 카드가 보여도 링크 클릭은 기존 참고문헌 위치로 이동하며, 호버 자체는 읽기 위치와 이동 이력을 바꾸지 않습니다.

## Third-party software

Includes PDF.js 3.11.174, Copyright 2023 Mozilla Foundation, licensed under the Apache License 2.0. See `LICENSE-PDFJS.txt`. The original license notices are retained in the embedded library and worker.
