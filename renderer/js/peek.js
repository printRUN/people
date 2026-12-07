const dragArea = document.querySelector('.peek-drag');
const returnButton = document.getElementById('peek-restore');
let drag = null;

function removeDragListeners() {
  document.removeEventListener('pointermove', onPointerMove);
  document.removeEventListener('pointerup', finishDrag);
  document.removeEventListener('pointercancel', cancelDrag);
}

function finishDrag(event) {
  if (!drag) return;
  const wasMoved = drag.moved;
  const pointerId = event?.pointerId ?? drag.pointerId;
  drag = null;
  removeDragListeners();
  try {
    dragArea.releasePointerCapture(pointerId);
  } catch {
    // ignore
  }
  window.peekAPI?.dragEnd();
  dragArea.classList.remove('is-dragging');
  if (!wasMoved) window.peekAPI?.restore();
}

function cancelDrag() {
  if (!drag) return;
  drag = null;
  removeDragListeners();
  window.peekAPI?.dragEnd();
  dragArea.classList.remove('is-dragging');
}

function onPointerMove(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  if (!drag.moved && Math.hypot(event.screenX - drag.startX, event.screenY - drag.startY) > 3) {
    drag.moved = true;
    dragArea.classList.add('is-dragging');
  }
  if (drag.moved) {
    event.preventDefault();
    window.peekAPI?.dragMove({ x: event.screenX, y: event.screenY });
  }
}

dragArea?.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  event.preventDefault();
  drag = {
    pointerId: event.pointerId,
    startX: event.screenX,
    startY: event.screenY,
    moved: false,
  };
  try {
    dragArea.setPointerCapture(event.pointerId);
  } catch {
    // ignore
  }
  window.peekAPI?.dragStart({ x: event.screenX, y: event.screenY });
  document.addEventListener('pointermove', onPointerMove);
  document.addEventListener('pointerup', finishDrag);
  document.addEventListener('pointercancel', cancelDrag);
});

returnButton?.addEventListener('click', () => {
  window.peekAPI?.restore();
});
