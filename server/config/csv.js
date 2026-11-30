exports.parse = (text) => {
  if (typeof text !== 'string' || text.length > 1000000) throw new Error('CSV must be under 1 MB');
  const rows = []; let row = [], value = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') { if (quoted && text[i + 1] === '"') { value += '"'; i++; } else quoted = !quoted; }
    else if (c === ',' && !quoted) { row.push(value); value = ''; }
    else if ((c === '\n' || c === '\r') && !quoted) { if (c === '\r' && text[i + 1] === '\n') i++; row.push(value); if (row.some(Boolean)) rows.push(row); row = []; value = ''; }
    else value += c;
  }
  if (quoted) throw new Error('CSV has an unclosed quoted field');
  row.push(value); if (row.some(Boolean)) rows.push(row);
  const headers = rows.shift() || [];
  if (!headers.length || new Set(headers).size !== headers.length) throw new Error('CSV needs unique column names');
  return rows.map((r, i) => { if (r.length !== headers.length) throw new Error(`Row ${i + 2} has the wrong number of columns`); return Object.fromEntries(headers.map((h, n) => [h.trim(), r[n]])); });
};
exports.stringify = (rows, headers) => [headers, ...rows.map((r) => headers.map((h) => r[h] ?? ''))].map((row) => row.map((v) => `"${String(v).replace(/^[=+@\t\r-]/, "'$&").replace(/"/g, '""')}"`).join(',')).join('\r\n');
