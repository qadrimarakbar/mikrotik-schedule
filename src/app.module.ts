import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
// import { AppController } from './app.controller';
// import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { MikrotikService } from './mikrotik/mikrotik.service';
import { MikrotikController } from './mikrotik/mikrotik.controller';
// import { MikrotikSchedulerService } from './mikrotik/mikrotik.scheduler';
import { AuthMiddleware } from './common/auth.middleware';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MikrotikAdminEntity, MikrotikEntity } from './mikrotik/entity/mikrotik.entity';
import { HttpModule } from '@nestjs/axios';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: 'mysql',
      host: process.env.DB_HOST,
      port: +(process.env.DB_PORT || 3306),
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE,
      entities: [MikrotikEntity, MikrotikAdminEntity],
      synchronize: false,
    }),
    TypeOrmModule.forFeature([MikrotikEntity, MikrotikAdminEntity]),
    ScheduleModule.forRoot(),
    HttpModule
  ],
  controllers: [MikrotikController],
  providers: [
    MikrotikService,
    // MikrotikSchedulerService
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(AuthMiddleware)
      .forRoutes('mikrotik'); // middleware hanya untuk endpoint mikrotik
  }
}
