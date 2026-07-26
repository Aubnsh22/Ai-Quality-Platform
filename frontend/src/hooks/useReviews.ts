import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Review, Stats } from '../types';

const API_BASE_URL = 'http://localhost:8080/api';
const FALLBACK_API_URL = 'http://127.0.0.1:8080/api';

async function fetchWithFallback<T>(endpoint: string): Promise<T> {
  try {
    const response = await axios.get<T>(`${API_BASE_URL}${endpoint}`);
    console.log(`Fetched Data from ${API_BASE_URL}${endpoint}:`, response.data);
    return response.data;
  } catch (err1: any) {
    console.warn(`Primary URL ${API_BASE_URL}${endpoint} failed (${err1.message}), attempting fallback...`);
    try {
      const response = await axios.get<T>(`${FALLBACK_API_URL}${endpoint}`);
      console.log(`Fetched Data from fallback ${FALLBACK_API_URL}${endpoint}:`, response.data);
      return response.data;
    } catch (err2: any) {
      console.error(`Axios Error fetching ${endpoint}:`, err2);
      throw err2;
    }
  }
}

// Fetch all reviews
export function useReviews() {
  return useQuery<Review[]>({
    queryKey: ['reviews'],
    queryFn: async () => {
      try {
        const data = await fetchWithFallback<Review[]>('/reviews');
        return Array.isArray(data) ? data : [];
      } catch (err) {
        console.error('Axios Error in useReviews:', err);
        return [];
      }
    },
    refetchInterval: 2000, // auto refresh every 2s for live updates
  });
}

// Fetch dashboard stats
export function useStats() {
  return useQuery<Stats>({
    queryKey: ['stats'],
    queryFn: async () => {
      try {
        const data = await fetchWithFallback<Stats>('/stats');
        return data;
      } catch (err) {
        console.error('Axios Error in useStats:', err);
        return { totalReviews: 0, uniqueRepos: 0, latestReview: null };
      }
    },
    refetchInterval: 2000,
  });
}

// Fetch single review
export function useReview(id: number | null) {
  return useQuery<Review>({
    queryKey: ['review', id],
    queryFn: async () => {
      if (!id) throw new Error('No ID provided');
      return await fetchWithFallback<Review>(`/reviews/${id}`);
    },
    enabled: !!id,
  });
}

// Delete review mutation
export function useDeleteReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      try {
        const response = await axios.delete(`${API_BASE_URL}/reviews/${id}`);
        return response.data;
      } catch (err) {
        const response = await axios.delete(`${FALLBACK_API_URL}/reviews/${id}`);
        return response.data;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}
