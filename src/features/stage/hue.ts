/** 稳定色相：同一标题 / ID 每次得到同一封套色，不依赖随机数。 */
export const hueFromString = (seed: string): number => {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) hash = (hash * 31 + seed.charCodeAt(index)) % 360;
  return hash;
};
