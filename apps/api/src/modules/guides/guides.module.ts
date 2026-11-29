import { Module } from '@nestjs/common';
import { AdminGuidesController, GuidesController } from './guides.controller';
import { AdminGuidesService } from './admin-guides.service';
import { GuidesService } from './guides.service';

@Module({
  controllers: [GuidesController, AdminGuidesController],
  providers: [GuidesService, AdminGuidesService],
})
export class GuidesModule {}
