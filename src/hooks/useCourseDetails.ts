import { useEffect, useState } from "react"

import { coursesApi } from "../api/endpoints"

export interface CourseDetailsEntry {
  id: string

  title: string

  description: string

  subjectName: string

  teacherName: string

  coverImageUrl: string
}

const courseCache = new Map<string, CourseDetailsEntry>()

const inFlight = new Map<string, Promise<CourseDetailsEntry | null>>()

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {}
}

function text(...values: unknown[]): string {
  const found = values.find(
    (value) =>
      (typeof value === "string" && value.trim()) || typeof value === "number",
  )

  return found === undefined ? "" : String(found).trim()
}

function toEntry(value: unknown): CourseDetailsEntry | null {
  const root = asRecord(value)

  const course = Object.keys(asRecord(root.course)).length
    ? asRecord(root.course)
    : Object.keys(asRecord(root.data)).length
      ? asRecord(root.data)
      : root

  const id = text(course.id, course.courseId)

  if (!id) return null

  return {
    id,

    title: text(course.title, course.name),

    description: text(course.description, course.summary, course.shortDescription),

    subjectName: text(course.subjectName, asRecord(course.subject).name),

    teacherName: text(course.teacherName, asRecord(course.teacher).fullName),

    coverImageUrl: text(course.coverImageUrl, course.imageUrl),
  }
}

/**
 * Course details by id. An enrollment row carries the student's status and
 * progress but not the course's own copy (description, subject, cover), so the
 * cards read those from the course itself and reuse them across screens.
 */
export function useCourseDetails(ids: (string | number | undefined)[]) {
  const wanted = [...new Set(ids.map((id) => String(id ?? "")).filter(Boolean))]

  const key = wanted.join(",")

  const [entries, setEntries] = useState<Map<string, CourseDetailsEntry>>(
    () => new Map(courseCache),
  )

  useEffect(() => {
    if (!key) return

    let active = true

    const missing = wanted.filter((id) => !courseCache.has(id))

    if (!missing.length) {
      setEntries(new Map(courseCache))

      return
    }

    Promise.all(
      missing.map((id) => {
        const existing = inFlight.get(id)

        if (existing) return existing

        const request = coursesApi

          .detail(id)

          .then((payload) => {
            const entry = toEntry(payload)

            if (entry) courseCache.set(id, entry)

            return entry
          })

          .catch(() => null)

          .finally(() => {
            inFlight.delete(id)
          })

        inFlight.set(id, request)

        return request
      }),
    ).then(() => {
      if (active) setEntries(new Map(courseCache))
    })

    return () => {
      active = false
    }

    // `key` already encodes the id list.

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return entries
}
