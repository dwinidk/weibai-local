export function formatProgress(done: number, total: number): string {
  const percent = total === 0 ? 0 : Math.round((done / total) * 100)
  return `${done}/${total} 完成 · ${percent}%`
}