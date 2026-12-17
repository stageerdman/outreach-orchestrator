// Renders WhatsApp login QR strings. The qrcode library is loaded lazily so
// the package (and its tests) load without it.
async function qrcode() {
  return (await import('qrcode')).default;
}

// A PNG data URL: an <img> src for apps, an image block for MCP clients.
export async function qrDataUrl(text) {
  return (await qrcode()).toDataURL(text, { margin: 2, width: 320 });
}

// Block characters for a terminal.
export async function qrTerminal(text) {
  return (await qrcode()).toString(text, { type: 'terminal', small: true });
}
