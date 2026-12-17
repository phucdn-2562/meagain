import { registerDecorator, ValidationArguments, ValidationOptions } from 'class-validator';

export function IsUtf8ByteLength(min: number, max: number, validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isUtf8ByteLength',
      target: object.constructor,
      propertyName: propertyName,
      constraints: [min, max],
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          if (typeof value !== 'string') return false;

          const [min, max] = args.constraints;
          const byteLength = Buffer.byteLength(value, 'utf8');

          return byteLength >= min && byteLength <= max;
        },

        defaultMessage(args: ValidationArguments) {
          const [min, max] = args.constraints;

          return `${args.property} must be between ${min} and ${max} bytes (UTF-8)`;
        },
      },
    });
  };
}
