import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dayjs from 'dayjs'
import type {
  ExternalDocRecord,
  MarkdownDefaultState,
  NoteFolderNode,
  NoteRecord,
  NoteTrashItem,
  NotesManagerRequest
} from '../../shared/notes'
import {
  fromExternalEditorMarkdown,
  toExternalEditorMarkdown
} from '../../shared/external-links'
import {
  BrandMark,
  CloseIcon,
  FocusLayoutIcon,
  MaximizeIcon,
  MinimizeIcon,
  PlusIcon,
  RestoreIcon,
  SearchIcon,
  TrashIcon
} from './icons'
import { useNotes } from './useNotes'

const NoteEditor = lazy(() => import('./NoteEditor'))

const ALL_FOLDERS = '__all__'
const ROOT_FOLDER = '__root__'
const AUTOSAVE_DELAY = 700
const FOCUS_PREF_KEY = 'weibai.notes.focusWriting'
const OUTLINE_LINE = 84

type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'conflict' | 'error'
type ListMode = 'notes' | 'trash'

interface FlatFolder {
  path: string
  name: string
  depth: number
}

interface OutlineItem {
  id: string
  level: 1 | 2 | 3
  text: string
  el: HTMLElement
}

function readFocusPref(): boolean {
  try {
    return window.localStorage.getItem(FOCUS_PREF_KEY) === '1'
  } catch {
    return false
  }
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default function NotesManager({
  initialRequest = null
}: {
  initialRequest?: NotesManagerRequest | null
}) {
  const { data, loading, error, refresh } = useNotes(true)
  const [mode, setMode] = useState<ListMode>('notes')
  const [folderFilter, setFolderFilter] = useState(ALL_FOLDERS)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<NoteRecord | null>(null)
  const [externalDoc, setExternalDoc] = useState<ExternalDocRecord | null>(null)
  const [externalChanged, setExternalChanged] = useState(false)
  const [mdDefault, setMdDefault] = useState<MarkdownDefaultState | null>(null)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftContent, setDraftContent] = useState('')
  const [dirty, setDirty] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [saveError, setSaveError] = useState('')
  const [trash, setTrash] = useState<NoteTrashItem[]>([])
  const [folderDraftOpen, setFolderDraftOpen] = useState(false)
  const [folderDraft, setFolderDraft] = useState('')
  const [editorEpoch, setEditorEpoch] = useState(0)
  const [editorReadyEpoch, setEditorReadyEpoch] = useState(0)
  const [vaultError, setVaultError] = useState('')
  const [toast, setToast] = useState('')
  const [windowMaximized, setWindowMaximized] = useState(false)

  const selectedRef = useRef<NoteRecord | null>(null)
  const externalRef = useRef<ExternalDocRecord | null>(null)
  const titleRef = useRef('')
  const contentRef = useRef('')
  const dirtyRef = useRef(false)
  const baseUpdatedAtRef = useRef(0)
  const saveChainRef = useRef<Promise<unknown>>(Promise.resolve())
  const handledInitialRef = useRef(false)
  const focusTitleRef = useRef(false)
  const requestHandlerRef = useRef<(request: NotesManagerRequest) => void>(() => undefined)
  const titleInputRef = useRef<HTMLInputElement | null>(null)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mainRef = useRef<HTMLElement | null>(null)
  const outlineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const scrollAnimRef = useRef<number | null>(null)

  const [focusMode, setFocusMode] = useState(readFocusPref)
  const [outline, setOutline] = useState<OutlineItem[]>([])
  const [activeHeading, setActiveHeading] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const focusModeRef = useRef(focusMode)
  focusModeRef.current = focusMode

  const notes = data?.notes ?? []
  const folders = data?.folders ?? []
  const flatFolders = useMemo(() => flattenFolders(folders), [folders])

  const filteredNotes = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return notes.filter((note) => {
      if (folderFilter === ROOT_FOLDER) {
        if (note.folder !== '') return false
      } else if (folderFilter !== ALL_FOLDERS) {
        if (!(note.folder === folderFilter || note.folder.startsWith(`${folderFilter}/`))) {
          return false
        }
      }
      if (!keyword) return true
      return `${note.title}\n${note.excerpt}\n${note.folder}`.toLowerCase().includes(keyword)
    })
  }, [folderFilter, notes, query])

  function showToast(message: string): void {
    setToast(message)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(''), 2600)
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  useEffect(() => {
    let active = true
    void window.api
      .getNotesWindowState()
      .then((state) => {
        if (active) setWindowMaximized(state.maximized)
      })
      .catch(() => undefined)
    const offState = window.api.onNotesWindowState((state) => {
      setWindowMaximized(state.maximized)
    })
    return () => {
      active = false
      offState()
    }
  }, [])

  useEffect(() => {
    let active = true
    const refreshDefaultState = (): void => {
      void window.api
        .getMarkdownDefaultState()
        .then((state) => {
          if (active) setMdDefault(state)
        })
        .catch(() => undefined)
    }
    const onVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') refreshDefaultState()
    }
    refreshDefaultState()
    // 用户会从系统「默认应用」设置返回未白，回到窗口时重新读取一次真实状态。
    window.addEventListener('focus', refreshDefaultState)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      active = false
      window.removeEventListener('focus', refreshDefaultState)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  useEffect(() => {
    return window.api.onExternalDocChanged((event) => {
      const current = externalRef.current
      if (!current || current.id !== event.id) return
      if (Math.abs(event.updatedAt - baseUpdatedAtRef.current) <= 0.5) return
      setExternalChanged(true)
    })
  }, [])

  useEffect(() => {
    document.title = '未白 — 笔记'
    const first = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => window.api.notifyShellLayoutReady())
    })
    void window.api
      .getPrefs()
      .then((prefs) => {
        document.documentElement.dataset.skin = prefs.skin
      })
      .catch(() => undefined)
    return () => window.cancelAnimationFrame(first)
  }, [])

  function applySelected(
    note: NoteRecord | null,
    bumpEditor: boolean,
    external: ExternalDocRecord | null = null
  ): void {
    externalRef.current = external
    setExternalDoc(external)
    setExternalChanged(false)
    selectedRef.current = note
    setSelected(note)
    if (!note) {
      titleRef.current = ''
      contentRef.current = ''
      setDraftTitle('')
      setDraftContent('')
      dirtyRef.current = false
      setDirty(false)
      setSaveState('idle')
      setSaveError('')
      return
    }
    titleRef.current = note.title
    contentRef.current = note.content
    baseUpdatedAtRef.current = note.updatedAt
    setDraftTitle(note.title)
    setDraftContent(note.content)
    dirtyRef.current = false
    setDirty(false)
    setSaveState('saved')
    setSaveError('')
    if (bumpEditor) setEditorEpoch((value) => value + 1)
  }

  function markDirty(nextTitle: string, nextContent: string): void {
    titleRef.current = nextTitle
    contentRef.current = nextContent
    setDraftTitle(nextTitle)
    setDraftContent(nextContent)
    if (!dirtyRef.current) {
      dirtyRef.current = true
      setDirty(true)
    }
    setSaveState('dirty')
  }

  async function performSave(): Promise<boolean> {
    const current = selectedRef.current
    if (!current || !dirtyRef.current) return true
    const external = externalRef.current
    const title = titleRef.current
    const content = contentRef.current
    if (external ? content === current.content : title === current.title && content === current.content) {
      dirtyRef.current = false
      setDirty(false)
      setSaveState('saved')
      return true
    }
    setSaveState('saving')
    setSaveError('')
    try {
      if (external) {
        const updated = await window.api.saveExternalDoc({
          id: external.id,
          content,
          baseUpdatedAt: baseUpdatedAtRef.current
        })
        baseUpdatedAtRef.current = updated.updatedAt
        externalRef.current = updated
        setExternalDoc(updated)
        setExternalChanged(false)
        titleRef.current = updated.title
        setDraftTitle(updated.title)
        const next = externalToNoteRecord(updated)
        selectedRef.current = next
        setSelected((prev) => (prev && prev.id === updated.id ? next : prev))
        if (contentRef.current === content) {
          dirtyRef.current = false
          setDirty(false)
          setSaveState('saved')
        } else {
          setSaveState('dirty')
        }
        return true
      }
      const updated = await window.api.updateNote({
        id: current.id,
        title,
        content,
        baseUpdatedAt: baseUpdatedAtRef.current
      })
      baseUpdatedAtRef.current = updated.updatedAt
      selectedRef.current = updated
      setSelected((prev) => (prev && prev.id === updated.id ? updated : prev))
      if (titleRef.current === title && contentRef.current === content) {
        dirtyRef.current = false
        setDirty(false)
        setSaveState('saved')
      } else {
        setSaveState('dirty')
      }
      void refresh()
      return true
    } catch (err) {
      const message = err instanceof Error ? err.message : '保存失败'
      setSaveError(message)
      setSaveState(message.includes('外部修改') ? 'conflict' : 'error')
      return false
    }
  }

  function saveNow(): Promise<boolean> {
    const run = saveChainRef.current
      .then(() => performSave())
      .catch((err: unknown) => {
        setSaveError(err instanceof Error ? err.message : '保存失败')
        setSaveState('error')
        return false
      })
    saveChainRef.current = run
    return run
  }

  async function settleBeforeLeave(): Promise<boolean> {
    const saved = await saveNow()
    if (!saved || dirtyRef.current) {
      showToast('当前笔记尚未保存，请先处理保存问题')
      return false
    }
    return true
  }

  async function selectNote(id: string): Promise<void> {
    if (selectedRef.current?.id === id && mode === 'notes') return
    if (!(await settleBeforeLeave())) return
    try {
      const note = await window.api.getNote(id)
      if (!note) {
        showToast('笔记不存在或已被删除')
        void refresh()
        return
      }
      setMode('notes')
      applySelected(note, true)
    } catch (err) {
      showToast(err instanceof Error ? err.message : '读取笔记失败')
    }
  }

  async function openExternalDoc(docId: string): Promise<void> {
    if (!(await settleBeforeLeave())) return
    try {
      const doc = await window.api.getExternalDoc(docId)
      if (!doc) {
        showToast('外部文档不可用或已被移动')
        return
      }
      setMode('notes')
      applySelected(externalToNoteRecord(doc), true, doc)
    } catch (err) {
      showToast(err instanceof Error ? err.message : '读取外部文档失败')
    }
  }

  async function createNote(): Promise<void> {
    if (!(await settleBeforeLeave())) return
    const target =
      folderFilter === ROOT_FOLDER
        ? ''
        : folderFilter !== ALL_FOLDERS
          ? folderFilter
          : '未分类'
    try {
      const note = await window.api.createNote({
        title: '未命名笔记',
        content: '',
        folder: target
      })
      setMode('notes')
      if (
        folderFilter !== ALL_FOLDERS &&
        folderFilter !== ROOT_FOLDER &&
        !(note.folder === folderFilter || note.folder.startsWith(`${folderFilter}/`))
      ) {
        setFolderFilter(ALL_FOLDERS)
      }
      applySelected(note, true)
      focusTitleRef.current = true
      void refresh()
    } catch (err) {
      showToast(err instanceof Error ? err.message : '新建笔记失败')
    }
  }

  async function deleteSelected(): Promise<void> {
    if (externalRef.current) return
    await saveNow()
    const current = selectedRef.current
    if (!current) return
    if (!window.confirm(`把《${current.title}》移到回收站？`)) return
    try {
      const deleted = await window.api.deleteNote(current.id)
      if (!deleted) {
        showToast('笔记已不存在')
        void refresh()
        return
      }
      applySelected(null, false)
      void refresh()
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除笔记失败')
    }
  }

  async function moveSelected(folder: string): Promise<void> {
    if (externalRef.current) return
    if (!(await settleBeforeLeave())) return
    const current = selectedRef.current
    if (!current || folder === current.folder) return
    try {
      const updated = await window.api.moveNote(current.id, folder)
      baseUpdatedAtRef.current = updated.updatedAt
      selectedRef.current = updated
      setSelected(updated)
      void refresh()
    } catch (err) {
      showToast(err instanceof Error ? err.message : '移动笔记失败')
    }
  }

  async function createFolder(): Promise<void> {
    const folder = folderDraft
      .trim()
      .replace(/\\/g, '/')
      .replace(/^\/+|\/+$/g, '')
      .split('/')
      .filter((part) => part && part !== '.')
      .join('/')
    if (!folder) {
      setFolderDraftOpen(false)
      return
    }
    try {
      await window.api.createNoteFolder(folder)
      setFolderDraft('')
      setFolderDraftOpen(false)
      setFolderFilter(folder)
      void refresh()
    } catch (err) {
      showToast(err instanceof Error ? err.message : '新建文件夹失败')
    }
  }

  async function changeVault(): Promise<void> {
    if (externalRef.current) {
      showToast('外部文档打开时不能切换笔记库')
      return
    }
    if (!(await settleBeforeLeave())) return
    try {
      const next = await window.api.chooseNoteVault()
      if (!next) return
      setVaultError(next.error ?? '')
      if (!next.error) {
        applySelected(null, false)
        setFolderFilter(ALL_FOLDERS)
        void refresh()
      }
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : '更改笔记位置失败')
    }
  }

  async function loadTrash(): Promise<void> {
    try {
      setTrash(await window.api.listNoteTrash())
    } catch (err) {
      showToast(err instanceof Error ? err.message : '读取回收站失败')
    }
  }

  async function openTrash(): Promise<void> {
    if (!(await settleBeforeLeave())) return
    applySelected(null, false)
    setMode('trash')
    await loadTrash()
  }

  async function restoreTrash(id: string): Promise<void> {
    try {
      await window.api.restoreNote(id)
      await loadTrash()
      void refresh()
    } catch (err) {
      showToast(err instanceof Error ? err.message : '恢复笔记失败')
    }
  }

  async function purgeTrash(item: NoteTrashItem): Promise<void> {
    if (!window.confirm(`彻底删除《${item.title}》？此操作不可撤销。`)) return
    try {
      await window.api.purgeNote(item.id)
      await loadTrash()
    } catch (err) {
      showToast(err instanceof Error ? err.message : '彻底删除失败')
    }
  }

  async function reloadSelected(): Promise<void> {
    const external = externalRef.current
    if (external) {
      try {
        const doc = await window.api.getExternalDoc(external.id)
        if (!doc) {
          showToast('外部文件已不存在')
          return
        }
        applySelected(externalToNoteRecord(doc), true, doc)
      } catch (err) {
        showToast(err instanceof Error ? err.message : '重新加载外部文档失败')
      }
      return
    }
    const current = selectedRef.current
    if (!current) return
    try {
      const note = await window.api.getNote(current.id)
      if (!note) {
        applySelected(null, false)
        showToast('笔记已不存在')
        return
      }
      applySelected(note, true)
    } catch (err) {
      showToast(err instanceof Error ? err.message : '重新加载笔记失败')
    }
  }

  async function importExternalToVault(): Promise<void> {
    const external = externalRef.current
    if (!external) return
    const title = (titleRef.current || external.title || '未命名文档').replace(/\s+/g, ' ').trim()
    try {
      const note = await window.api.createNote({
        title: `${title}（来自外部文件）`,
        content: contentRef.current,
        folder: '未分类'
      })
      applySelected(note, true)
      void refresh()
      showToast('已导入到笔记库，原文件仍保留')
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导入笔记库失败')
    }
  }

  async function saveCopy(): Promise<void> {
    if (externalRef.current) {
      await importExternalToVault()
      return
    }
    const current = selectedRef.current
    if (!current) return
    const title = titleRef.current.trim() || '未命名笔记'
    try {
      const copy = await window.api.createNote({
        title: `${title}（副本）`,
        content: contentRef.current,
        folder: current.folder,
        copyAssetsFrom: current.id
      })
      applySelected(copy, true)
      void refresh()
      showToast('已另存为副本')
    } catch (err) {
      showToast(err instanceof Error ? err.message : '另存副本失败')
    }
  }

  async function closeWindow(): Promise<void> {
    const saved = await saveNow()
    if (!saved || dirtyRef.current) {
      const discard = window.confirm('当前笔记尚未保存。仍要关闭并放弃更改吗？')
      if (!discard) return
    }
    window.api.closeNotesManager()
  }

  async function toggleWindowMaximize(): Promise<void> {
    try {
      const state = await window.api.toggleMaximizeNotesWindow()
      setWindowMaximized(state.maximized)
    } catch {
      // 窗口已关闭或切换瞬间忽略，状态事件会继续同步。
    }
  }

  const handleEditorReady = useCallback(() => {
    setEditorReadyEpoch((value) => value + 1)
  }, [])

  const collectOutline = useCallback(() => {
    const surface = mainRef.current?.querySelector<HTMLElement>('.note-editor__surface')
    if (!surface) {
      setOutline([])
      return
    }
    const nodes = surface.querySelectorAll<HTMLElement>(
      '.note-editor__content h1, .note-editor__content h2, .note-editor__content h3'
    )
    const items: OutlineItem[] = []
    nodes.forEach((el) => {
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim()
      if (!text) return
      const level = Math.min(3, Number(el.tagName.charAt(1))) as 1 | 2 | 3
      items.push({ id: `outline-${items.length}`, level, text, el })
    })
    setOutline(items)
  }, [])

  const toggleFocusMode = useCallback(() => {
    const next = !focusModeRef.current
    if (next) collectOutline()
    focusModeRef.current = next
    setFocusMode(next)
    try {
      window.localStorage.setItem(FOCUS_PREF_KEY, next ? '1' : '0')
    } catch {
      // 隐私模式下 localStorage 可能不可写，专注模式仍可本次生效
    }
    setAnnouncement(
      next
        ? '已进入专注写作模式，笔记库和笔记列表已收起，文档目录已展开。'
        : '已退出专注写作模式，笔记库和笔记列表已恢复。'
    )
  }, [collectOutline])

  function scrollSurfaceTo(surface: HTMLElement, top: number): void {
    if (scrollAnimRef.current !== null) {
      cancelAnimationFrame(scrollAnimRef.current)
      scrollAnimRef.current = null
    }
    if (prefersReducedMotion()) {
      surface.scrollTop = top
      return
    }
    const start = surface.scrollTop
    const delta = top - start
    if (Math.abs(delta) < 1) return
    const startedAt = performance.now()
    const duration = 220
    const step = (now: number): void => {
      const progress = Math.min(1, (now - startedAt) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      surface.scrollTop = start + delta * eased
      scrollAnimRef.current = progress < 1 ? requestAnimationFrame(step) : null
    }
    scrollAnimRef.current = requestAnimationFrame(step)
  }

  function handleOutlineSelect(item: OutlineItem): void {
    const surface = mainRef.current?.querySelector<HTMLElement>('.note-editor__surface')
    if (!surface) return
    const offset =
      item.el.getBoundingClientRect().top -
      surface.getBoundingClientRect().top +
      surface.scrollTop -
      24
    const max = surface.scrollHeight - surface.clientHeight
    setActiveHeading(item.id)
    scrollSurfaceTo(surface, Math.max(0, Math.min(offset, max)))
    item.el.classList.remove('is-outline-target')
    // 重新触发定位反馈动画：先清空样式再读取布局
    void item.el.offsetWidth
    item.el.classList.add('is-outline-target')
    window.setTimeout(() => item.el.classList.remove('is-outline-target'), 700)
  }

  useEffect(() => {
    if (!focusMode) {
      setOutline([])
      setActiveHeading('')
      return
    }
    if (outlineTimerRef.current) clearTimeout(outlineTimerRef.current)
    outlineTimerRef.current = setTimeout(() => collectOutline(), 150)
    return () => {
      if (outlineTimerRef.current) clearTimeout(outlineTimerRef.current)
    }
  }, [focusMode, draftContent, selected?.id, editorEpoch, editorReadyEpoch, collectOutline])

  useEffect(() => {
    if (!focusMode || !selected) return
    const timers = [setTimeout(collectOutline, 120), setTimeout(collectOutline, 500)]
    return () => timers.forEach((timer) => clearTimeout(timer))
  }, [focusMode, selected?.id, editorEpoch, editorReadyEpoch, collectOutline])

  useEffect(() => {
    if (!focusMode || outline.length === 0) return
    const surface = mainRef.current?.querySelector<HTMLElement>('.note-editor__surface')
    if (!surface) return
    let frame = 0
    const update = (): void => {
      frame = 0
      const surfaceTop = surface.getBoundingClientRect().top
      const atTop = surface.scrollTop <= 2
      const atBottom = surface.scrollTop + surface.clientHeight >= surface.scrollHeight - 2
      let current: OutlineItem | undefined
      if (atTop) {
        current = outline[0]
      } else {
        for (const item of outline) {
          if (item.el.getBoundingClientRect().top - surfaceTop <= OUTLINE_LINE) current = item
          else break
        }
        if (atBottom) current = outline[outline.length - 1] ?? current
        if (!current) current = outline[0]
      }
      const nextId = current?.id ?? ''
      setActiveHeading((prev) => (prev === nextId ? prev : nextId))
    }
    const onScroll = (): void => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    surface.addEventListener('scroll', onScroll, { passive: true })
    update()
    return () => {
      surface.removeEventListener('scroll', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [focusMode, outline, selected?.id])

  useEffect(() => {
    return () => {
      if (scrollAnimRef.current !== null) cancelAnimationFrame(scrollAnimRef.current)
    }
  }, [])

  useEffect(() => {
    if (!dirty || !selected) return
    const timer = setTimeout(() => {
      void saveNow()
    }, AUTOSAVE_DELAY)
    return () => clearTimeout(timer)
  }, [dirty, draftTitle, draftContent, selected])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.code === 'Backslash') {
        event.preventDefault()
        toggleFocusMode()
        return
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        void saveNow()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleFocusMode])

  useEffect(() => {
    if (!selected || !focusTitleRef.current) return
    focusTitleRef.current = false
    window.requestAnimationFrame(() => {
      titleInputRef.current?.focus()
      titleInputRef.current?.select()
    })
  }, [selected])

  useEffect(() => {
    if (handledInitialRef.current) return
    if (initialRequest?.externalDocId) {
      handledInitialRef.current = true
      void openExternalDoc(initialRequest.externalDocId)
    }
  }, [initialRequest])

  useEffect(() => {
    if (!data || handledInitialRef.current) return
    handledInitialRef.current = true
    if (initialRequest?.create) {
      void createNote()
    } else if (initialRequest?.noteId) {
      void selectNote(initialRequest.noteId)
    } else if (data.notes[0]) {
      void selectNote(data.notes[0].id)
    }
  }, [data])

  useEffect(() => {
    return window.api.onNotesManagerRequest((request) => {
      requestHandlerRef.current(request)
    })
  }, [])

  useEffect(() => {
    return window.api.onNotesManagerBeforeClose(() => {
      void closeWindow()
    })
  }, [])

  requestHandlerRef.current = (request) => {
    if (request.externalDocId) {
      void openExternalDoc(request.externalDocId)
    } else if (request.create) {
      void createNote()
    } else if (request.noteId) {
      void selectNote(request.noteId)
    }
  }

  useEffect(() => {
    if (!data || !selectedRef.current || dirtyRef.current) return
    if (externalRef.current) return
    if (!data.notes.some((note) => note.id === selectedRef.current?.id)) {
      applySelected(null, false)
    }
  }, [data])

  async function registerAsDefaultMarkdown(): Promise<void> {
    try {
      const result = await window.api.registerMarkdownAssociation()
      setMdDefault(result.state)
      if (result.state.status === 'default') {
        showToast('未白已是 .md 的默认打开方式')
      } else if (result.settingsOpened) {
        showToast('已注册。请在打开的「默认应用」里把 .md 选为未白')
      } else {
        showToast(result.state.message)
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '设置默认打开方式失败')
    }
  }

  const currentFolderLabel =
    folderFilter === ALL_FOLDERS
      ? '全部笔记'
      : folderFilter === ROOT_FOLDER
        ? '根目录'
        : folderFilter
  const saveText =
    saveState === 'saving'
      ? '正在保存…'
      : saveState === 'saved'
        ? '已保存'
        : saveState === 'dirty'
          ? '未保存'
          : saveState === 'conflict'
            ? '有冲突'
            : saveState === 'error'
              ? '保存失败'
              : ''
  const characterCount = draftContent.replace(/\s/g, '').length
  const markdownDefaultText =
    mdDefault === null
      ? '检查中…'
      : mdDefault.status === 'default'
        ? '未白（已是默认）'
        : mdDefault.status === 'registered'
          ? '未白（去系统设置选择）'
          : mdDefault.status === 'not-registered'
            ? '未白（点击注册）'
            : mdDefault.message

  return (
    <div className={`notes-manager${focusMode ? ' is-focus' : ''}`}>
      <header className="nm-topbar">
        <div className="nm-brand">
          <BrandMark variant="notes" />
          <span className="nm-brand__name">未白</span>
          <span className="nm-brand__sep" aria-hidden="true">
            —
          </span>
          <span className="nm-brand__section">笔记</span>
        </div>
        <span className="nm-topbar__status" aria-live="polite">
          {externalDoc ? '外部文件 · 直接写回原文件' : '本地保存'} · {saveText || '就绪'}
        </span>
        <div className="nm-topbar__right">
          <button
            type="button"
            className={`nm-icon-btn nm-focus-btn${focusMode ? ' is-active' : ''}`}
            aria-pressed={focusMode}
            aria-label={focusMode ? '退出专注写作模式' : '进入专注写作模式'}
            aria-controls="note-workspace-layout note-outline"
            title={`${focusMode ? '退出专注' : '专注写作'}  ${/Mac/i.test(navigator.userAgent) ? '⌘\\' : 'Ctrl+\\'}`}
            onClick={toggleFocusMode}
          >
            <FocusLayoutIcon />
          </button>
          <div className="nm-window-controls" role="group" aria-label="窗口控制">
            <button
              type="button"
              className="nm-icon-btn nm-window-btn"
              aria-label="最小化窗口"
              title="最小化"
              onClick={() => window.api.minimizeNotesWindow()}
            >
              <MinimizeIcon />
            </button>
            <button
              type="button"
              className="nm-icon-btn nm-window-btn"
              aria-label={windowMaximized ? '还原窗口' : '最大化窗口'}
              title={windowMaximized ? '还原' : '最大化'}
              aria-pressed={windowMaximized}
              onClick={() => void toggleWindowMaximize()}
            >
              {windowMaximized ? <RestoreIcon /> : <MaximizeIcon />}
            </button>
            <button
              type="button"
              className="nm-icon-btn nm-window-btn nm-window-btn--close"
              aria-label="关闭窗口"
              title="关闭"
              onClick={() => void closeWindow()}
            >
              <CloseIcon />
            </button>
          </div>
        </div>
      </header>

      <div className="nm-body" id="note-workspace-layout">
        <aside className="nm-sidebar" aria-label="文件夹">
          <div className="nm-sidebar__head">
            <span>笔记库</span>
            <button
              type="button"
              className="nm-icon-btn"
              aria-label="新建文件夹"
              title="新建文件夹"
              onClick={() => setFolderDraftOpen((value) => !value)}
            >
              <PlusIcon />
            </button>
          </div>
          {folderDraftOpen && (
            <div className="nm-folder-create">
              <input
                type="text"
                value={folderDraft}
                autoFocus
                placeholder="文件夹名称，可用 / 分层"
                onChange={(event) => setFolderDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void createFolder()
                  if (event.key === 'Escape') setFolderDraftOpen(false)
                }}
              />
              <button type="button" onClick={() => void createFolder()}>
                创建
              </button>
            </div>
          )}
          <div className="nm-folder-list">
            <button
              type="button"
              className={`nm-folder${folderFilter === ALL_FOLDERS ? ' is-active' : ''}`}
              onClick={() => {
                setFolderFilter(ALL_FOLDERS)
                setMode('notes')
              }}
            >
              <span className="nm-folder__name">全部笔记</span>
              <span className="nm-folder__count">{notes.length}</span>
            </button>
            {notes.some((note) => note.folder === '') && (
              <button
                type="button"
                className={`nm-folder${folderFilter === ROOT_FOLDER ? ' is-active' : ''}`}
                onClick={() => {
                  setFolderFilter(ROOT_FOLDER)
                  setMode('notes')
                }}
              >
                <span className="nm-folder__name">根目录</span>
                <span className="nm-folder__count">
                  {notes.filter((note) => note.folder === '').length}
                </span>
              </button>
            )}
            <FolderTree
              nodes={folders}
              active={folderFilter}
              onSelect={(path) => {
                setFolderFilter(path)
                setMode('notes')
              }}
            />
          </div>
          <div className="nm-sidebar__foot">
            <button
              type="button"
              className={`nm-folder nm-folder--trash${mode === 'trash' ? ' is-active' : ''}`}
              onClick={() => void openTrash()}
            >
              <TrashIcon />
              <span className="nm-folder__name">回收站</span>
            </button>
            <button
              type="button"
              className="nm-vault"
              title={data?.vaultPath ?? ''}
              onClick={() => void changeVault()}
            >
              <span>笔记位置</span>
              <strong>{data?.vaultPath ?? '读取中…'}</strong>
            </button>
            <button
              type="button"
              className="nm-vault nm-default-app"
              title={mdDefault?.message ?? '把未白注册为 .md 的打开方式'}
              onClick={() => void registerAsDefaultMarkdown()}
            >
              <span>默认打开 .md</span>
              <strong>{markdownDefaultText}</strong>
            </button>
            {vaultError && <p className="nm-vault__error">{vaultError}</p>}
          </div>
        </aside>

        <section className="nm-list" aria-label={mode === 'trash' ? '回收站' : currentFolderLabel}>
          <div className="nm-list__head">
            <span className="nm-list__title">{mode === 'trash' ? '回收站' : currentFolderLabel}</span>
            {mode === 'notes' && (
              <button
                type="button"
                className="nm-new"
                onClick={() => void createNote()}
                title="新建笔记"
              >
                <PlusIcon />
                新建
              </button>
            )}
          </div>

          {mode === 'trash' ? (
            <div className="nm-list__scroll">
              {trash.length === 0 ? (
                <p className="nm-placeholder">回收站是空的</p>
              ) : (
                <ul className="nm-trash-list">
                  {trash.map((item) => (
                    <li key={item.file}>
                      <div className="nm-trash-item">
                        <span className="nm-trash-item__title">{item.title}</span>
                        <span className="nm-trash-item__meta">
                          {item.folder || '根目录'} · {formatTime(item.deletedAt)}
                        </span>
                        <span className="nm-trash-item__actions">
                          <button type="button" onClick={() => void restoreTrash(item.id)}>
                            恢复
                          </button>
                          <button type="button" onClick={() => void purgeTrash(item)}>
                            彻底删除
                          </button>
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <>
              <label className="nm-search">
                <SearchIcon />
                <input
                  type="search"
                  value={query}
                  placeholder="搜索笔记"
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <div className="nm-list__scroll">
                {error ? (
                  <p className="nm-placeholder">{error}</p>
                ) : loading && notes.length === 0 ? (
                  <p className="nm-placeholder">正在读取…</p>
                ) : filteredNotes.length === 0 ? (
                  <p className="nm-placeholder">
                    {notes.length === 0 ? '还没有笔记，点击“新建”开始。' : '没有匹配的笔记。'}
                  </p>
                ) : (
                  <ul className="nm-notes">
                    {filteredNotes.map((note) => (
                      <li key={note.id}>
                        <button
                          type="button"
                          className={`nm-note${selected?.id === note.id ? ' is-active' : ''}`}
                          onClick={() => void selectNote(note.id)}
                        >
                          <span className="nm-note__title">{note.title}</span>
                          <span className="nm-note__excerpt">{note.excerpt || '空白笔记'}</span>
                          <span className="nm-note__meta">
                            {note.thumbnailUrl && (
                              <img src={note.thumbnailUrl} alt="" loading="lazy" decoding="async" />
                            )}
                            <i>{note.folder || '根目录'}</i>
                            <span aria-hidden="true">·</span>
                            <time>{formatTime(note.updatedAt)}</time>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </section>

        <main
          className="nm-main"
          ref={mainRef}
          aria-label="笔记编辑"
          onBlurCapture={() => {
            if (dirtyRef.current) void saveNow()
          }}
        >
          {selected ? (
            <>
              <div className="nm-doc-head">
                <div className="nm-doc-head__inner">
                  <input
                    ref={titleInputRef}
                    className="nm-title"
                    value={draftTitle}
                    readOnly={Boolean(externalDoc)}
                    title={
                      externalDoc
                        ? '外部文档标题来自文件名、正文首个标题或 frontmatter'
                        : undefined
                    }
                    aria-label="笔记标题"
                    onChange={(event) => markDirty(event.target.value, contentRef.current)}
                    onBlur={() => void saveNow()}
                  />
                  <div className="nm-doc-meta">
                    <span>{saveText}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatTime(selected.updatedAt)}</span>
                    {!externalDoc && (
                      <>
                        <span aria-hidden="true">·</span>
                        <label className="nm-move">
                          <span>文件夹</span>
                          <select
                            value={selected.folder}
                            onChange={(event) => void moveSelected(event.target.value)}
                          >
                            <option value="">根目录</option>
                            {flatFolders.map((folder) => (
                              <option key={folder.path} value={folder.path}>
                                {`${'　'.repeat(folder.depth)}${folder.name}`}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="button"
                          className="nm-delete"
                          onClick={() => void deleteSelected()}
                        >
                          移到回收站
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {externalDoc && (
                <div className="nm-banner nm-banner--external" role="note">
                  <span className="nm-banner__path" title={externalDoc.path}>
                    外部文件 · {externalDoc.path} · 保存会直接写回原文件
                  </span>
                  <span className="nm-banner__actions">
                    <button type="button" onClick={() => void importExternalToVault()}>
                      导入到笔记库
                    </button>
                  </span>
                </div>
              )}

              {externalDoc && externalChanged && saveState !== 'conflict' && (
                <div className="nm-banner nm-banner--conflict" role="alert">
                  <span>外部文件已在未白之外被修改，当前编辑区尚未同步。</span>
                  <span className="nm-banner__actions">
                    <button type="button" onClick={() => void reloadSelected()}>
                      重新加载
                    </button>
                  </span>
                </div>
              )}

              {(saveState === 'conflict' || saveState === 'error') && (
                <div className={`nm-banner nm-banner--${saveState}`} role="alert">
                  <span>
                    {saveState === 'conflict'
                      ? externalDoc
                        ? '这份外部文档已在未白之外被修改，当前内容尚未保存。'
                        : '这篇笔记已在外部被修改，当前内容尚未保存。'
                      : saveError || '保存失败，请重试。'}
                  </span>
                  <span className="nm-banner__actions">
                    {saveState === 'conflict' && (
                      <button type="button" onClick={() => void reloadSelected()}>
                        重新加载
                      </button>
                    )}
                    <button type="button" onClick={() => void saveCopy()}>
                      {externalDoc ? '导入到笔记库' : '另存副本'}
                    </button>
                    {saveState === 'error' && (
                      <button type="button" onClick={() => void saveNow()}>
                        重试
                      </button>
                    )}
                  </span>
                </div>
              )}

              <Suspense fallback={<div className="note-editor note-editor--loading" aria-hidden="true" />}>
                <NoteEditor
                  noteId={selected.id}
                  syncToken={`${selected.id}:${editorEpoch}`}
                  initialMarkdown={
                    externalDoc
                      ? toExternalEditorMarkdown(selected.content, selected.id)
                      : toEditorMarkdown(selected.content, selected)
                  }
                  onChange={(markdown) => {
                    const current = selectedRef.current
                    if (!current) return
                    const external = externalRef.current
                    const stored = external
                      ? fromExternalEditorMarkdown(markdown, external.id)
                      : toStorageMarkdown(markdown, current)
                    markDirty(titleRef.current, stored)
                  }}
                  onError={(message) => showToast(message)}
                  onReady={handleEditorReady}
                />
              </Suspense>

              <footer className="nm-doc-foot">
                <div className="nm-doc-foot__inner">
                  <span>{characterCount} 字</span>
                  <span>{externalDoc ? externalDoc.path : selected.file}</span>
                </div>
              </footer>
            </>
          ) : (
            <div className="nm-empty">
              <p className="nm-empty__title">
                {mode === 'trash' ? '回收站' : '选择一篇笔记'}
              </p>
              <p className="nm-empty__hint">
                {mode === 'trash'
                  ? '在左侧列表中选择恢复或彻底删除。'
                  : '笔记以 Markdown 文件保存在本机，可直接用文本编辑器打开。'}
              </p>
              {mode === 'notes' && (
                <button type="button" className="nm-empty__action" onClick={() => void createNote()}>
                  <PlusIcon />
                  新建笔记
                </button>
              )}
            </div>
          )}
        </main>

        <aside className="nm-outline" id="note-outline" aria-hidden={!focusMode}>
          <div className="nm-outline__inner">
            <div className="nm-outline__head">
              <span>本文目录</span>
              {outline.length > 0 && (
                <span className="nm-outline__count">{outline.length}</span>
              )}
            </div>
            {outline.length === 0 ? (
              <div className="nm-outline__empty">
                <p className="nm-outline__empty-title">还没有目录</p>
                <p className="nm-outline__empty-hint">
                  添加标题后，
                  <br />
                  目录会自动出现在这里。
                </p>
              </div>
            ) : (
              <nav className="nm-outline__list" aria-label="本文目录">
                {outline.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`nm-outline__item is-h${item.level}${
                      activeHeading === item.id ? ' is-active' : ''
                    }`}
                    aria-current={activeHeading === item.id ? 'location' : undefined}
                    title={item.text}
                    tabIndex={focusMode ? 0 : -1}
                    onClick={() => handleOutlineSelect(item)}
                  >
                    {item.text}
                  </button>
                ))}
              </nav>
            )}
          </div>
        </aside>
      </div>

      <span className="nm-sr-only" role="status" aria-live="polite">
        {announcement}
      </span>

      {toast && (
        <div className="nm-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}

function FolderTree({
  nodes,
  active,
  onSelect,
  depth = 0
}: {
  nodes: NoteFolderNode[]
  active: string
  onSelect(path: string): void
  depth?: number
}) {
  if (nodes.length === 0) return null
  return (
    <ul className="nm-folder-tree">
      {nodes.map((node) => (
        <li key={node.path}>
          <button
            type="button"
            className={`nm-folder${active === node.path ? ' is-active' : ''}`}
            style={{ paddingLeft: `${10 + depth * 14}px` }}
            onClick={() => onSelect(node.path)}
          >
            <span className="nm-folder__name">{node.name}</span>
            <span className="nm-folder__count">{node.count}</span>
          </button>
          <FolderTree nodes={node.children} active={active} onSelect={onSelect} depth={depth + 1} />
        </li>
      ))}
    </ul>
  )
}

function flattenFolders(nodes: NoteFolderNode[], depth = 0): FlatFolder[] {
  const result: FlatFolder[] = []
  for (const node of nodes) {
    result.push({ path: node.path, name: node.name, depth })
    result.push(...flattenFolders(node.children, depth + 1))
  }
  return result
}

function formatTime(value: number): string {
  const date = dayjs(value)
  const now = dayjs()
  if (date.isSame(now, 'day')) return date.format('HH:mm')
  if (date.isSame(now.subtract(1, 'day'), 'day')) return `昨天 ${date.format('HH:mm')}`
  if (date.isSame(now, 'year')) return date.format('M月D日 HH:mm')
  return date.format('YYYY年M月D日')
}

function externalToNoteRecord(doc: ExternalDocRecord): NoteRecord {
  return {
    id: doc.id,
    title: doc.title,
    folder: '',
    file: doc.path,
    excerpt: '',
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    hasImage: false,
    thumbnailUrl: null,
    content: doc.content
  }
}
function toEditorMarkdown(markdown: string, note: NoteRecord): string {
  return markdown.replace(
    /!\[([^\]]*)\]\((\.\/[^)]*?\.assets\/([^)]+))\)/g,
    (_match, alt: string, _path: string, file: string) => {
      const encoded = file
        .split('/')
        .map((part) => encodeURIComponent(part))
        .join('/')
      return `![${alt}](weibai-note://note/${encodeURIComponent(note.id)}/${encoded})`
    }
  )
}

function toStorageMarkdown(markdown: string, note: NoteRecord): string {
  const file = note.file.split('/').pop() ?? `${note.id}.md`
  const base = file.replace(/\.md$/i, '')
  return markdown.replace(
    /!\[([^\]]*)\]\((weibai-note:\/\/note\/[^/]+\/([^)]+))\)/g,
    (_match, alt: string, _url: string, path: string) => {
      const decoded = path
        .split('/')
        .map((part) => {
          try {
            return decodeURIComponent(part)
          } catch {
            // 非法百分号编码按原样保留，不能让一次按键把整个保存流程打断。
            return part
          }
        })
        .join('/')
      return `![${alt}](./${base}.assets/${decoded})`
    }
  )
}
