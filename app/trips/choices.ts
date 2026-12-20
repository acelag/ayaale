export function validateChoices(value:unknown, allowed:number[]):number[] | null {
  if (!Array.isArray(value) || value.length !== allowed.length) return null;
  if (new Set(value).size !== allowed.length) return null;
  return value.every(id => Number.isInteger(id) && allowed.includes(id)) ? value : null;
}
