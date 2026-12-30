// 宽带连接：拨号、正在连接、已连接三个样子
const bannerUrl = new URL('../../assets/xp/dialup-banner.png', import.meta.url).href;
const broadbandUrl = new URL('../../assets/xp/broadband-real.png', import.meta.url).href;

export function renderDialupDialogHTML({ phase, progressBlocks, statusText }) {
  if (phase === 'connect') {
    return `
      <div class="xp-win-titlebar" data-drag-handle="1">
        <div class="xp-win-title-left"><span>连接 宽带连接</span></div>
        <div class="xp-win-controls">
          <div class="xp-ctrl">?</div>
          <div class="xp-ctrl close" data-action="close">×</div>
        </div>
      </div>
      <div style="padding:10px 12px 12px;background:#ece9d8;display:flex;flex-direction:column;gap:9px;font-size:11px;color:#000">
        <img src="${bannerUrl}" style="width:100%;height:auto;display:block;border:1px solid #9db4d8"/>
        <div style="display:flex;flex-direction:column;gap:7px;margin-top:2px">
          <div class="dialup-row">
            <div class="dialup-label">用户名(U):</div>
            <div class="dialup-input">adsl0001</div>
          </div>
          <div class="dialup-row">
            <div class="dialup-label">密码(P):</div>
            <div class="dialup-input" style="letter-spacing:2px;font-size:10px">●●●●●●●●</div>
          </div>
        </div>
        <div style="height:1px;background:#aca899;border-bottom:1px solid #fff;margin:2px 0"></div>
        <div style="display:flex;align-items:center;gap:6px">
          <span class="xp-chk">✓</span>
          <span>为下面用户保存用户名和密码(S):</span>
        </div>
        <div style="padding-left:20px;display:flex;flex-direction:column;gap:4px;color:#111">
          <div style="display:flex;align-items:center;gap:6px"><span class="xp-rad checked"></span>只是我(N)</div>
          <div style="display:flex;align-items:center;gap:6px"><span class="xp-rad"></span>任何使用此计算机的人(A)</div>
        </div>
        <div style="height:1px;background:#aca899;border-bottom:1px solid #fff;margin:2px 0"></div>
        <div style="display:flex;justify-content:space-between;gap:6px">
          <div class="xp-btn default" data-action="dial-connect">连接(C)</div>
          <div class="xp-btn" data-action="close">取消</div>
          <div class="xp-btn">属性(O)</div>
          <div class="xp-btn">帮助(H)</div>
        </div>
      </div>
    `;
  }

  if (phase === 'connected')
    return `<div class="xp-win-titlebar" data-drag-handle="1"><span>宽带连接 状态</span><div class="xp-win-controls"><div class="xp-ctrl close" data-action="close">×</div></div></div>
  <div class="dialup-body net-status"><fieldset><legend>连接</legend>
  <p>状态：<span>已连接</span></p><p>持续时间：<span id="net-time"></span></p><p>速度：<span>100.0 Mbps</span></p></fieldset>
  <fieldset><legend>活动</legend><div>发送　 · · · · <img src="${broadbandUrl}" width="32"> · · · ·　 接收</div></fieldset>
  <footer><div class="xp-btn" data-action="disconnect">断开(D)</div><div class="xp-btn default" data-action="close">关闭</div></footer></div>`;
  const blocks = Array.from(
    { length: progressBlocks },
    () => '<div class="dialup-progress-block"></div>',
  ).join('');
  return `
    <div class="xp-win-titlebar" data-drag-handle="1">
      <div class="xp-win-title-left"><span>正在连接 宽带连接...</span></div>
      <div class="xp-win-controls"><div class="xp-ctrl close" data-action="close">×</div></div>
    </div>
    <div class="dialup-body" style="padding:14px 16px">
      <div style="display:flex;align-items:center;gap:12px">
        <img src="${broadbandUrl}" width="32" height="32" style="image-rendering:pixelated"/>
        <div style="line-height:17px">
          <div style="font-weight:bold">正在连接 宽带连接...</div>
          <div class="dialup-status" style="color:#222">${statusText}</div>
        </div>
      </div>
      <div class="dialup-progress-track">${blocks}</div>
      <div style="display:flex;justify-content:flex-end;margin-top:4px">
        <div class="xp-btn" data-action="close">取消</div>
      </div>
    </div>
  `;
}
