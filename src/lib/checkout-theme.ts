import type { CSSProperties } from "react";

export function normalizeMerchantColor(value: string | undefined): string | undefined {
  if (!value || !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) return undefined;
  return value.length === 4 ? "#" + [...value.slice(1)].map((digit) => digit.repeat(2)).join("") : value;
}

export function merchantButtonStyle(color?: string): CSSProperties | undefined {
  const accent = normalizeMerchantColor(color);
  if (!accent) return undefined;

  const [red, green, blue] = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(accent.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return { backgroundColor: accent, color: luminance >= 0.179 ? "#000000" : "#FFFFFF" };
}
