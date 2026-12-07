const button = document.getElementById('peek-restore');
let drag = null;

function finishDrag(event) {
  if (!drag) return;
  const wasMoved = drag.moved;
  const pointerId = event?.pointerId ?? drag.pointerId;
  drag = null;
  document.removeEventListener('pointermove', onPointerMove);
  document.removeEventListener('pointerup', finishDrag);
  document.removeEventListener('pointercancel', cancelDrag);
  try {
    button.releasePointerCapture(pointerId);
  } catch {
    // ignore
  }
  window.peekAPI?.dragEnd();
  button.classList.remove('is-dragging');
  if (!wasMoved) window.peekAPI?.restore();
}

function cancelDrag() {
  if (!drag) return;
  drag = null;
  document.removeEventListener('pointermove', onPointerMove);
  document.removeEventListener('pointerup', finishDrag);
  document.removeEventListener('pointercancel', cancelDrag);
  window.peekAPI?.dragEnd();
  button.classList.remove('is-dragging');
}

function onPointerMove(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  if (!drag.moved && Math.hypot(event.screenX - drag.startX, event.screenY - drag.startY) > 3) {
    drag.moved = true;
    button.classList.add('is-dragging');
  }
  if (drag.moved) {
    event.preventDefault();
    window.peekAPI?.dragMove();
  }
}

button?.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  event.preventDefault();
  drag = {
    pointerId: event.pointerId,
    startX: event.screenX,
    startY: event.screenY,
    moved: false,
  };
  try {
    button.setPointerCapture(event.pointerId);
  } catch {
    // ignore
  }
  window.peekAPI?.dragStart();
  document.addEventListener('pointermove', onPointerMove);
  document.addEventListener('pointerup', finishDrag);
  document.addEventListener('pointercancel', cancelDrag);
});

button?.addEventListener('click', (event) => {
  // Pointer clicks are handled on pointerup so a drag can win. Keyboard
  // activation has detail 0 and should still bring the pet back.
  if (event.detail === 0) window.peekAPI?.restore();
});
