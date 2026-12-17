import { Types } from 'mongoose';

export const isValidObjectId = (id: string): boolean => {
  return Types.ObjectId.isValid(id) && new Types.ObjectId(id).toString() === id;
};

export const toObjectId = (id: string): Types.ObjectId => new Types.ObjectId(id);

export const toObjectIds = (ids: string[]): Types.ObjectId[] => ids.map(toObjectId);
