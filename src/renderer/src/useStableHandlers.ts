import { useMemo, useRef } from 'react'

type Handler = (...args: never[]) => unknown

/**
 * 返回引用稳定的处理器集合：组件只在首次渲染创建对象，
 * 每次调用都转发到最新一次渲染传入的闭包。
 * 与 React.memo 搭配，避免父组件因草稿键入重渲染时把回调身份变化传给重子面板。
 */
export function useStableHandlers<T extends Record<string, Handler>>(handlers: T): T {
  const latestRef = useRef(handlers)
  latestRef.current = handlers
  return useMemo(() => {
    const stable: Record<string, Handler> = {}
    for (const key of Object.keys(handlers)) {
      stable[key] = (...args: never[]) => {
        const current = latestRef.current[key]
        return typeof current === 'function' ? current(...args) : undefined
      }
    }
    return stable as unknown as T
  }, [])
}
