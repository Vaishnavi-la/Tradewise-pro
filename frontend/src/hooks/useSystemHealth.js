import { useCallback, useEffect, useState } from 'react';
import { fetchSystemHealth } from '../services/api';

export function useSystemHealth() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchSystemHealth();
      setHealth(response.data || null);
    } catch (err) {
      setHealth(null);
      setError(
        err?.response?.data?.message ||
          'Unable to reach the Node.js Express backend (/api/health). Ensure the backend server is running.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { health, loading, error, refresh };
}
