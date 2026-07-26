import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Review, Stats } from '../types';

const API_BASE_URL = 'http://localhost:8080/api';

// Fetch all reviews
export function useReviews() {
  return useQuery<Review[]>({
    queryKey: ['reviews'],
    queryFn: async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/reviews`);
        console.log('Fetched Reviews Data:', response.data);
        return Array.isArray(response.data) ? response.data : [];
      } catch (err) {
        console.error('Error fetching reviews:', err);
        return [];
      }
    },
    refetchInterval: 2000, // auto refresh every 2s for immediate dashboard updates
  });
}

// Fetch dashboard stats
export function useStats() {
  return useQuery<Stats>({
    queryKey: ['stats'],
    queryFn: async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/stats`);
        console.log('Fetched Stats Data:', response.data);
        return response.data;
      } catch (err) {
        console.error('Error fetching stats:', err);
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
      const response = await axios.get(`${API_BASE_URL}/reviews/${id}`);
      return response.data;
    },
    enabled: !!id,
  });
}

// Delete review mutation
export function useDeleteReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      const response = await axios.delete(`${API_BASE_URL}/reviews/${id}`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}
