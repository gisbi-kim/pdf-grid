//go:build windows

package main

import (
	"fmt"
	"unsafe"
)

const (
	windowStyleIndex = ^uintptr(15) // GWL_STYLE (-16)
	overlappedWindow = 0x00cf0000   // WS_OVERLAPPEDWINDOW
	frameChanged     = 0x0020       // SWP_FRAMECHANGED
	noZOrder         = 0x0004       // SWP_NOZORDER
	noOwnerZOrder    = 0x0200       // SWP_NOOWNERZORDER
	noMove           = 0x0002       // SWP_NOMOVE
	noSize           = 0x0001       // SWP_NOSIZE
)

type monitorInfo struct {
	Size          uint32
	Monitor, Work windowRect
	Flags         uint32
}

type fullscreenWindow struct {
	active    bool
	style     uintptr
	placement windowPlacement
}

func (state *fullscreenWindow) set(hwnd uintptr, enabled bool) error {
	if enabled == state.active {
		return nil
	}
	if !enabled {
		if err := state.restore(hwnd); err != nil {
			return err
		}
		state.active = false
		return nil
	}

	placement, placed := readWindowPlacement(hwnd)
	style, _, _ := user32.NewProc("GetWindowLongW").Call(hwnd, windowStyleIndex)
	monitor, _, _ := user32.NewProc("MonitorFromWindow").Call(hwnd, 2) // MONITOR_DEFAULTTONEAREST
	var info monitorInfo
	info.Size = uint32(unsafe.Sizeof(info))
	ok, _, _ := user32.NewProc("GetMonitorInfoW").Call(monitor, uintptr(unsafe.Pointer(&info)))
	if !placed || style == 0 || ok == 0 {
		return fmt.Errorf("전체 화면에 필요한 창과 모니터 정보를 읽지 못했습니다.")
	}
	state.placement, state.style = placement, style
	ok, _, _ = user32.NewProc("SetWindowLongW").Call(hwnd, windowStyleIndex, style&^overlappedWindow)
	if ok == 0 {
		return fmt.Errorf("전체 화면으로 전환하지 못했습니다.")
	}
	rect := info.Monitor
	ok, _, _ = user32.NewProc("SetWindowPos").Call(hwnd, 0, uintptr(rect.Left), uintptr(rect.Top),
		uintptr(rect.Right-rect.Left), uintptr(rect.Bottom-rect.Top), noZOrder|noOwnerZOrder|frameChanged)
	if ok == 0 {
		_ = state.restore(hwnd)
		return fmt.Errorf("전체 화면에 맞게 창 크기를 조정하지 못했습니다.")
	}
	state.active = true
	return nil
}

func (state *fullscreenWindow) restore(hwnd uintptr) error {
	style, _, _ := user32.NewProc("SetWindowLongW").Call(hwnd, windowStyleIndex, state.style)
	placed, _, _ := user32.NewProc("SetWindowPlacement").Call(hwnd, uintptr(unsafe.Pointer(&state.placement)))
	framed, _, _ := user32.NewProc("SetWindowPos").Call(hwnd, 0, 0, 0, 0, 0, noMove|noSize|noZOrder|noOwnerZOrder|frameChanged)
	if style == 0 || placed == 0 || framed == 0 {
		return fmt.Errorf("이전 창 크기와 위치를 복원하지 못했습니다.")
	}
	return nil
}
