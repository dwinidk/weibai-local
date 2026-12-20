const DOC_URL_PREFIX = 'weibai-ext://doc/'

function encodeRelativePath(relativePath: string): string {
  return relativePath
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/')
}

function decodeRelativePath(encoded: string): string | null {
  try {
    return encoded
      .split('/')
      .map((part) => decodeURIComponent(part))
      .join('/')
  } catch {
    return null
  }
}

/** Markdown 链接里已经写好的百分号编码先还原，避免二次编码。 */
function decodeMarkdownPath(value: string): string {
  try {
    return value
      .split('/')
      .map((part) => decodeURIComponent(part))
      .join('/')
  } catch {
    return value
  }
}

/** 写回 Markdown 时只转义会破坏链接语法的字符，保留中文等可读字符。 */
export function encodeMarkdownDestination(value: string): string {
  return value
    .split('/')
    .map((part) =>
      part
        .replace(/%/g, '%25')
        .replace(/ /g, '%20')
        .replace(/\(/g, '%28')
        .replace(/\)/g, '%29')
        .replace(/</g, '%3C')
        .replace(/>/g, '%3E')
        .replace(/"/g, '%22')
        .replace(/#/g, '%23')
        .replace(/\?/g, '%3F')
    )
    .join('/')
}

/** 将文档目录内的相对图片路径转换为只读的 weibai-ext 协议地址。 */
export function externalDocAssetUrl(docId: string, relativePath: string): string {
  const normalized = relativePath.replace(/\\/g, '/').replace(/^\.\//, '')
  return `${DOC_URL_PREFIX}${encodeURIComponent(docId)}/${encodeRelativePath(normalized)}`
}

/**
 * 打开外部文档时：把正文里的相对 Markdown 图片改写成 weibai-ext:// 地址，
 * 让编辑器能显示原文件旁边的图片；远程图片、data URL、绝对路径保持原样。
 */
export function toExternalEditorMarkdown(markdown: string, docId: string): string {
  return markdown.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(\s+"[^"]*")?\)/g,
    (match, alt: string, dest: string, titlePart = '') => {
      if (/^[a-z][a-z0-9+.-]*:/i.test(dest)) return match
      if (dest.startsWith('#') || dest.startsWith('/') || dest.startsWith('\\')) return match
      const decoded = decodeMarkdownPath(dest).replace(/\\/g, '/').replace(/^\.\//, '')
      const rawSegments = decoded.split('/')
      if (rawSegments.includes('..')) return match
      const segments = rawSegments.filter((part) => part !== '' && part !== '.')
      if (segments.length === 0) return match
      return `![${alt}](${externalDocAssetUrl(docId, segments.join('/'))}${titlePart})`
    }
  )
}

/** 保存外部文档时：把 weibai-ext:// 地址还原为相对原文件所在目录的路径。 */
export function fromExternalEditorMarkdown(markdown: string, docId: string): string {
  const prefix = `${DOC_URL_PREFIX}${encodeURIComponent(docId)}/`
  return markdown.replace(
    /!\[([^\]]*)\]\((weibai-ext:\/\/doc\/[^)\s]+)(\s+"[^"]*")?\)/g,
    (match, alt: string, url: string, titlePart = '') => {
      if (!url.startsWith(prefix)) return match
      const decoded = decodeRelativePath(url.slice(prefix.length))
      if (!decoded) return match
      return `![${alt}](./${encodeMarkdownDestination(decoded)}${titlePart})`
    }
  )
}
