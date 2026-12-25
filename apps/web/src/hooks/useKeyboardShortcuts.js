import { useEffect } from 'react';

function isInteractiveTarget(target) {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') {
    return true;
  }
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[role="dialog"], [role="listbox"]'));
}

export function useKeyboardShortcuts({
  enabled,
  isFullscreen,
  modalOpen,
  canRecord,
  canReplay,
  onToggleRecord,
  onReplay,
  onExitFullscreen,
  onCloseModal,
}) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (modalOpen) {
          onCloseModal?.();
        } else if (isFullscreen) {
          onExitFullscreen?.();
        }
        return;
      }

      if (!enabled || modalOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isInteractiveTarget(e.target)) return;

      if (e.code === 'Space' && canRecord) {
        e.preventDefault();
        onToggleRecord?.();
      } else if ((e.key === 'r' || e.key === 'R') && canReplay) {
        e.preventDefault();
        onReplay?.();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, isFullscreen, modalOpen, canRecord, canReplay, onToggleRecord, onReplay, onExitFullscreen, onCloseModal]);
}
