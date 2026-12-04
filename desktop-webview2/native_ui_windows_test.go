//go:build windows

package main

import (
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"fmt"
	webview "github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
	"unsafe"
)

//go:embed tests/native-smoke.js
var nativeSmokeJS string

//go:embed tests/pdf-fixtures.js
var nativePDFFixturesJS string

func TestNativeUI(t *testing.T) {
	if os.Getenv("PDFGRID_NATIVE_TEST") != "1" {
		t.Skip("Run after building PDF-Grid.exe with PDFGRID_NATIVE_TEST=1 on Windows")
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	hr, _, _ := syscall.NewLazyDLL("ole32.dll").NewProc("CoInitializeEx").Call(0, 2)
	if int32(hr) < 0 {
		t.Fatalf("COM init: %x", hr)
	}
	defer syscall.NewLazyDLL("ole32.dll").NewProc("CoUninitialize").Call()
	t.Setenv("LOCALAPPDATA", t.TempDir())
	profile := profilePath()
	t.Cleanup(func() {
		// The embedded controller is still COM-referenced by the test host. Stop
		// only the runtime processes that use this test's unique temporary profile.
		cleanup := exec.Command("powershell.exe", "-NoProfile", "-NonInteractive", "-Command", `Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'msedgewebview2.exe' -and $_.CommandLine -and $_.CommandLine.Contains($env:PDFGRID_TEST_PROFILE) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`)
		cleanup.Env = append(os.Environ(), "PDFGRID_TEST_PROFILE="+profile)
		cleanup.Run()
		time.Sleep(300 * time.Millisecond)
	})
	os.MkdirAll(profile, 0700)
	a := &app{token: randomToken(), instanceToken: randomToken()}
	setupBytes, err := os.ReadFile("PDF-Grid-Desktop-Setup-1.8.0.exe")
	if err != nil {
		t.Fatal(err)
	}
	updates, _ := fakeUpdates(t, setupBytes, false)
	a.updateSource = updates
	externalSeen := false
	doiSeen, arxivSeen := false, false
	pathCopied := false
	a.externalOpener = func(address string) error {
		switch address {
		case "https://example.com/pdf-link":
			externalSeen = true
		case "https://doi.org/10.1000/robot.mapping":
			doiSeen = true
		case "https://arxiv.org/abs/2401.12345":
			arxivSeen = true
		default:
			return fmt.Errorf("Unexpected external link: %s", address)
		}
		return nil
	}
	os.WriteFile(filepath.Join(profile, "instance-token"), []byte(a.instanceToken), 0600)
	listener, err := net.Listen("tcp4", address)
	if err != nil {
		t.Fatal(err)
	}
	server := &http.Server{Handler: a.handler()}
	go server.Serve(listener)
	defer server.Close()
	downloads, err := windows.KnownFolderPath(windows.FOLDERID_Downloads, 0)
	if err != nil {
		t.Fatal(err)
	}
	filename := "pdfgrid-native-test-" + a.token[:8] + ".pdf"
	dest := filepath.Join(downloads, filename)
	t.Cleanup(func() { os.Remove(dest) })
	driver := exec.Command("powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "tests/save-dialog.ps1", "-AppPid", strconv.Itoa(os.Getpid()), "-Destination", dest)
	driver.Stdout = os.Stdout
	driver.Stderr = os.Stderr
	if err := driver.Start(); err != nil {
		t.Fatal(err)
	}
	defer driver.Process.Kill()
	started := time.Now()
	result := make(chan string, 1)
	finished := make(chan struct{})
	defer close(finished)
	a.installerLauncher = func(target string) error {
		b, err := os.ReadFile(target)
		if err != nil || string(b) != string(setupBytes) {
			return fmt.Errorf("Updater did not verify and download the expected installer")
		}
		if !externalSeen || !doiSeen || !arxivSeen || !pathCopied {
			return fmt.Errorf("External-link bridge was not exercised")
		}
		result <- "ok"
		return nil
	}
	var reloadSample string
	var expectedWindow *testWindowState
	var pickerDriver *exec.Cmd
	windowTestHook = func(w webview.WebView) {
		w.Bind("nativeTestStage", func(stage string) error {
			if stage == "assert-path-copy" {
				opened, _, _ := user32.NewProc("OpenClipboard").Call(0)
				if opened == 0 {
					return fmt.Errorf("Clipboard is locked")
				}
				defer user32.NewProc("CloseClipboard").Call()
				handle, _, _ := user32.NewProc("GetClipboardData").Call(13)
				if handle == 0 {
					return fmt.Errorf("Unicode clipboard text missing")
				}
				ptr, _, _ := kernel32.NewProc("GlobalLock").Call(handle)
				if ptr == 0 {
					return fmt.Errorf("Clipboard buffer unavailable")
				}
				defer kernel32.NewProc("GlobalUnlock").Call(handle)
				size, _, _ := kernel32.NewProc("GlobalSize").Call(handle)
				if size == 0 || size > 65536 {
					return fmt.Errorf("Unexpected clipboard size")
				}
				actual := syscall.UTF16ToString(unsafe.Slice((*uint16)(unsafe.Pointer(ptr)), int(size/2)))
				if actual != reloadSample {
					return fmt.Errorf("Copied path differs: %q != %q", actual, reloadSample)
				}
				pathCopied = true
				return nil
			}
			if stage == "ready" {
				t.Logf("Native viewer fully loaded: %s (CI host, not an Electron comparison)", time.Since(started))
				return nil
			}
			if coordinates, ok := strings.CutPrefix(stage, "drag-pane-tab:"); ok {
				var start, end windowPoint
				if _, err := fmt.Sscanf(coordinates, "%d,%d,%d,%d", &start.X, &start.Y, &end.X, &end.Y); err != nil {
					return err
				}
				w.Dispatch(func() {
					hwnd := uintptr(w.Window())
					user32.NewProc("SetForegroundWindow").Call(hwnd)
					clientToScreen := user32.NewProc("ClientToScreen")
					clientToScreen.Call(hwnd, uintptr(unsafe.Pointer(&start)))
					clientToScreen.Call(hwnd, uintptr(unsafe.Pointer(&end)))
					go func() {
						move := user32.NewProc("SetCursorPos")
						button := user32.NewProc("mouse_event")
						move.Call(uintptr(start.X), uintptr(start.Y))
						time.Sleep(40 * time.Millisecond)
						button.Call(0x02, 0, 0, 0, 0)
						for step := int32(1); step <= 8; step++ {
							time.Sleep(35 * time.Millisecond)
							move.Call(uintptr(start.X+(end.X-start.X)*step/8), uintptr(start.Y+(end.Y-start.Y)*step/8))
						}
						time.Sleep(35 * time.Millisecond)
						button.Call(0x04, 0, 0, 0, 0)
					}()
				})
				return nil
			}
			var tabKey uintptr
			switch stage {
			case "close-tab":
				tabKey = 0x57 // W
			case "reopen-tab":
				tabKey = 0x54 // T
			case "next-tab", "previous-tab":
				tabKey = 0x09 // Tab
			}
			if tabKey != 0 {
				shift := stage == "reopen-tab" || stage == "previous-tab"
				w.Dispatch(func() {
					user32.NewProc("SetForegroundWindow").Call(uintptr(w.Window()))
					user32.NewProc("keybd_event").Call(0x11, 0, 0, 0)
					if shift {
						user32.NewProc("keybd_event").Call(0x10, 0, 0, 0)
					}
					user32.NewProc("keybd_event").Call(tabKey, 0, 0, 0)
					user32.NewProc("keybd_event").Call(tabKey, 0, 2, 0)
					if shift {
						user32.NewProc("keybd_event").Call(0x10, 0, 2, 0)
					}
					user32.NewProc("keybd_event").Call(0x11, 0, 2, 0)
				})
				return nil
			}
			if stage == "mouse-back" || stage == "mouse-forward" {
				button := uintptr(1)
				if stage == "mouse-forward" {
					button = 2
				}
				w.Dispatch(func() {
					point := windowPoint{200, 180}
					user32.NewProc("SetForegroundWindow").Call(uintptr(w.Window()))
					user32.NewProc("ClientToScreen").Call(uintptr(w.Window()), uintptr(unsafe.Pointer(&point)))
					user32.NewProc("SetCursorPos").Call(uintptr(point.X), uintptr(point.Y))
					user32.NewProc("mouse_event").Call(0x80, 0, 0, button, 0)
					user32.NewProc("mouse_event").Call(0x100, 0, 0, button, 0)
				})
				return nil
			}
			if stage == "navigation-back" || stage == "navigation-forward" {
				command := uintptr(1)
				if stage == "navigation-forward" {
					command = 2
				}
				w.Dispatch(func() {
					user32.NewProc("PostMessageW").Call(uintptr(w.Window()), 0x319, uintptr(w.Window()), command<<16)
				})
				return nil
			}
			switch stage {
			case "remember-window":
				expectedWindow = &testWindowState{}
				hwnd := uintptr(w.Window())
				maximized, _, _ := user32.NewProc("IsZoomed").Call(hwnd)
				expectedWindow.Maximized = maximized != 0
				ok, _, _ := user32.NewProc("GetWindowRect").Call(hwnd, uintptr(unsafe.Pointer(&expectedWindow.Rect)))
				if ok == 0 {
					return fmt.Errorf("Could not measure window before fullscreen")
				}
				return nil
			case "fullscreen-f11", "fullscreen-escape", "print-ctrl-alt-p":
				key := uintptr(0x7A) // F11
				printing := stage == "print-ctrl-alt-p"
				if stage == "fullscreen-escape" {
					key = 0x1B
				} else if printing {
					key = 0x50
				}
				w.Dispatch(func() {
					user32.NewProc("SetForegroundWindow").Call(uintptr(w.Window()))
					press := user32.NewProc("keybd_event")
					if printing {
						press.Call(0x11, 0, 0, 0)
						press.Call(0x12, 0, 0, 0)
					}
					press.Call(key, 0, 0, 0)
					press.Call(key, 0, 2, 0)
					if printing {
						press.Call(0x12, 0, 2, 0)
						press.Call(0x11, 0, 2, 0)
					}
				})
				return nil
			case "assert-fullscreen-window":
				hwnd := uintptr(w.Window())
				monitor, _, _ := user32.NewProc("MonitorFromWindow").Call(hwnd, 2)
				info := monitorInfo{Size: uint32(unsafe.Sizeof(monitorInfo{}))}
				ok, _, _ := user32.NewProc("GetMonitorInfoW").Call(monitor, uintptr(unsafe.Pointer(&info)))
				var rect windowRect
				measured, _, _ := user32.NewProc("GetWindowRect").Call(hwnd, uintptr(unsafe.Pointer(&rect)))
				style, _, _ := user32.NewProc("GetWindowLongW").Call(hwnd, windowStyleIndex)
				if ok == 0 || measured == 0 || rect != info.Monitor || style&overlappedWindow != 0 {
					return fmt.Errorf("Window does not fill the monitor in fullscreen: rect=%+v monitor=%+v", rect, info.Monitor)
				}
				return nil
			}
			if stage == "assert-window" {
				if pickerDriver != nil {
					err := pickerDriver.Wait()
					pickerDriver = nil
					if err != nil {
						return err
					}
				}
				return assertTestWindowState(uintptr(w.Window()), expectedWindow)
			}
			if strings.HasPrefix(stage, "window-forward:") || strings.HasPrefix(stage, "window-picker:") {
				parts := strings.SplitN(stage, ":", 3)
				if len(parts) != 3 {
					return fmt.Errorf("Invalid window test stage")
				}
				data, err := base64.StdEncoding.DecodeString(parts[2])
				if err != nil {
					return err
				}
				name := strings.ReplaceAll(parts[0]+"-"+parts[1], ":", "-") + ".pdf"
				sample := filepath.Join(t.TempDir(), name)
				if err = os.WriteFile(sample, data, 0600); err != nil {
					return err
				}
				w.Dispatch(func() {
					var err error
					expectedWindow, err = prepareTestWindowState(uintptr(w.Window()), parts[1])
					if err == nil && parts[0] == "window-picker" {
						pickerDriver = exec.Command("powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "tests/save-dialog.ps1", "-AppPid", strconv.Itoa(os.Getpid()), "-Destination", sample, "-OpenFile")
						pickerDriver.Stdout, pickerDriver.Stderr = os.Stdout, os.Stderr
						err = pickerDriver.Start()
					} else if err == nil {
						exe, pathErr := filepath.Abs("PDF-Grid.exe")
						if pathErr != nil {
							err = pathErr
						} else {
							err = exec.Command(exe, sample).Run()
						}
					}
					if err != nil {
						result <- err.Error()
						w.Terminate()
					}
				})
				return nil
			}
			if strings.HasPrefix(stage, "reload-f5:") || strings.HasPrefix(stage, "reload-ctrl-r:") || strings.HasPrefix(stage, "reload-button:") {
				parts := strings.SplitN(stage, ":", 2)
				data, e := base64.StdEncoding.DecodeString(parts[1])
				if e != nil {
					return e
				}
				if e = os.Remove(reloadSample); e != nil {
					return e
				}
				if e = os.WriteFile(reloadSample, data, 0600); e != nil {
					return e
				}
				if parts[0] == "reload-button" {
					return nil
				}
				// Actual OS keystrokes exercise WebView2 defaults and focused iframes.
				w.Dispatch(func() {
					user32.NewProc("SetForegroundWindow").Call(uintptr(w.Window()))
					if parts[0] == "reload-ctrl-r" {
						user32.NewProc("keybd_event").Call(0x11, 0, 0, 0)
					}
					key := uintptr(0x74)
					if parts[0] == "reload-ctrl-r" {
						key = 0x52
					}
					user32.NewProc("keybd_event").Call(key, 0, 0, 0)
					user32.NewProc("keybd_event").Call(key, 0, 2, 0)
					if parts[0] == "reload-ctrl-r" {
						user32.NewProc("keybd_event").Call(0x11, 0, 2, 0)
					}
				})
				return nil
			}
			if strings.HasPrefix(stage, "second:") {
				data, e := base64.StdEncoding.DecodeString(strings.TrimPrefix(stage, "second:"))
				if e != nil {
					return e
				}
				sample := filepath.Join(t.TempDir(), "연구 논문 📄.pdf")
				reloadSample = sample
				if e = os.WriteFile(sample, data, 0600); e != nil {
					return e
				}
				exe, e := filepath.Abs("PDF-Grid.exe")
				if e != nil {
					return e
				}
				return exec.Command(exe, sample).Run()
			}
			return fmt.Errorf("Unknown stage")
		})
		w.Bind("nativeTestDone", func(message string) { result <- message; w.Terminate() })
		nameJSON, _ := json.Marshal(filename)
		w.Init("window.nativeTestFilename=" + string(nameJSON))
		w.Init(nativePDFFixturesJS)
		w.Init(nativeSmokeJS)
		go func() {
			select {
			case <-time.After(90 * time.Second):
				w.Dispatch(func() {
					select {
					case result <- "Native UI timed out":
					default:
					}
					w.Terminate()
				})
			case <-finished:
			}
		}()
	}
	defer func() {
		windowTestHook = nil
		if pickerDriver != nil && pickerDriver.Process != nil {
			pickerDriver.Process.Kill()
		}
	}()
	if err := runWindow(a, profile, "http://"+address+"/dev/"); err != nil {
		t.Fatal(err)
	}
	select {
	case message := <-result:
		if message != "ok" {
			t.Fatal(message)
		}
	default:
		t.Fatal("Window closed without test result")
	}
	if err := driver.Wait(); err != nil {
		t.Fatal(err)
	}
	b, err := os.ReadFile(dest)
	if err != nil || !strings.HasPrefix(string(b), "%PDF-") {
		t.Fatalf("Native save: %v", err)
	}
	t.Log("PASS actual WebView2: merge, save, split, clipboard, PDF forwarding, rebuilt PDF reload via actual F5/Ctrl+R and the per-tab refresh icon, window placement during forwarded and native-picked PDFs, keyboard navigation, PDF links/outline, external-link bridge, update UI and verified installer launch handoff")
}
