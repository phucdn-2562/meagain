export async function fetchData<T>(url: string, options?: RequestInit): Promise<T> {
  return (await fetch(url, options)).json() as Promise<T>;
}

export function toSnakeCase(str: string): string {
  return str.replace(/([A-Z])/g, '_$1').toLowerCase();
}
