import { getTimes } from '@blcklab/helios';
import { detectPolarStatus, isValidLocation } from '../core/solar.js';
import type { GeoLocation, SolarDay, SolarProvider } from '../core/types.js';

interface HeliosTimesOptions {
  date: Date;
  lat: number;
  lng: number;
}

interface HeliosTimesResult {
  sunrise: Date | null;
  sunset: Date | null;
}

type HeliosGetTimes = (options: HeliosTimesOptions) => HeliosTimesResult;

const defaultGetTimes: HeliosGetTimes = getTimes;

function asDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value as string | number);
  return Number.isFinite(date.getTime()) ? date : null;
}

export class HeliosSolarProvider implements SolarProvider {
  readonly #getTimes: HeliosGetTimes;

  constructor(calculate: HeliosGetTimes = defaultGetTimes) {
    this.#getTimes = calculate;
  }

  getDay(date: Date, location: GeoLocation): SolarDay {
    if (!isValidLocation(location) || !Number.isFinite(date.getTime())) {
      return { status: 'unavailable', sunrise: null, sunset: null, source: '@blcklab/helios' };
    }

    try {
      const result = this.#getTimes({
        date,
        lat: location.latitude,
        lng: location.longitude,
      });
      const sunrise = asDate(result.sunrise);
      const sunset = asDate(result.sunset);

      if (sunrise && sunset) {
        return { status: 'normal', sunrise, sunset, source: '@blcklab/helios' };
      }

      const polar = detectPolarStatus(date, location.latitude);
      if (polar) {
        return {
          status: polar,
          sunrise: null,
          sunset: null,
          source: '@blcklab/helios+solis-polar-fallback',
        };
      }

      return { status: 'unavailable', sunrise: null, sunset: null, source: '@blcklab/helios' };
    } catch {
      const polar = detectPolarStatus(date, location.latitude);
      if (polar) {
        return {
          status: polar,
          sunrise: null,
          sunset: null,
          source: '@blcklab/helios+solis-polar-fallback',
        };
      }

      return { status: 'unavailable', sunrise: null, sunset: null, source: '@blcklab/helios' };
    }
  }
}

export function createHeliosSolarProvider(): SolarProvider {
  return new HeliosSolarProvider();
}
