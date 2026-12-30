export const libraryOrigin = "https://blass-elibrary-chi.vercel.app"
export const maxClassroomResources = 10
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/
export function parseClassroomIds(raw: unknown): string[] {
  if (typeof raw !== "string" || raw.length > 810) return []
  const ids = raw.split(",")
  if (ids.length > maxClassroomResources || !ids.every(id => idPattern.test(id))) return []
  return [...new Set(ids)]
}
export function resourceBundleUrl(ids: string[]): string {
  const valid = parseClassroomIds(ids.join(","))
  return libraryOrigin + "/classroom" + (valid.length ? "?resources=" + encodeURIComponent(valid.join(",")) : "")
}
export function classroomShareUrl(ids: string[]): string {
  return "https://classroom.google.com/share?url=" + encodeURIComponent(resourceBundleUrl(ids))
}
