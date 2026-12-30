export function createQueryKey(baseKey: string, params?: any) {
  const queryKey = [baseKey];
  if (params) {
    queryKey.push(params);
  }
  return queryKey;
}
