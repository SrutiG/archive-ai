/** jsdom has the dialog element, but not its opening and closing. */
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  if (!this.open) return;
  this.open = false;
  // Browsers send this event later too, not while the dialog closes
  queueMicrotask(() => this.dispatchEvent(new Event('close')));
};
