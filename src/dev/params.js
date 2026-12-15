export const groups = new Map()
export function registerParams(group, schema) {
  groups.set(group, schema)
}
