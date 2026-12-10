import { Module } from '@nestjs/common';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { AuthModule } from '../auth/auth.module';
import { AlbunsController } from './albuns.controller';
import { AlbunsService } from './albuns.service';

@Module({
  imports: [AuthModule],
  controllers: [AlbunsController],
  providers: [AlbunsService, AdminAuthGuard],
})
export class AlbunsModule {}
