export function omit<T extends object, U extends (keyof T)[]>(
  obj: T,
  ...keys: U
): Omit<T, U[number]> {
  const ret = { ...obj };
  keys.forEach((key) => delete ret[key]);
  return ret;
}

export function pick<T extends object, U extends (keyof T)[]>(
  obj: T,
  ...keys: U
): Pick<T, U[number]> {
  const ret = {} as Pick<T, U[number]>;
  keys.forEach((key) => (ret[key] = obj[key]));
  return ret;
}
