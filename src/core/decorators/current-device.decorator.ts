type PlatformKey = 'ios' | 'android';
import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';

/// Decorator to extract current device information from the request context
/// If want to get specific property of the device, pass the property name as argument, e.g. @CurrentDevice('deviceId')
export type CurrentDevicePayload = {
  _id: string;
  deviceType: PlatformKey;
  timezone: string;
  deviceId: string;
  createdAt: Date;
};

export const CurrentDevice = createParamDecorator((data: string, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest<Request>();
  const device = request['device']; // Assuming the device info is attached to the request object by a middleware or guard
  if (!device) throw new UnauthorizedException('Device information not found in request');

  return data ? device?.[data] : device;
});
