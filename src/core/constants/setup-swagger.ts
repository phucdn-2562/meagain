import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setupSwagger(app: INestApplication): void {
  const configService = app.get<ConfigService>(ConfigService);
  const appName = configService.getOrThrow<string>('app.name', { infer: true });
  const appUrl = configService.getOrThrow<string>('app.url', { infer: true });
  const appRemoteUrl = configService.getOrThrow<string>('app.remoteUrl', {
    infer: true,
  });

  const documentBuilder = new DocumentBuilder()
    .setTitle(appName)
    .setDescription(appName)
    .setVersion(process.env.API_VERSION || '1.0')
    .addBearerAuth()
    .addServer(appUrl, 'Development');

  if (appRemoteUrl) {
    documentBuilder.addServer(appRemoteUrl, 'Remote testing');
  }

  if (process.env.API_VERSION) {
    documentBuilder.setVersion(process.env.API_VERSION);
  }

  const document = SwaggerModule.createDocument(app, documentBuilder.build(), {
    deepScanRoutes: true,
  });

  SwaggerModule.setup('docs', app, document, {
    customSiteTitle: appName + ' Documentations',
    swaggerOptions: {
      explore: true,
      deepLinking: true,
      persistAuthorization: true,
    },
  });
}
