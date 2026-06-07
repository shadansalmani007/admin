import { useCallback, useEffect, useState } from "react";
import { normalizeApiError } from "../utils/helpers";

export function useAsync(asyncFunction, options = {}) {
  const { immediate = false, immediateArgs = [] } = options;
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(immediate);
  const [error, setError] = useState(null);

  const execute = useCallback(
    async (...args) => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await asyncFunction(...args);
        setData(response);
        return response;
      } catch (nextError) {
        const normalizedError = normalizeApiError(nextError);
        setError(normalizedError);
        throw normalizedError;
      } finally {
        setIsLoading(false);
      }
    },
    [asyncFunction],
  );

  useEffect(() => {
    if (immediate) {
      execute(...immediateArgs).catch(() => undefined);
    }
  }, [execute, immediate, immediateArgs]);

  return {
    data,
    setData,
    isLoading,
    error,
    setError,
    execute,
  };
}
