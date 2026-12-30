const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const bootLogoUrl = new URL('../../assets/xp/xp-boot-logo.png', import.meta.url).href;

export function renderBootSequenceHTML() {
  return `
    <!-- Solid Blackout Backing (prevents desktop from EVER flashing between boot and welcome!) -->
    <div id="xp-boot-blackout" style="position:absolute;inset:0;background:#000000;z-index:112;display:none;"></div>

    <!-- Stage 1: 黑底开机画面 -->
    <div class="xp-boot-screen" id="xp-boot-screen" style="display:none">
      <div class="xp-boot-center">
        <img src="${bootLogoUrl}" class="xp-boot-logo-img" />
        <div class="xp-boot-bar">
          <div class="xp-boot-blocks" id="xp-boot-blocks">
            <div class="xp-boot-block"></div>
            <div class="xp-boot-block"></div>
            <div class="xp-boot-block"></div>
          </div>
        </div>
      </div>
      <div class="xp-boot-footer">
        <span>Copyright © Microsoft Corporation</span>
        <span style="font-weight:bold;font-style:italic;font-size:13px;letter-spacing:0.3px">Microsoft<span style="font-size:8px;vertical-align:super">®</span></span>
      </div>
    </div>

    <!-- Stage 2: 蓝底「欢迎使用」 -->
    <div class="xp-welcome-screen" id="xp-welcome-screen" style="display:none">
      <div class="xp-welcome-top"></div>
      <div class="xp-welcome-mid">
        <div class="xp-welcome-text">欢迎使用</div>
      </div>
      <div class="xp-welcome-bot"></div>
    </div>
  `;
}

export function updateBootSequence(root, time) {
  const blackoutEl = root.querySelector('#xp-boot-blackout');
  const bootEl = root.querySelector('#xp-boot-screen');
  const blocksEl = root.querySelector('#xp-boot-blocks');
  const welcomeEl = root.querySelector('#xp-welcome-screen');

  // Blackout stays solid behind boot & welcome fade-in (0.0 -> 3.6s) so desktop NEVER flashes!
  blackoutEl.style.display = time < 3.6 ? 'block' : 'none';

  if (time < 3.2) {
    bootEl.style.display = 'flex';
    welcomeEl.style.display = 'none';
    const cycle = (time * 1.15) % 1;
    const x = -34 + cycle * 184;
    blocksEl.style.transform = `translateX(${x.toFixed(1)}px)`;
    // Fades cleanly to solid #000 blackout, NOT to desktop
    bootEl.style.opacity = time > 2.95 ? String(clamp((3.2 - time) / 0.25, 0, 1)) : '1';
  } else if (time < 5.4) {
    bootEl.style.display = 'none';
    welcomeEl.style.display = 'flex';
    // Fades in cleanly from solid #000 blackout, holds solid, then reveals desktop at 5.05s
    const fadeIn = clamp((time - 3.2) / 0.25, 0, 1);
    const fadeOut = time > 5.05 ? clamp((5.4 - time) / 0.35, 0, 1) : 1;
    welcomeEl.style.opacity = String(Math.min(fadeIn, fadeOut));
  } else {
    bootEl.style.display = 'none';
    welcomeEl.style.display = 'none';
  }
}
