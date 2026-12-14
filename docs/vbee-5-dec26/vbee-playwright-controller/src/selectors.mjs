// Anchors verified on Vbee 5.0 Beta (14/12/2026, viewport 1502x903).
// Strategy: aria-label first, visible text second, coordinates never.
// Positions from the report are documentation only; layout shifts when
// text is entered and across viewport sizes.

export const SEL = {
  // Version markers
  backToOld: { role: 'button', name: 'Trở về bản cũ' },
  // Editor
  editor: { role: 'textbox', name: 'Nội dung cần chuyển thành giọng đọc' },
  counterPattern: /([\d.]+)\/100\.000 ký tự\s*→\s*(\d{2}:\d{2}:\d{2})\s*·\s*([\d.]+) điểm/,
  // Bottom control bar (y ~ 88% at the observed viewport)
  voiceButtonPattern: /^Giọng đọc: .+/,
  speedButton: { role: 'button', name: /Tốc độ đọc/ },
  formatButton: { role: 'button', name: 'MP3', exact: true },
  createButton: { role: 'button', name: 'Tạo audio', exact: true },
  // Floating preview button: appears only after text is selected,
  // position follows the selection. Exact text distinguishes it from
  // per-voice sample buttons ("Nghe thử <voice name>").
  previewButton: { role: 'button', name: 'Nghe thử', exact: true },
  previewLoadingText: 'Đang tạo bản nghe thử…',
  // Voice picker popover
  voiceSearch: { role: 'textbox', name: 'Tìm giọng đọc theo tên' },
  voiceUseButton: { role: 'button', name: 'Sử dụng', exact: true },
  // History panel
  historyHeadingPattern: /Lịch sử · (\d+) audio/,
  historySearch: { role: 'textbox', name: 'Tìm kiếm', exact: true },
  downloadButton: { role: 'button', name: 'Tải xuống', exact: true },
  // Hazards to dismiss / stop on
  onboardingDismiss: { role: 'button', name: 'Đã hiểu', exact: true },
};
