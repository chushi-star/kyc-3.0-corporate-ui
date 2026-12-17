/**
 * 复制到剪贴板,返回是否成功。
 * `navigator.clipboard` 在非安全上下文(局域网 IP、内网 http)下不存在,此时同步走 `execCommand`
 * 以保住用户手势;异步 API reject 后再走老路只是尽力而为,失败如实返回 `false`。
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);

      return true;
    }
    catch {
      // 权限被拒 / 文档不在焦点:落到老路再试
    }
  }

  return legacyCopy(text);
}

/**
 * `execCommand('copy')` 老路。全程不碰焦点(Radix 焦点陷阱会同步抢回焦点、清空选区),
 * 改用 Selection + Range 选中挂在当前浮层内的不可见节点(浮层外会被 `aria-hidden`)。
 * iOS 要求 `user-select: text`;选完还原用户原选区。
 */
function legacyCopy(text: string): boolean {
  if (typeof document === 'undefined')
    return false;

  const host = document.activeElement?.closest('[role="dialog"]') ?? document.body;
  const node = document.createElement('span');
  node.textContent = text;
  // `pre` 保住换行与连续空格
  node.style.whiteSpace = 'pre';
  node.style.position = 'fixed';
  node.style.top = '0';
  node.style.left = '0';
  node.style.opacity = '0';
  node.style.pointerEvents = 'none';
  node.style.userSelect = 'text';
  host.appendChild(node);

  const selection = window.getSelection();
  const previous = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;
  const range = document.createRange();
  range.selectNodeContents(node);
  selection?.removeAllRanges();
  selection?.addRange(range);

  let ok = false;
  try {
    ok = document.execCommand('copy');
  }
  catch {
    ok = false;
  }

  selection?.removeAllRanges();
  if (previous)
    selection?.addRange(previous);
  node.remove();

  return ok;
}
