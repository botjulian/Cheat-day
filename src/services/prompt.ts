// 复制给 GPT 的提示词：把随手拍的衣服照片做成透明底 PNG。
export const cutoutPrompt = (name: string) => `请把我发的照片里的${name || '这件衣服'}单独做成一张透明背景的 PNG。
1. 照着原来那件画。颜色、图案、扣子、口袋、logo、长短和版型都保持原样，看不清的地方不要自己加东西。
2. 正面平铺，摆正，整件都在画面里。去掉衣架、人、手和其他东西。
3. 背景全透明，不要影子、文字和棋盘格。
4. 竖图，衣服占满画面，四边各留一点空。`;

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 不是 https 的地址不允许直接写剪贴板，改用老办法
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;opacity:0';
    (document.querySelector('dialog[open]') ?? document.body).append(area);
    area.select();
    const done = document.execCommand('copy');
    area.remove();
    return done;
  }
}
