import { expect, type Page } from '@playwright/test';

export const fixture = (name: string) => `tests/fixtures/${name}`;

export async function mockWeather(page: Page, feelsLike: number | null) {
  await page.route('https://geocoding-api.open-meteo.com/**', r => r.fulfill({ json: { results: [{ name: '上海', latitude: 31.2, longitude: 121.5, admin1: '上海市', country: '中国' }] } }));
  await page.route('https://api.open-meteo.com/**', r => (feelsLike === null ? r.abort()
    : r.fulfill({ json: { current: { temperature_2m: feelsLike + 1, apparent_temperature: feelsLike, weather_code: 0 } } })));
}

export async function onboard(page: Page, words = ['极简', '复古', '从容']) {
  await page.goto('/');
  await page.getByRole('button', { name: '选我的三个词' }).click();
  for (const [i, word] of words.entries()) {
    await page.getByRole('button', { name: word, exact: true }).click();
    await page.getByRole('button', { name: i < 2 ? '下一步' : '看看今天穿什么' }).click();
  }
  await expect(page.getByRole('heading', { name: 'TODAY' })).toBeVisible();
}

export async function setCity(page: Page) {
  await page.goto('/#/settings');
  await page.getByLabel('城市名').fill('上海');
  await page.getByRole('button', { name: '查找' }).click();
  await page.getByRole('button', { name: /^上海/ }).click();
  await expect(page.getByText('天气城市设成了上海')).toBeVisible();
}

export interface Item { file: string; name: string; category: string; warmth?: string; traits: string[] }
export const LOOK: Item[] = [
  { file: 'coat.png', name: '羊毛大衣', category: '外套', warmth: '厚', traits: ['大地色', '宽松', '粗纺', '经典款'] },
  { file: 'shirt.png', name: '白衬衫', category: '上装', traits: ['素净', '纯色', '挺括', '少装饰'] },
  { file: 'trousers.png', name: '直筒裤', category: '下装', traits: ['深色', '合体', '柔软', '得体'] },
  { file: 'loafers.png', name: '乐福鞋', category: '鞋', traits: ['大地色', '有光泽', '经典款'] },
];

export async function addGarment(page: Page, item: Item) {
  await page.goto('/#/my-style/add');
  await page.locator('input[type=file]').setInputFiles(fixture(item.file));
  await expect(page.getByAltText('选好的图')).toBeVisible();
  await page.getByLabel('叫什么').fill(item.name);
  await page.getByRole('group', { name: '类别' }).getByRole('button', { name: item.category, exact: true }).click();
  if (item.warmth) await page.getByRole('group', { name: '厚薄' }).getByRole('button', { name: item.warmth, exact: true }).click();
  for (const trait of item.traits) {
    const chip = page.locator('.traits').getByRole('button', { name: trait, exact: true });
    if (await chip.getAttribute('aria-pressed') !== 'true') await chip.click();
  }
  await page.getByRole('button', { name: '放进衣橱' }).click();
  await expect(page.getByText(`「${item.name}」放进衣橱了`)).toBeVisible();
}
