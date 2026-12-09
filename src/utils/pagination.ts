/**
 * One page size for every paginated list in the dashboard, so the pager and
 * the API paging always agree (the API caps `pageSize`, so this stays small).
 */
export const LIST_PAGE_SIZE = 12

export interface ApiPaging {
  page: number

  totalPages: number

  totalCount: number
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {}
}

/** Reads the API's own paging block (`page`, `totalPages`, `totalCount`). */
export function readApiPaging(data: unknown): ApiPaging | null {
  const root = asRecord(data)

  const nested = asRecord(root.data)

  const candidates = [root, asRecord(root.pagination), nested, asRecord(nested.pagination)]

  for (const candidate of candidates) {
    const totalPages = Number(candidate.totalPages ?? candidate.pageCount)

    const page = Number(candidate.page ?? 1)

    const totalCount = Number(candidate.totalCount ?? candidate.totalItems)

    if (Number.isFinite(totalPages) && totalPages > 0) {
      return {
        page: Number.isFinite(page) && page > 0 ? page : 1,

        totalPages: Math.max(1, Math.floor(totalPages)),

        totalCount: Number.isFinite(totalCount) ? totalCount : 0,
      }
    }
  }

  return null
}

function rowsFrom(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) {
    return data.filter(
      (row): row is Record<string, unknown> =>
        typeof row === "object" && row !== null,
    )
  }

  const root = asRecord(data)

  for (const candidate of [root, asRecord(root.data)]) {
    for (const key of ["items", "records", "data"]) {
      const value = candidate[key]

      if (Array.isArray(value)) {
        return value.filter(
          (row): row is Record<string, unknown> =>
            typeof row === "object" && row !== null,
        )
      }
    }
  }

  return []
}

/**
 * Walks the API's own paging with `LIST_PAGE_SIZE`, so a screen that needs the
 * whole set gets every row instead of whatever the first request returned.
 */
export async function fetchAllPages(
  load: (query: { page: number; pageSize: number }) => Promise<unknown>,

  query: Record<string, unknown> = {},

  rows: (data: unknown) => Record<string, unknown>[] = rowsFrom,
): Promise<Record<string, unknown>[]> {
  const firstPage = await load({ ...query, page: 1, pageSize: LIST_PAGE_SIZE })

  const paging = readApiPaging(firstPage)

  const totalPages = paging?.totalPages ?? 1

  if (totalPages <= 1) return rows(firstPage)

  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      load({ ...query, page: index + 2, pageSize: LIST_PAGE_SIZE }),
    ),
  )

  return [firstPage, ...rest].flatMap(rows)
}
