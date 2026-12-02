import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

/**
 * Accessible native <dialog> modal wrapper with true top-layer isolation
 * and scroll containment (prevents background page scrolling).
 */
function ModalDialog({
  isOpen,
  onClose,
  title,
  subtitle = null,
  icon = null,
  maxWidthClass = 'max-w-4xl',
  lightDismiss = true,
  labelledBy = 'modal-dialog-title',
  children
}) {
  const dialogRef = useRef(null)
  const pressedOutsideRef = useRef(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else if (dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const handleClose = () => {
      onClose?.()
    }

    dialog.addEventListener('close', handleClose)
    return () => {
      dialog.removeEventListener('close', handleClose)
    }
  }, [onClose])

  // Light-dismiss fallback when browser lacks HTMLDialogElement.prototype.closedBy
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || !lightDismiss || 'closedBy' in HTMLDialogElement.prototype) return

    const isOutside = (event) => {
      const rect = dialog.getBoundingClientRect()
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
    }

    const handlePointerDown = (event) => {
      pressedOutsideRef.current = isOutside(event)
    }

    const handlePointerUp = (event) => {
      if (pressedOutsideRef.current && isOutside(event)) {
        dialog.close()
      }
      pressedOutsideRef.current = false
    }

    dialog.addEventListener('pointerdown', handlePointerDown)
    dialog.addEventListener('pointerup', handlePointerUp)
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown)
      dialog.removeEventListener('pointerup', handlePointerUp)
    }
  }, [lightDismiss])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      {...(lightDismiss ? { closedby: 'any' } : {})}
      className={`m-auto w-[calc(100vw-2rem)] ${maxWidthClass} max-h-[90vh] rounded-xl bg-white p-0 shadow-2xl border border-gray-200 text-left open:flex flex-col overflow-hidden`}
    >
      {/* Fixed Header */}
      <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-gray-200 flex-shrink-0 bg-white">
        <div className="flex items-center gap-2.5 min-w-0">
          {icon}
          <div className="min-w-0">
            <h1 id={labelledBy} className="text-lg font-bold text-gray-900 truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-gray-500 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Tutup dialog"
          className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer flex-shrink-0"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Body with scroll containment */}
      <div className="p-6 overflow-y-auto min-h-0 flex-1 overscroll-contain">
        {isOpen ? children : null}
      </div>
    </dialog>
  )
}

export default ModalDialog
