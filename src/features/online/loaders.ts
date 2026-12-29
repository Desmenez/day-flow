import { fetch } from 'expo/fetch';
import Storage from 'expo-sqlite/kv-store';

import { loadPhotos, loadPlace, loadRate, loadWeather, type Place } from './services';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const getWeather = (words: string, language: string) => loadWeather(fetch, words, language);
export const getRate = (from: string, to: string) => loadRate(fetch, from, to);
export const getPhotos = (words: string) => loadPhotos(fetch, words, wait);

const PLACES_KEY = 'online-places';
const MAX_PLACES = 200;

function readPlaces(): [string, Place][] {
  try {
    return JSON.parse(Storage.getItemSync(PLACES_KEY) ?? '[]') as [string, Place][];
  } catch (error) {
    console.warn('The known places could not be read', error);
    return [];
  }
}

/** A place doesn't move, so the phone asks for each only once. That is also fair to the website. */
export async function getPlace(words: string): Promise<Place> {
  const known = readPlaces().find(([name]) => name === words)?.[1];
  if (known) return known;
  const place = await loadPlace(fetch, words);
  try {
    const places = [...readPlaces(), [words, place]].slice(-MAX_PLACES);
    Storage.setItemSync(PLACES_KEY, JSON.stringify(places));
  } catch (error) {
    console.warn('A place could not be kept', error);
  }
  return place;
}
