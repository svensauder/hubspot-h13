// Anzeigeformate. Preise netto in Euro.

export const euro = (amount, decimals) => {
  const digits = decimals ?? (Number.isInteger(amount) ? 0 : 2);
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
};

export const percent = (rate) =>
  `${(rate * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;

export const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
