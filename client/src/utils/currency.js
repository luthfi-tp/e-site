const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2,
});

export const formatINR = (value) => inrFormatter.format(Number(value) || 0);
