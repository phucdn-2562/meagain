/**
 * Pagination response builder utility
 * Reusable across all services
 */

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  isAllCompleted?: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export class PaginationHelper {
  /**
   * Build a paginated response with metadata
   * @param data - array of items
   * @param total - total count of items
   * @param page - current page number
   * @param limit - items per page
   * @returns PaginatedResponse with calculated metadata
   */
  static buildResponse<T>(data: T[], total: number, page: number, limit: number): PaginatedResponse<T> {
    const totalPages = Math.ceil(total / limit);

    const meta: any = {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    };

    return {
      data,
      meta,
    };
  }

  /**
   * Build an empty paginated response
   * @param page - current page number
   * @param limit - items per page
   * @returns Empty PaginatedResponse
   */
  static buildEmptyResponse<T>(page: number, limit: number): PaginatedResponse<T> {
    return this.buildResponse<T>([], 0, page, limit);
  }
}
