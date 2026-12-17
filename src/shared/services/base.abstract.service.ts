import { BaseRepositoryInterface } from '@shared/database/repositories/base.interface.repository';
import {
  AggregateOptions,
  AnyBulkWriteOperation,
  QueryFilter,
  PipelineStage,
  QueryOptions,
  UpdateQuery,
} from 'mongoose';
import { BaseServiceInterface } from './base.interface.service';
import { BaseSchema } from '../database/base.schema';

export abstract class BaseServiceAbstract<T extends BaseSchema> implements BaseServiceInterface<T> {
  constructor(private readonly baseRepository: BaseRepositoryInterface<T>) {}

  async create(create_dto: T | any): Promise<T> {
    return await this.baseRepository.create(create_dto);
  }

  async insertMany(items: T[]): Promise<T[]> {
    return await this.baseRepository.insertMany(items);
  }

  async findAll(filter?: QueryFilter<T>, options?: QueryOptions<T>): Promise<any> {
    return await this.baseRepository.findAll(filter, options);
  }

  async findOne(id: string) {
    return await this.baseRepository.findOneById(id);
  }

  async findOneByCondition(filter: Partial<T>, option?: QueryOptions<T>) {
    return await this.baseRepository.findOneByCondition(filter, option);
  }

  async update(id: string, update_dto: Partial<T>) {
    return await this.baseRepository.update(id, update_dto);
  }

  async remove(id: string) {
    return await this.baseRepository.softDelete(id);
  }

  async findOneById(id: string, option: QueryOptions = { lean: true }) {
    return await this.baseRepository.findOneById(id, option);
  }

  async findByIdAndUpdate(id: string, update: UpdateQuery<T>, options: QueryOptions = { lean: true }) {
    return await this.baseRepository.findByIdAndUpdate(id, update, options);
  }

  async findOneAndUpdate(condition: QueryFilter<T>, update: UpdateQuery<T>, options: QueryOptions = { lean: true }) {
    return await this.baseRepository.findOneAndUpdate(condition, update, options);
  }

  async aggregate(pipeline: PipelineStage[], options?: AggregateOptions) {
    return await this.baseRepository.aggregate(pipeline, options);
  }

  async bulkWrite(items: T[], properties: Extract<keyof T, string>[], upsert?: boolean) {
    return await this.baseRepository.bulkWrite(items, properties, upsert);
  }

  async bulkWriteRaw(operations: AnyBulkWriteOperation<T>[]) {
    return await this.baseRepository.bulkWriteRaw(operations);
  }

  async updateMany(filter: QueryFilter<T>, update: any) {
    return await this.baseRepository.updateMany(filter, update);
  }

  async countDocuments(condition?: QueryFilter<T>): Promise<number> {
    return await this.baseRepository.countDocuments(condition);
  }
}
