# Feature Plan: Phase 5 (Google OAuth Integration)

> [!NOTE]
> This plan has been generated through detailed analysis of the Vault authentication modules, NestJS architectures, and Next.js page models. It is optimized for one-pass execution success, implementing the Google OAuth workflow.

---

## 📋 Feature Overview & Business Value

Currently, the Vault platform relies solely on email and password credentials for user authentication. To provide a seamless, modern, and friction-free user experience, we will implement **Google OAuth Integration** as **Phase 5** of the platform's lifecycle.

This feature adds a secondary authentication channel:
1. **Quick Onboarding**: Visitors can sign up or log in with a single click, boosting event registration and checkout conversion rates.
2. **Verified Identity**: Google accounts are pre-verified, reducing email spoofing and potential validation abuse.
3. **Sleek Integration**: Utilizes NestJS Passport strategies paired with a Next.js App Router callback handler to secure authentication sessions.

---

## 🏗️ Architectural Design & Scope

### Feature Type
New Authentication Capability (OAuth integration)

### Complexity
Medium

### Systems Affected
- **Config & Env Modules**: Load Google client identifiers and secrets.
- **Backend API (`apps/api`)**: `AuthModule` boundaries, Google strategy hooks, callback controller endpoints.
- **Frontend Client (`apps/web`)**: Login view components, callback routes, and Zustand session managers.

### Dependencies
- `@nestjs/passport@^11.0.1` & `passport@^0.7.0` for NestJS authentication wrappers.
- `passport-google-oauth20@^2.0.0` for the passport Strategy.
- `@types/passport-google-oauth20@^2.0.16` for typescript type definitions.

---

## 📖 Context References

### Mandatory Codebase Files to Read
- [apps/api/src/auth/auth.service.ts](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/apps/api/src/auth/auth.service.ts) - Existing JWT signing and user query logic.
- [apps/api/src/auth/auth.controller.ts](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/apps/api/src/auth/auth.controller.ts) - Standard response envelopes and cookie setup logic.
- [apps/api/src/config/env.config.ts](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/apps/api/src/config/env.config.ts) - Environment validation schemas.
- [apps/api/test/workflows.e2e-spec.ts](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/apps/api/test/workflows.e2e-spec.ts) - Standard E2E testing flows and test user assertions.

### Files to Modify
- `apps/api/package.json` - Inject Passport OAuth packages.
- `apps/api/src/config/env.config.ts` - Add OAuth client environment keys.
- `apps/api/src/auth/auth.module.ts` - Register Passport OAuth strategies.
- `apps/api/src/auth/auth.service.ts` - Implement Google user validation and upsert logic.
- `apps/api/src/auth/auth.controller.ts` - Implement Google login trigger and callback redirect controllers.
- `apps/web/src/store/booking-store.ts` (or auth store if present) - Update Zustand to accept set-token actions from callbacks.

### New Files to Create
- `apps/api/src/auth/strategies/google.strategy.ts` - Passport Google Strategy implementation.
- `apps/web/src/app/login/callback/page.tsx` - App Router client callback landing route.
- `apps/api/test/google-oauth.e2e-spec.ts` - Dedicated NestJS Google OAuth API integration tests.
- `apps/web/e2e/google-oauth.spec.ts` - Playwright journey test mock simulating OAuth redirect completion.
- `scripts/validate-google-oauth.sh` - Verification script for OAuth validation gates.

---

## 🛠️ Step-by-Step Tasks

### Phase 1: Foundation & Configuration

#### Task 1.1: UPDATE `apps/api/package.json`
- **IMPLEMENT**: Add `passport`, `@nestjs/passport`, and `passport-google-oauth20` to dependencies:
```json
"dependencies": {
  ...
  "@nestjs/passport": "^11.0.1",
  "passport": "^0.7.0",
  "passport-google-oauth20": "^2.0.0"
},
"devDependencies": {
  ...
  "@types/passport-google-oauth20": "^2.0.16"
}
```
- **VALIDATION**: Run `npm install` from root directory to bind dependencies.

#### Task 1.2: UPDATE `apps/api/src/config/env.config.ts`
- **IMPLEMENT**: Add Joi validation assertions for Google secrets:
```typescript
export const envSchema = Joi.object({
  ...
  GOOGLE_CLIENT_ID: Joi.string().required(),
  GOOGLE_CLIENT_SECRET: Joi.string().required(),
});
```

