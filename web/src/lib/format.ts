export const fa = (n: number) => Number(n).toLocaleString("fa-IR");
export const toman = (n: number) => `${fa(n)} تومان`;
export const discount = (price: number, old?: number) => (old ? Math.round((1 - price / old) * 100) : 0);
