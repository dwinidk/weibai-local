const MARKDOWN_IMAGE = /!\[([^\]]*)\]\(([^)\s]+)([^)]*)\)/g

function isRelativeImageUrl(url: string): boolean {
  return !/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(url)
}

export interface NoteImageBridge {
  /** 将原始 Markdown 中的相对图片路径改写为可供浏览器加载的 DSH API 地址。 */
  readonly markdownForEditor: string
  /** 将编辑器产出的 Markdown 中的 API 图片地址还原为笔记中的相对路径。 */
  toOriginal(markdown: string): string
  /** 记录新上传图片的 API 地址与原始相对路径映射。 */
  addImage(apiUrl: string, relativeUrl: string): void
}

export function createNoteImageBridge(noteId: string, initialMarkdown: string): NoteImageBridge {
  const mappings = new Map<string, string>()
  const apiUrlFor = (file: string): string =>
    `/weibai-api/notes/${encodeURIComponent(noteId)}/assets/${encodeURIComponent(file)}`

  const markdownForEditor = initialMarkdown.replace(
    MARKDOWN_IMAGE,
    (whole, alt: string, url: string, tail: string) => {
      if (!isRelativeImageUrl(url)) return whole
      const file = url.split(/[\\/]/).pop() ?? ''
      if (!file) return whole
      const apiUrl = apiUrlFor(file)
      mappings.set(apiUrl, url)
      return `![${alt}](${apiUrl}${tail})`
    }
  )

  return {
    markdownForEditor,
    toOriginal(markdown: string): string {
      let result = markdown
      for (const [apiUrl, relativeUrl] of mappings) {
        result = result.split(apiUrl).join(relativeUrl)
      }
      return result
    },
    addImage(apiUrl: string, relativeUrl: string): void {
      mappings.set(apiUrl, relativeUrl)
    }
  }
}
