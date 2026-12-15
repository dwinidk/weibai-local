import { useCallback, useEffect, useRef, useState } from 'react'
import dayjs from 'dayjs'
import { anchorTime } from '../../shared/derive'
import { dayKey } from '../../shared/time'
import type { Todo } from '../../shared/todo'
import { ChevronRightIcon, CloseIcon, SearchIcon } from './icons'

type SearchStatus = 'idle' | 'loading' | 'ready' | 'error'

interface SearchPanelProps {
  onClose(): void
  onPick(day: string): void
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
            const day = dayKey(anchorTime(todo))
            return (
              <button
                key={todo.id}
                type="button"
                className="search-result"
                onClick={() => onPick(day)}
              >
                <span className="search-result__date">{dayjs(day).format('M月D日')}</span>
                <span className="search-result__body">
                  <span className="search-result__title">{todo.title}</span>
                  {todo.description && (
                    <span className="search-result__desc">{todo.description}</span>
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