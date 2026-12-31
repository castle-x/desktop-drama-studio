// 后台录制用的舞台（stage.html?backstage）：和台前那台一样演，但不出声，光标也只在自己这台里挪，
// 不会把人正在工作台里打的字抢走。要在别的代码之前载入。
export const backstage = new URLSearchParams(location.search).has('backstage');
if (backstage) {
  let on = null;
  const tell = (el, type, bubbles, other) => el.dispatchEvent(new FocusEvent(type, { bubbles, relatedTarget: other }));
  const leave = (el, next) => (tell(el, 'blur', false, next), tell(el, 'focusout', true, next));
  const able = (el) => el.matches('input, textarea, select, button, a[href], [tabindex], [contenteditable]') && !el.disabled && el.getClientRects().length > 0;
  Object.defineProperty(Document.prototype, 'activeElement', { configurable: true, get: () => (on?.isConnected ? on : document.body) });
  HTMLElement.prototype.focus = function () {
    if (on === this || !this.isConnected || !able(this)) return;
    const old = on;
    on = this;
    if (old?.isConnected) leave(old, this);
    if (on !== this) return;
    tell(this, 'focus', false, old);
    tell(this, 'focusin', true, old);
  };
  HTMLElement.prototype.blur = function () {
    if (on !== this) return;
    on = null;
    leave(this, null);
  };
}
