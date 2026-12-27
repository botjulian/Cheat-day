// 真实天气，来自 Open-Meteo（不用密钥，非商用免费）。取不到就用同城当天取过的，再没有就让用户自己选冷暖。
import type { City } from '../core/types';

export interface Weather {
  temperature: number;
  feelsLike: number;
  text: string;
  /** 取到的时间 */
  at: number;
}
const KEY = 'cheat-day:weather';

const TEXT: [number[], string][] = [
  [[0], '晴'], [[1, 2], '多云'], [[3], '阴'], [[45, 48], '雾'],
  [[51, 53, 55, 56, 57], '小雨'], [[61, 63, 66, 80, 81], '雨'], [[65, 67, 82], '大雨'],
  [[71, 73, 75, 77, 85, 86], '雪'], [[95, 96, 99], '雷雨'],
];

async function getJson(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

const cityKey = (c: City) => `${c.latitude},${c.longitude}`;
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

export async function searchCity(name: string): Promise<(City & { region: string })[]> {
  const query = new URLSearchParams({ name, count: '6', language: 'zh', format: 'json' });
  const json = await getJson(`https://geocoding-api.open-meteo.com/v1/search?${query}`);
  return (json.results ?? []).map((r: Record<string, string & number>) => ({
    name: r.name, latitude: r.latitude, longitude: r.longitude,
    region: [r.admin1, r.country].filter(x => x && x !== r.name).join('，'),
  }));
}

/** 返回 null 表示今天这个城市还没有任何真实数据。 */
export async function getWeather(city: City): Promise<Weather | null> {
  let cached: { city: string; weather: Weather } | null = null;
  try {
    cached = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch { /* 存的内容坏了就当没有 */ }
  const usable = cached?.city === cityKey(city) && sameDay(cached.weather.at, Date.now()) ? cached.weather : null;
  if (usable && Date.now() - usable.at < 30 * 60_000) return usable;
  try {
    const query = new URLSearchParams({
      latitude: String(city.latitude), longitude: String(city.longitude),
      current: 'temperature_2m,apparent_temperature,weather_code', timezone: 'auto',
    });
    const { current } = await getJson(`https://api.open-meteo.com/v1/forecast?${query}`);
    const weather: Weather = {
      temperature: current.temperature_2m,
      feelsLike: current.apparent_temperature,
      text: TEXT.find(([codes]) => codes.includes(current.weather_code))?.[1] ?? '',
      at: Date.now(),
    };
    if (!Number.isFinite(weather.temperature) || !Number.isFinite(weather.feelsLike)) return usable;
    localStorage.setItem(KEY, JSON.stringify({ city: cityKey(city), weather }));
    return weather;
  } catch {
    return usable;
  }
}