#### Task 1.3: UPDATE `.env` in workspace root
- **IMPLEMENT**: Define placeholder values for OAuth environment variables:
```env
GOOGLE_CLIENT_ID="mock-google-client-id"
GOOGLE_CLIENT_SECRET="mock-google-client-secret"
```

---

### Phase 2: Backend Core Implementation

#### Task 2.1: CREATE `apps/api/src/auth/strategies/google.strategy.ts`
- **IMPLEMENT**: Implement the NestJS Passport Strategy:
```typescript
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback } from 'passport-google-oauth20';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: ConfigService) {
    super({
      clientID: config.get<string>('GOOGLE_CLIENT_ID') || 'mock-id',
      clientSecret: config.get<string>('GOOGLE_CLIENT_SECRET') || 'mock-secret',
      callbackURL: 'http://localhost:3000/auth/google/callback',
      scope: ['email', 'profile'],
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: VerifyCallback,
  ): Promise<any> {
    const { name, emails, photos } = profile;
    const user = {
      email: emails[0].value,
      firstName: name.givenName,
      lastName: name.familyName,
      picture: photos[0].value,
      accessToken,
    };
    done(null, user);
  }
}
```

#### Task 2.2: UPDATE `apps/api/src/auth/auth.service.ts`
- **IMPLEMENT**: Add a `validateGoogleUser` method that queries for a user by email, upserting them if they don't exist:
```typescript
async validateGoogleUser(profile: { email: string; firstName: string; lastName: string }) {
  const { email, firstName, lastName } = profile;
  let user = await this.prisma.user.findUnique({ where: { email } });

  if (!user) {
    // Register user with dummy password hash for social credentials
    const dummyPasswordHash = this.hashPassword(crypto.randomBytes(16).toString('hex'));
    user = await this.prisma.user.create({
      data: {
        email,
        passwordHash: dummyPasswordHash,
        name: `${firstName} ${lastName}`.trim(),
        role: 'BUYER',
        isVerified: true,
      },
    });
  }

  const secret = this.config.get<string>('JWT_SECRET') || 'fallback';
  const payload = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
  const accessToken = jwt.sign(payload, secret, { expiresIn: '1d' });

  return {
    accessToken,
    user: payload,
  };
}
```

#### Task 2.3: UPDATE `apps/api/src/auth/auth.controller.ts`
- **IMPLEMENT**: Expose `/auth/google` and `/auth/google/callback` endpoints, setting refresh cookies and performing redirection to Next.js client pages:
```typescript
import { AuthGuard } from '@nestjs/passport';

// Inside AuthController:

@Get('google')
@UseGuards(AuthGuard('google'))
async googleAuth() {
  // Initiates redirect to Google login consent page
}

@Get('google/callback')
@UseGuards(AuthGuard('google'))
async googleAuthRedirect(@Req() req: any, @Res() res: Response) {
  const result = await this.authService.validateGoogleUser(req.user);

  res.cookie('refreshToken', result.accessToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000,
  });

  // Redirect to Next.js callback page with access token parameter
  res.redirect(`http://localhost:3001/login/callback?token=${result.accessToken}`);
}
```

#### Task 2.4: UPDATE `apps/api/src/auth/auth.module.ts`
- **IMPLEMENT**: Declare and register the `GoogleStrategy` inside the Module definitions:
```typescript
import { GoogleStrategy } from './strategies/google.strategy';

@Module({
  imports: [PassportModule.register({ defaultStrategy: 'jwt' }), ...],
  controllers: [AuthController],
  providers: [AuthService, GoogleStrategy],
  exports: [AuthService],
})
export class AuthModule {}
```

---

### Phase 3: Frontend Integration & Callbacks

#### Task 3.1: CREATE `apps/web/src/app/login/callback/page.tsx`
- **IMPLEMENT**: Create client-side landing component to extract token parameters and initialize authentication state:
```typescript
"use client";

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function CallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const token = searchParams.get('token');
    if (token) {
      // 1. Save Token to Local Session & Zustand store
      localStorage.setItem('accessToken', token);
      
      // Update global Zustand auth stores if applicable
      // e.g., useBookingStore.getState().setSessionToken(token);

      // 2. Redirect to dashboard
      router.push('/dashboard');
    } else {
      router.push('/login');
    }
  }, [router, searchParams]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-100">
      <div className="text-center">
        <h2 className="text-xl font-semibold">Completing Social Authentication...</h2>
        <p className="mt-2 text-zinc-400">Please wait while we redirect you to your dashboard.</p>
      </div>
    </div>
  );
}

