export type CsvCell = string | number | boolean | null | undefined

function escapeCsvCell(value: CsvCell): string {
  if (value === null || value === undefined) return ''
  let str = String(value)
  // Chống CSV Formula Injection khi mở bằng Excel
  if (/^[=+\-@\t\r]/.test(str) && !/^-\d+(\.\d+)?$/.test(str)) {
    str = `'${str}`
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: CsvCell[][],
  summaryRows?: [string, CsvCell][]
): void {
  const lines: string[] = []

  if (summaryRows && summaryRows.length > 0) {
    lines.push(['Chi so', 'Gia tri'].map(escapeCsvCell).join(','))
    for (const [k, v] of summaryRows) {
      lines.push([k, v].map(escapeCsvCell).join(','))
    }
    lines.push('')
  }

  lines.push(headers.map(escapeCsvCell).join(','))
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','))
  }

  const csv = lines.join('\r\n')
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
