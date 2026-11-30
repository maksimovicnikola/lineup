type Query = Record<string, string | string[] | undefined>;

/** The first value of a query parameter; repeated parameters keep only the first. */
export function searchParam(query: Query, name: string): string | undefined {
  const value = query[name];
  return Array.isArray(value) ? value[0] : value;
}
