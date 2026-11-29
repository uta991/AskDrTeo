import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '@/common/decorators/current-user.decorator';
import { RequirePermission } from '@/common/decorators/require-permission.decorator';
import {
  ChecklistDto,
  CreateGuideDto,
  GuideCardDto,
  ReorderDto,
  ToggleChecklistDto,
  UpdateGuideCardDto,
  UpdateGuideDto,
  VaccinesDto,
} from './dto/guide.dto';
import { AdminGuidesService } from './admin-guides.service';
import { GuidesService } from './guides.service';

/**
 * გზამკვლევები — მშობლის მხარე.
 *
 * წვდომას სერვისი წყვეტს და არა დეკორატორი: ფასიანი guide პაკეტით
 * არ იხსნება, ცალკე ყიდვას ითხოვს — ეს guide-ის თვისებაა.
 */
@ApiTags('guides')
@Controller('guides')
export class GuidesController {
  constructor(private readonly guides: GuidesService) {}

  @Get()
  @ApiOperation({ summary: 'გამოქვეყნებული გზამკვლევების სია' })
  list(@CurrentUser('id') userId: string) {
    return this.guides.list(userId);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'ერთი გზამკვლევი — ჩეკლისტის მონიშვნებით' })
  findOne(@Param('slug') slug: string, @CurrentUser() user: AuthenticatedUser) {
    return this.guides.findOne(slug, user.id, user.role);
  }

  @Patch(':slug/checklist')
  @ApiOperation({ summary: 'ჩეკლისტის პუნქტის მონიშვნა' })
  toggle(
    @Param('slug') slug: string,
    @Body() dto: ToggleChecklistDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.guides.toggle(slug, dto.itemKey, dto.done, user.id, user.role);
  }

  @Delete(':slug/checklist')
  @ApiOperation({ summary: 'ჩეკლისტის ყველა მონიშვნის მოხსნა' })
  resetChecklist(@Param('slug') slug: string, @CurrentUser() user: AuthenticatedUser) {
    return this.guides.resetChecklist(slug, user.id, user.role);
  }
}

/** გზამკვლევების მართვა — ტექსტი, ბარათები, ფასი, ჩეკლისტი. */
@ApiTags('admin/guides')
@Controller('admin/guides')
@RequirePermission('admin.manage')
export class AdminGuidesController {
  constructor(private readonly guides: AdminGuidesService) {}

  @Get()
  list() {
    return this.guides.list();
  }

  @Post()
  create(@Body() dto: CreateGuideDto, @CurrentUser('id') actorId: string) {
    return this.guides.create(dto, actorId);
  }

  @Put('order')
  @ApiOperation({ summary: 'guide-ების თანმიმდევრობა' })
  reorder(@Body() dto: ReorderDto) {
    return this.guides.reorderGuides(dto.ids);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.guides.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateGuideDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.guides.update(id, dto, actorId);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') actorId: string) {
    return this.guides.remove(id, actorId);
  }

  @Post(':id/cards')
  addCard(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: GuideCardDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.guides.addCard(id, dto, actorId);
  }

  @Put(':id/cards/order')
  reorderCards(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReorderDto) {
    return this.guides.reorderCards(id, dto.ids);
  }

  @Patch('cards/:cardId')
  updateCard(
    @Param('cardId', ParseUUIDPipe) cardId: string,
    @Body() dto: UpdateGuideCardDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.guides.updateCard(cardId, dto, actorId);
  }

  @Delete('cards/:cardId')
  removeCard(@Param('cardId', ParseUUIDPipe) cardId: string, @CurrentUser('id') actorId: string) {
    return this.guides.removeCard(cardId, actorId);
  }

  @Put(':id/checklist')
  setChecklist(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChecklistDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.guides.setChecklist(id, dto, actorId);
  }

  @Put(':id/vaccines')
  setVaccines(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VaccinesDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.guides.setVaccines(id, dto, actorId);
  }
}
