export interface ListResponse<T> {
  data: T[];
  meta: {
    [x: string]: any;
    totalCount: number;
  };
}
