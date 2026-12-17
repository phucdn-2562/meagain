import { QueryOptions, UpdateQuery } from 'mongoose';

export interface Write<T> {
  create(item: T | any): Promise<T>;

  update(id: string, item: Partial<T>): Promise<T>;

  remove(id: string): Promise<boolean>;
}

export interface Read<T> {
  findAll(filter?: object, options?: object): Promise<any>;

  findOne(id: string): Promise<T>;

  findOneByCondition(filter: Partial<T>): Promise<T>;

  findOneById(id: string, option?: QueryOptions);
}

export interface BaseServiceInterface<T> extends Write<T>, Read<T> {
  findByIdAndUpdate(id: string, update: UpdateQuery<T>, options: QueryOptions);
  countDocuments(condition?: any): Promise<number>;
}
