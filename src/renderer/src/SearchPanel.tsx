import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import dayjs from 'dayjs'
import { anchorTime } from '../../shared/derive'
import { dayKey } from '../../shared/time'
import type { Todo } from '../../shared/todo'
import { ChevronRightIcon, CloseIcon, SearchIcon } from './icons'

type SearchStatus = 'idle' | 'loading' | 'ready' | 'error'

interface SearchPanelProps {
  onClose(): void
  onPick(day: string | null): void
}

export default function SearchPanel({ onClose, onPick }: SearchPanelProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Todo[]>([])
  const [status, setStatus] = useState<SearchStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const requestRef = useRef(0)
  const keywordRef = useRef('')
  const keyword = query.trim()

  const run = useCallback(async (target: string): Promise<void> => {
    const request = ++requestRef.current
    try {
      const payload = await window.api.searchTodos(target)
      if (request !== requestRef.current || keywordRef.current !== target) return
      setResults(payload.todos)
      setStatus('ready')
      setError(null)
    } catch (err) {
      if (request !== requestRef.current) return
      setStatus('error')
      setError(err instanceof Error ? err.message : '搜索失败，请重试')
    }
  }, [])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    keywordRef.current = keyword
    if (!keyword) {
      requestRef.current += 1
      setResults([])
      setStatus('idle')
      setError(null)
      return
    }
    setResults([])
    setStatus('loading')
    const timer = setTimeout(() => {
      void run(keyword)
    }, 180)
    return () => clearTimeout(timer)
  }, [keyword, run])

  useEffect(() => {
    return window.api.onTodosChanged(() => {
      if (keywordRef.current) void run(keywordRef.current)
    })
  }, [run])

  return (
    <div className="search-panel">
      <div className="search-field">
        <SearchIcon />
        <input
          ref={inputRef}
          type="search"
          value={query}
          placeholder="搜索待办名称或描述"
          aria-label="搜索待办"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation()
              onClose()
            }
          }}
        />
        {query && (
          <button
            type="button"
            className="search-field__clear"
            aria-label="清除搜索"
            title="清除"
            onClick={() => setQuery('')}
          >
            <CloseIcon />
          </button>
        )}
        <button type="button" className="search-close" onClick={onClose}>
          取消
        </button>
      </div>

      {keyword !== '' && (
        <p className="search-count">
          {status === 'loading' && '正在搜索…'}
          {status === 'error' && (error ?? '搜索失败')}
          {status === 'ready' && `${results.length} 个结果`}
        </p>
      )}

      <div className="search-results">
        {keyword === '' ? (
          <p className="search-hint">输入关键词搜索全部待办</p>
        ) : status === 'ready' && results.length === 0 ? (
          <div className="search-empty">
            <p>没有找到相关待办</p>
            <p>换个关键词试试</p>
          </div>
        ) : (
          results.map((todo) => {
            const anchor = anchorTime(todo)
            const day = anchor === null ? null : dayKey(anchor)
            return (
              <button
                key={todo.id}
                type="button"
                className="search-result"
                onClick={() => onPick(day)}
              >
                <span className="search-result__date">{day ? dayjs(day).format('M月D日') : '收集箱'}</span>
                <span className="search-result__body">
                  <span className="search-result__title">{highlightMatch(todo.title, keyword)}</span>
                  {todo.description && (
                    <span className="search-result__desc">
                      {highlightMatch(todo.description, keyword)}
                    </span>
                  )}
                </span>
                <span className="search-result__arrow">
                  <ChevronRightIcon />
                </span>
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}

function highlightMatch(text: string, keyword: string): ReactNode {
  if (!keyword) return text
  const lowerText = text.toLowerCase()
  const lowerKeyword = keyword.toLowerCase()
  if (!lowerKeyword) return text
  const parts: ReactNode[] = []
  let cursor = 0
  let match = lowerText.indexOf(lowerKeyword, cursor)
  let key = 0
  while (match !== -1) {
    if (match > cursor) parts.push(text.slice(cursor, match))
    parts.push(
      <mark key={key} className="search-result__mark">
        {text.slice(match, match + keyword.length)}
      </mark>
    )
    key += 1
    cursor = match + keyword.length
    match = lowerText.indexOf(lowerKeyword, cursor)
  }
  if (cursor < text.length) parts.push(text.slice(cursor))
  return parts
}