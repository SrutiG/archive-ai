import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../utils/api';
import { readJson } from '../utils/readJson';

export interface HomeWeather {
  city: string;
  /** In °F, over the next days. */
  feelsLike: number;
}

/** The weather in the city from the user's profile. Missing without a city, or when it cannot be loaded. */
export function useHomeWeather() {
  const { data, isLoading } = useQuery({
    queryKey: ['home weather'],
    queryFn: () => readJson<{ weather: HomeWeather | null }>(apiGet('/api/weather')),
  });
  return { weather: data?.weather ?? undefined, loading: isLoading };
}
