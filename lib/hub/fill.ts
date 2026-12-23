/** Подстановка в тексты, которые пришли в браузер через props: fill("od {n} dni", { n: 3 }). */
export const fill = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
