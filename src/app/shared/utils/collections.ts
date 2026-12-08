interface PageRequest {
  readonly page: number;
  readonly pageSize: number;
}

export function pageItems<T>(items: readonly T[], { page, pageSize }: PageRequest): readonly T[] {
  const offset = (page - 1) * pageSize;
  return items.slice(offset, offset + pageSize);
}

export function toggleValue<T>(values: readonly T[], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}
