import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { ProductsModule } from './products/products.module';
import { InventoryModule } from './inventory/inventory.module';
import { SalesModule } from './sales/sales.module';
import { CashRegisterModule } from './cash-register/cash-register.module';
import { ReportsModule } from './reports/reports.module';
import { HealthController } from './health/health.controller';
import { LabelsModule } from './labels/labels.module';
import { ReferenceDataModule } from './reference-data/reference-data.module';
import { ReceiptsController } from './receipts/receipts.controller';
import { ReceiptsService } from './receipts/receipts.service';
import { ReceiptsModule } from './receipts/receipts.module';
import { PrintingService } from './printing/printing.service';
import { PrintingModule } from './printing/printing.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }), // hace que .env esté disponible en todo el proyecto

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('DATABASE_HOST'),
        port: config.get('DATABASE_PORT'),
        username: config.get('DATABASE_USER'),
        password: config.get('DATABASE_PASSWORD'),
        database: config.get('DATABASE_NAME'),
        autoLoadEntities: true, // detecta automáticamente tus @Entity
        synchronize: false // ⚠️ solo para desarrollo, ver nota abajo
      }),
    }),

    AuthModule,
    ProductsModule,
    InventoryModule,
    SalesModule,
    CashRegisterModule,
    ReportsModule,
    LabelsModule,
    ReferenceDataModule,
    ReceiptsModule,
    PrintingModule,
  ],
  controllers: [AppController, ReceiptsController],
  providers: [AppService, ReceiptsService, PrintingService],
})
export class AppModule {}