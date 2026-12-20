// Escapes text for use inside an XML attribute (the TwiML welcome greeting).

export function escapeXml(text) {
  return text.split("&").join("&amp;").split("<").join("&lt;").split(">").join("&gt;").split('"').join("&quot;");
}
