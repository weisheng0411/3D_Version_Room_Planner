/** Prices are in Malaysian ringgit: "RM 1,250" or "RM 1,250.50". */
export function formatMoney(amount: number): string {
    return `RM ${amount.toLocaleString('en-MY', {
        minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
        maximumFractionDigits: 2,
    })}`;
}

/** Metres to a short "160 × 45 × 80 cm" footprint label. */
export function formatSize(
    length: number,
    width: number,
    height: number,
): string {
    const cm = (metres: number) => Math.round(metres * 100);

    return `${cm(length)} × ${cm(width)} × ${cm(height)} cm`;
}
