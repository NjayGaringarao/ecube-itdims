export function fitStickerText(root: ParentNode) {
  const range = document.createRange();

  for (const text of root.querySelectorAll<HTMLElement>("[data-min-font-mm]")) {
    text.style.removeProperty("--sticker-fit-size");
    const { fontSize, paddingLeft, paddingRight } = getComputedStyle(text);
    const availableWidth =
      text.getBoundingClientRect().width - parseFloat(paddingLeft) - parseFloat(paddingRight);
    range.selectNodeContents(text);
    const textWidth = range.getBoundingClientRect().width;
    if (availableWidth <= 0 || textWidth <= availableWidth) continue;

    const minimumSize = Number(text.dataset.minFontMm) * (96 / 25.4);
    const fittedSize = parseFloat(fontSize) * ((availableWidth - 0.25) / textWidth);
    text.style.setProperty(
      "--sticker-fit-size",
      `${Math.max(minimumSize, fittedSize)}px`,
    );
  }
}
