import { installHttpLogging } from './observability/http-logging';
import { BadRequestException, RequestMethod, ValidationError, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setupSwagger } from './core/constants/setup-swagger';
import { flattenValidationIssues } from './messages/validation-issues.util';
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  installHttpLogging(app);
  const config = app.get(ConfigService);
  app.enableCors();
  app.setGlobalPrefix(config.get<string>('app.apiPrefix', 'api'), {
    exclude: [
      { path: 'metrics', method: RequestMethod.GET },
      { path: 'health', method: RequestMethod.GET },
    ],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: (errors: ValidationError[]) => {
        const issues = flattenValidationIssues(errors);

        return new BadRequestException({ message: issues.map((issue) => issue.message), validationIssues: issues });
      },
    }),
  );
  setupSwagger(app);
  await app.listen(config.get<number>('app.port', 3000));
}

void bootstrap();
