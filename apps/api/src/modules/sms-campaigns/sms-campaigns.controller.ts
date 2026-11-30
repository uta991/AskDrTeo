import { Body, Controller, Get, Header, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermission } from '@/common/decorators/require-permission.decorator';
import { CampaignDto, ContactsQueryDto } from './dto/audience.dto';
import { SmsCampaignsService } from './sms-campaigns.service';

/** საკონტაქტო ბაზა და მასობრივი SMS — მხოლოდ ადმინისთვის. */
@ApiTags('admin/contacts')
@Controller('admin')
@RequirePermission('admin.manage')
export class SmsCampaignsController {
  constructor(private readonly campaigns: SmsCampaignsService) {}

  @Get('contacts')
  @ApiOperation({ summary: 'მშობლების საკონტაქტო სია ფილტრით' })
  contacts(@Query() query: ContactsQueryDto) {
    return this.campaigns.contacts(query);
  }

  @Get('contacts/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="askdrteo-contacts.csv"')
  @ApiOperation({ summary: 'საკონტაქტო სია CSV-ად (Excel)' })
  export(@Query() query: ContactsQueryDto) {
    return this.campaigns.contactsCsv(query);
  }

  @Post('sms-campaigns/preview')
  @ApiOperation({ summary: 'რამდენს მიუვა და რამდენი SMS დაიხარჯება' })
  preview(@Body() dto: CampaignDto) {
    return this.campaigns.preview(dto.body, dto.audience);
  }

  @Post('sms-campaigns')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @ApiOperation({ summary: 'მასობრივი SMS — მხოლოდ თანხმობის მქონე მშობლებს' })
  start(@Body() dto: CampaignDto, @CurrentUser('id') actorId: string) {
    return this.campaigns.start(dto.body, dto.audience, actorId);
  }

  @Get('sms-campaigns')
  @ApiOperation({ summary: 'გაგზავნების ისტორია' })
  list() {
    return this.campaigns.list();
  }
}