export default function LoginCallbackPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CallbackHandler />
    </Suspense>
  );
}
```

#### Task 3.2: UPDATE `apps/web/src/app/login/page.tsx`
- **IMPLEMENT**: Add premium "Sign in with Google" button component to login layouts utilizing HSL Hued background buttons, hover transitions, and standard Google SVG vectors:
```typescript
// Inside login screen layout components:
const handleGoogleLogin = () => {
  window.location.href = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/auth/google`;
};

return (
  // ... [render email inputs]
  <div className="relative my-4 flex items-center justify-center">
    <hr className="w-full border-zinc-800" />
    <span className="absolute bg-zinc-950 px-3 text-xs text-zinc-500 uppercase">Or continue with</span>
  </div>

  <button
    type="button"
    onClick={handleGoogleLogin}
    className="flex w-full items-center justify-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/50 py-2.5 text-sm font-medium text-zinc-200 transition-all hover:bg-zinc-900 hover:text-zinc-100"
  >
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
    Sign in with Google
  </button>
);
```

---

### Phase 4: Quality & Validation Gate

#### Task 4.1: CREATE `apps/api/test/google-oauth.e2e-spec.ts`
- **IMPLEMENT**: Create automated spec asserting backend redirection routes and callback logic:
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Google OAuth Integration API Specs (E2E)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should redirect user to google oauth consent page on GET /auth/google', async () => {
    const res = await request(app.getHttpServer())
      .get('/auth/google')
      .expect(302);

    expect(res.headers.location).toContain('accounts.google.com');
  });
});
```

#### Task 4.2: CREATE `apps/web/e2e/google-oauth.spec.ts`
- **IMPLEMENT**: Create Playwright spec verifying callback param parser and local storage validation:
```typescript
import { test, expect } from '@playwright/test';

test.describe('Google OAuth Client Callback Spec', () => {
  test('should parse URL access token, store it in local storage, and redirect to dashboard', async ({ page }) => {
    // Directly hit client callback endpoint with a mock token parameter
    const mockToken = 'mock_jwt_access_token';
    await page.goto(`/login/callback?token=${mockToken}`);

    // Verify browser completes redirect to dashboard page
    await page.waitForURL('/dashboard');

    // Confirm token saved to local storage
    const localToken = await page.evaluate(() => localStorage.getItem('accessToken'));
    expect(localToken).toBe(mockToken);
  });
});
```

#### Task 4.3: CREATE `scripts/validate-google-oauth.sh`
- **IMPLEMENT**: Create automated pipeline runner script for social auth flow validation:
```bash
#!/usr/bin/env bash
set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}====================================================${NC}"
echo -e "${GREEN}🎯  Vault Validation - Social Auth (Google OAuth)${NC}"
echo -e "${BLUE}====================================================${NC}"

echo -e "\n${YELLOW}🤖 1. Verifying TypeScript Type Compilation...${NC}"
npm run typecheck

echo -e "\n${YELLOW}✨ 2. Checking Style & Formatting Lints...${NC}"
npm run lint

echo -e "\n${YELLOW}🧪 3. Running Backend Google E2E Specs...${NC}"
npx jest apps/api/test/google-oauth.e2e-spec.ts

echo -e "\n${YELLOW}🎭 4. Running Client Callback Playwright Journey Specs...${NC}"
npx playwright test apps/web/e2e/google-oauth.spec.ts --config=apps/web/playwright.config.ts

echo -e "\n${BLUE}====================================================${NC}"
echo -e "${GREEN}✅ SUCCESS: Google OAuth Validation Gates successfully passed!${NC}"
echo -e "${BLUE}====================================================${NC}"
```
- **VALIDATION**: Make validation runner executable (`chmod +x scripts/validate-google-oauth.sh`).

---

## 🧪 Test & Manual Validation Checklist

### Automated Validation Commands
```bash
# Execute target social validation pipeline
./scripts/validate-google-oauth.sh
```

### Manual Validation Steps
1. Spin up workspace systems: `npm run dev`.
2. Inspect the login screen (`http://localhost:3001/login`). Confirm the "Sign in with Google" button renders beautiful brand aesthetics.
3. Click "Sign in with Google". Ensure the browser navigates to the backend API (`/auth/google`), which transparently redirects you to the Google Accounts OAuth consent screen.
4. Manually complete authentication. Assure redirect is intercepted by `/login/callback`, parses tokens correctly, commits parameters to Zustand/localStorage, and forwards the browser viewport to `/dashboard`.
