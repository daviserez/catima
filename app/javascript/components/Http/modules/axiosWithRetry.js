import axios from 'axios';

// An axios instance that retries a failed request when its config sets
// `retry` (number of retries) and optionally `retryDelay` (in ms):
//
//   axiosWithRetry.get(url, {retry: 3, retryDelay: 1000})
//
// The interceptor is installed once, on this instance only: the global
// axios instance, shared by all the components of the page, is not
// affected.
const axiosWithRetry = axios.create();

axiosWithRetry.interceptors.response.use(undefined, (err) => {
  const config = err.config;
  if (!config || !config.retry) return Promise.reject(err);

  config.__retryCount = config.__retryCount || 0;
  if (config.__retryCount >= config.retry) return Promise.reject(err);
  config.__retryCount += 1;

  const backoff = new Promise((resolve) => {
    setTimeout(resolve, config.retryDelay || 1);
  });
  return backoff.then(() => axiosWithRetry(config));
});

export default axiosWithRetry;
