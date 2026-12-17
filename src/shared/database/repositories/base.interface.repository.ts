import { AggregateOptions, AnyBulkWriteOperation, QueryFilter, PipelineStage, QueryOptions } from 'mongoose';
import { BaseSchema } from '../base.schema';

export interface BaseRepositoryInterface<T extends BaseSchema> {
  create(dto: T | any): Promise<T>;

  findOneById(id: string, options?: QueryOptions<T>): Promise<T>;

  findOneByCondition(condition?: QueryFilter<T>, options?: QueryOptions<T>): Promise<T>;

  findAll(condition?: QueryFilter<T>, options?: QueryOptions<T>): Promise<Array<T>>;

  findByIdAndUpdate(id: string, dto?: Partial<T> | any, options?: QueryOptions<T>): Promise<T>;

  findOneAndUpdate(condition?: QueryFilter<T>, dto?: Partial<T> | any, options?: QueryOptions<T>): Promise<T>;

  countDocuments(condition?: QueryFilter<T>): Promise<number>;

  update(id: string, dto: Partial<T> | any, options?: QueryOptions<T>): Promise<T>;

  softDelete(id: string): Promise<boolean>;

  permanentlyDelete(id: string): Promise<boolean>;

  insertMany(items: T[]): Promise<T[]>;

  bulkWrite(items: T[], properties: Extract<keyof T, string>[], upsert?: boolean): Promise<any>;

  bulkDelete(conditions: Array<QueryFilter<T>>): Promise<any>;

  updateMany(condition: QueryFilter<T>, dto: Partial<T> | any): Promise<any>;

  deleteMany(condition: QueryFilter<T>): Promise<any>;

  aggregate(pipeline: PipelineStage[], options?: AggregateOptions): Promise<any>;

  bulkWriteRaw(operations: AnyBulkWriteOperation<T>[]): Promise<any>;
}
