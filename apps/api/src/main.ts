import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from 'nestjs-pino';
import helmet from 'helmet';
import { readFileSync, existsSync } from 'fs';
import { resolve, join } from 'path';

function getHttpsOptions() {
  // If the API URL is explicitly configured for HTTP, do not run in HTTPS mode
  if (process.env.NEXT_PUBLIC_API_URL?.startsWith('http://')) {
    return undefined;
  }

  const keyPath = process.env.HTTPS_KEY_FILE;
  const certPath = process.env.HTTPS_CERT_FILE;

  if (!keyPath || !certPath) {
    return undefined;
  }

  // Resolve absolute or relative path
  let resolvedKeyPath = resolve(keyPath);
  let resolvedCertPath = resolve(certPath);

  // If the path is not found relative to apps/api, try from the monorepo root (two levels up)
  if (!existsSync(resolvedKeyPath) || !existsSync(resolvedCertPath)) {
    const rootKeyPath = resolve(join(process.cwd(), '../../', keyPath));
    const rootCertPath = resolve(join(process.cwd(), '../../', certPath));

    if (existsSync(rootKeyPath) && existsSync(rootCertPath)) {
      resolvedKeyPath = rootKeyPath;
      resolvedCertPath = rootCertPath;
    } else {
      console.warn(
        `SSL Certificates not found at:\n` +
          `  - ${resolve(keyPath)}\n` +
          `  - ${rootKeyPath}\n` +
          `Falling back to HTTP mode.`,
      );
      return undefined;
    }
  }

  try {
    return {
      key: readFileSync(resolvedKeyPath),
      cert: readFileSync(resolvedCertPath),
    };
  } catch (error) {
    console.error(
      'Error reading SSL certificates, falling back to HTTP:',
      error,
    );
    return undefined;
  }
}

async function bootstrap() {
  const httpsOptions = getHttpsOptions();
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    ...(httpsOptions ? { httpsOptions } : {}),
  });
  app.useLogger(app.get(Logger));
  app.use(helmet());
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean | string) => void,
    ) => {
      // Dynamically mirror the request origin to allow credentials-mode fetches from local LAN IPs
      callback(null, origin || '*');
    },
    credentials: true,
  });
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
void bootstrap();
