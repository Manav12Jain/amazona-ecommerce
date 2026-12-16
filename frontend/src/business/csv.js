export const columns = ['name', 'image', 'category', 'brand', 'description', 'price', 'stock', 'discount', 'cost'];

export function parseProducts(text) {
  const records = [];
  let row = [];
  let value = '';
  let quoted = false;
  let closed = false;
  const input = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n') + '\n';
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char !== '"') value += char;
      else if (input[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (char === ',' || char === '\n') {
      row.push(value.trim());
      value = '';
      closed = false;
      if (char === '\n') {
        if (row.some(Boolean)) records.push(row);
        row = [];
      }
    } else if (closed || (char === '"' && value)) {
      throw new Error('Invalid quotation in row ' + (records.length + 1));
    } else if (char === '"') quoted = true;
    else value += char;
  }
  if (quoted) throw new Error('Unclosed quotation in CSV.');
  if (records.shift()?.join(',').toLowerCase() !== columns.join(',')) {
    throw new Error('Use the column names and order from the CSV template.');
  }
  if (!records.length || records.length > 100) throw new Error('Include 1 to 100 products.');
  return records.map((fields, i) => {
    if (fields.length !== columns.length) throw new Error('Check columns in row ' + (i + 2));
    return Object.fromEntries(columns.map((column, j) => [column, fields[j]]));
  });
}
