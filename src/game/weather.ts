// Daily weather and the 7-day forecast. Weather changes how fast a kit's air dries out
// and goes stale, so the player mists and fans more or less depending on the day.
// All numbers live in src/data/weather.json.
import weatherData from '../data/weather.json';
import type { DayWeather, GameState } from './types';

interface WeatherType { label: string; icon: string; weight: number; temp: number[]; humidity: number[]; winds: string[] }
interface WeatherConfig {
  repeatChance: number;
  normalHumidity: number;
  humidityDropMin: number;
  humidityDropMax: number;
  hotAboveF: number;
  hotHumidityDrop: number;
  hotAirDrop: number;
  wind: Record<string, { label: string; airDrop: number; humidityDrop: number }>;
  types: Record<string, WeatherType>;
}

const W = weatherData as unknown as WeatherConfig;
export const FORECAST_DAYS = 7;

const between = (r: number[]) => Math.round(r[0] + Math.random() * (r[1] - r[0]));

function rollDay(day: number, yesterday?: DayWeather): DayWeather {
  let type: string;
  if (yesterday && Math.random() < W.repeatChance) type = yesterday.type;
  else {
    const entries = Object.entries(W.types);
    let pick = Math.random() * entries.reduce((n, [, t]) => n + t.weight, 0);
    type = entries[entries.length - 1][0];
    for (const [id, t] of entries) {
      pick -= t.weight;
      if (pick < 0) { type = id; break; }
    }
  }
  const t = W.types[type];
  return { day, type, tempF: between(t.temp), humidity: between(t.humidity), wind: t.winds[Math.floor(Math.random() * t.winds.length)] };
}

/** Makes sure there are 7 days of forecast starting today (fills in new days, drops past ones). */
export function updateForecast(s: GameState) {
  s.forecast = (s.forecast ?? []).filter((d) => d.day >= s.day);
  while (s.forecast.length < FORECAST_DAYS) {
    const last = s.forecast[s.forecast.length - 1];
    s.forecast.push(rollDay(last ? last.day + 1 : s.day, last));
  }
}

export function today(s: GameState): DayWeather {
  updateForecast(s);
  return s.forecast[0];
}

/** How much faster (above 1) or slower (below 1) the shelf's humidity drops on this day. */
export function humidityDropFactor(d: DayWeather): number {
  const fromAir = Math.min(W.humidityDropMax, Math.max(W.humidityDropMin, (100 - d.humidity) / (100 - W.normalHumidity)));
  const hot = d.tempF > W.hotAboveF ? W.hotHumidityDrop : 1;
  return fromAir * hot * (W.wind[d.wind]?.humidityDrop ?? 1);
}

/** How much faster (above 1) or slower (below 1) fresh air goes stale on this day. */
export function airDropFactor(d: DayWeather): number {
  const hot = d.tempF > W.hotAboveF ? W.hotAirDrop : 1;
  return (W.wind[d.wind]?.airDrop ?? 1) * hot;
}

export function label(d: DayWeather): { icon: string; name: string } {
  const t = W.types[d.type] ?? W.types.cloudy;
  return { icon: t.icon, name: t.label };
}

/** A short tip for the day, e.g. "Mist less, fan more." */
export function tip(d: DayWeather): string {
  const h = humidityDropFactor(d), a = airDropFactor(d);
  const mist = h <= 0.75 ? 'Mist less' : h >= 1.25 ? 'Mist more' : 'Mist as usual';
  const fan = a <= 0.75 ? 'fan less' : a >= 1.25 ? 'fan more' : 'fan as usual';
  return `${mist}, ${fan}.`;
}

/** "Rainy, 51°F, 95% humidity, breezy" */
export function describe(d: DayWeather): string {
  const l = label(d);
  return `${l.name}, ${d.tempF}°F, ${d.humidity}% humidity, ${W.wind[d.wind]?.label ?? d.wind}`;
}

export function forecastText(s: GameState): string {
  updateForecast(s);
  return s.forecast
    .map((d, i) => `${i === 0 ? 'Today' : `Day ${d.day}`}:  ${label(d).icon} ${describe(d)}. ${tip(d)}`)
    .join('\n');
}
