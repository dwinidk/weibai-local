import { useEffect, useState } from 'react'
import type { ImageViewerRequest } from '../../shared/api'
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from './icons'

export default function ImageViewer({ request }: { request: ImageViewerRequest }) {
  const total = request.images.length
  const [index, setIndex] = useState(request.index)
  const [failed, setFailed] = useState(false)
  const current = request.images[index] ?? ''
  const multiple = total > 1

  useEffect(() => {
    setFailed(false)
  }, [current])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        window.api.closeImageViewer()
        return
      }
      if (!multiple) return
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setIndex((value) => (value - 1 + total) % total)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        setIndex((value) => (value + 1) % total)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [multiple, total])

  return (
    <div
      className="viewer"
      role="dialog"
      aria-modal="true"
      aria-label={request.title ? `${request.title}的图片` : '图片查看'}
    >
      <div className="viewer__dragbar">
        <span className="viewer__title">{request.title || '图片查看'}</span>
        <button
          type="button"
          className="viewer__close"
          aria-label="关闭"
          title="关闭"
          onClick={() => window.api.closeImageViewer()}
        >
          <CloseIcon />
        </button>
      </div>

      <div
        className="viewer__stage"
        onClick={(event) => {
          if (event.target === event.currentTarget) window.api.closeImageViewer()
        }}
      >
        {failed ? (
          <p className="viewer__missing">无法加载该图片</p>
        ) : (
          <img
            key={current}
            className="viewer__img"
            src={current}
            alt={`第 ${index + 1} 张，共 ${total} 张`}
            draggable={false}
            onError={() => setFailed(true)}
          />
        )}
      </div>

      {multiple && (
        <div className="viewer__bar">
          <button
            type="button"
            className="viewer__nav"
            aria-label="上一张"
            title="上一张"
            onClick={() => setIndex((value) => (value - 1 + total) % total)}
          >
            <ChevronLeftIcon />
          </button>
          <span className="viewer__counter">
            {index + 1} / {total}
          </span>
          <button
            type="button"
            className="viewer__nav"
            aria-label="下一张"
            title="下一张"
            onClick={() => setIndex((value) => (value + 1) % total)}
          >
            <ChevronRightIcon />
          </button>
        </div>
      )}
    </div>
  )
}