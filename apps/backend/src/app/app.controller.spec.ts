import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { JwtAuthGuard } from '@nest-app/auth';
import { RolesGuard } from '@nest-app/auth';

describe('AppController (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (ctx) => {
          const req = ctx.switchToHttp().getRequest();
          req.user = req.headers['x-mock-user']
            ? JSON.parse(req.headers['x-mock-user'])
            : null;
          return !!req.user;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({
        canActivate: () => true, // no role enforcement needed for these tests
      })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET / should return health check', async () => {
    const res = await request(app.getHttpServer()).get('/');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('OK');
    expect(res.body).toHaveProperty('uptime');
  });

  it('GET /public should return public endpoint', async () => {
    const res = await request(app.getHttpServer()).get('/public');
    expect(res.status).toBe(200);
    expect(res.body.data.message).toBe('This is a public endpoint');
  });

  it('GET /protected should reject without user', async () => {
    const res = await request(app.getHttpServer()).get('/protected');
    expect(res.status).toBe(403);
  });
});
