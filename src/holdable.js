/** 停住、接着响。返回 hold(on)。
    Chrome 里 resume 还没办完就 suspend，会停在「运行中」却不出声，之后再 resume 也没用。
    所以一次只办一件，办完了再看是不是想要的样子。 */
export function holdable(context) {
  let held = false;
  const keep = () => {
    if (held && context.state === 'running') context.suspend();
    else if (!held && context.state === 'suspended') context.resume();
  };
  context.addEventListener('statechange', keep);
  return (on) => {
    held = on;
    keep();
  };
}
