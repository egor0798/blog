/** Базовый URL API. Можно переопределить переменной окружения API_URL. */
export const API_URL =
  process.env.API_URL?.replace(/\/$/, "") ||
  "https://jsonplaceholder.typicode.com";
