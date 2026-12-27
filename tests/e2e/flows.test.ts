import { expect, test } from '@playwright/test';
import { addGarment, fixture, LOOK, mockWeather, onboard, setCity } from './helpers';

test('选三个词，关掉再打开还在', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await onboard(page);
  await expect(page.getByText('示例搭配，还不是你的衣服')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'TODAY' })).toBeInViewport();
  await page.reload();
  await expect(page.locator('.words b')).toHaveText(['极简', '复古', '从容']);
});

test('自己写词要选特征才能继续', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '选我的三个词' }).click();
  await page.getByLabel('都不像？自己写一个').fill('清冷');
  await expect(page.getByRole('button', { name: '下一步' })).toBeDisabled();
  await page.getByRole('button', { name: '素净' }).click();
  await page.getByRole('button', { name: '挺括' }).click();
  await page.getByRole('button', { name: '下一步' }).click();
  await expect(page.locator('.words b').first()).toHaveText('清冷');
});

test('天冷凑齐一套，收藏，移除后收藏标明少一件', async ({ page }) => {
  await mockWeather(page, 1);
  await onboard(page);
  await setCity(page);
  for (const item of LOOK.slice(1)) await addGarment(page, item);
  await page.goto('/#/today');
  await expect(page.getByText('天冷，记得加件外套。')).toBeVisible();
  await expect(page.getByRole('button', { name: '添加外套' })).toBeVisible();
  await addGarment(page, LOOK[0]!);
  await page.goto('/#/today');
  await expect(page.getByText('天冷，所以加了厚外套。')).toBeVisible();
  await expect(page.locator('.words span')).toHaveText([/白衬衫/, /羊毛大衣/, /直筒裤/]);
  await expect(page.locator('.stage .piece')).toHaveCount(4);
  await page.getByRole('button', { name: '收藏', exact: true }).click();
  await expect(page.getByRole('button', { name: '已收藏' })).toBeVisible();

  await page.goto('/#/my-style');
  await page.getByRole('button', { name: '乐福鞋' }).click();
  await page.getByRole('button', { name: '移出衣橱' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '移出衣橱' }).click();
  await expect(page.getByText('移出衣橱了')).toBeVisible();
  await page.goto('/#/my-style/outfits');
  await expect(page.getByText('少了 1 件')).toBeVisible();
});

test('天气取不到时不编气温，可以自己选冷暖', async ({ page }) => {
  await mockWeather(page, null);
  await onboard(page);
  await setCity(page);
  for (const item of LOOK) await addGarment(page, item);
  await page.goto('/#/today');
  await expect(page.getByText('上海，天气没取到')).toBeVisible();
  await expect(page.locator('.head')).not.toContainText('°');
  await page.getByRole('button', { name: '不限场合和心情' }).click();
  await page.getByRole('button', { name: '冷', exact: true }).click();
  await page.getByRole('button', { name: '关闭' }).click();
  await expect(page.getByText('天冷，所以加了厚外套。')).toBeVisible();
});

test('现实词不符合就一定是先别买', async ({ page }) => {
  await onboard(page);
  await page.goto('/#/should-i-buy');
  await page.locator('input[type=file]').setInputFiles(fixture('shirt-photo.jpg'));
  const pick = (row: number, name: string) => page.locator('.judge li').nth(row).getByRole('button', { name, exact: true }).click();
  await pick(0, '符合');
  await pick(1, '符合');
  await pick(2, '不符合');
  await expect(page.getByRole('heading', { name: '可以考虑买' })).toBeVisible();
  await pick(0, '不符合');
  await pick(2, '符合');
  await expect(page.getByRole('heading', { name: '先别买' })).toBeVisible();
  await page.getByRole('button', { name: '记下这次判断' }).click();
  await expect(page.getByText('没起名的一件')).toBeVisible();
});

test('换词再换回来，自己定过的判断还在', async ({ page }) => {
  await onboard(page);
  await addGarment(page, LOOK[1]!);
  const open = async () => {
    await page.goto('/#/my-style');
    await page.getByRole('button', { name: '白衬衫' }).click();
  };
  await open();
  await page.locator('.judge li').nth(0).getByRole('button', { name: '不符合' }).click();
  await page.getByRole('button', { name: '保存修改' }).click();
  await expect(page.getByText('改好了')).toBeVisible();
  for (const word of ['经典', '极简']) {
    await page.goto('/#/word/real');
    await page.getByRole('button', { name: word, exact: true }).click();
    await page.getByRole('button', { name: '就用这个词' }).click();
    await expect(page.getByText(`现实词换成了「${word}」`)).toBeVisible();
    await open();
    await expect(page.locator('.judge li').nth(0).getByText('你定的')).toHaveCount(word === '极简' ? 1 : 0);
  }
});

test('备份导出再恢复，衣橱回来', async ({ page }) => {
  await onboard(page);
  await addGarment(page, LOOK[1]!);
  await page.goto('/#/settings');
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出备份文件' }).click();
  const path = await (await waiting).path();
  await page.goto('/#/my-style');
  await page.getByRole('button', { name: '白衬衫' }).click();
  await page.getByRole('button', { name: '移出衣橱' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '移出衣橱' }).click();
  await expect(page.getByText('移出衣橱了')).toBeVisible();
  await page.goto('/#/settings');
  await page.locator('input[type=file]').setInputFiles({ name: '坏文件.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.getByRole('button', { name: '替换' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.locator('input[type=file]').setInputFiles({ name: '备份.json', mimeType: 'application/json', buffer: await (await import('node:fs/promises')).readFile(path) });
  await page.getByRole('button', { name: '替换' }).click();
  await expect(page.getByText('恢复好了')).toBeVisible();
  await page.goto('/#/my-style');
  await expect(page.getByAltText('').first()).toBeVisible();
  await expect(page.getByRole('button', { name: '白衬衫' })).toBeVisible();
});

test.describe('苹果手机的浏览器', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  test('传第一件之前提醒加到桌面，之后不再提醒', async ({ page }) => {
    await onboard(page);
    await page.goto('/#/my-style/add');
    const notice = page.getByText('先把 Cheat Day 加到手机桌面');
    await expect(notice).toBeVisible();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/ios.png` });
    await addGarment(page, LOOK[1]!);
    await page.goto('/#/my-style/add');
    await expect(page.getByRole('heading', { name: '添加一件衣服' })).toBeVisible();
    await expect(notice).toHaveCount(0);
  });
});
