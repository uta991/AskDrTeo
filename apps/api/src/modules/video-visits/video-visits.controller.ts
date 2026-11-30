import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  StreamableFile,
  ForbiddenException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '@/common/decorators/current-user.decorator';
import { Public } from '@/common/decorators/public.decorator';
import { RequirePermission } from '@/common/decorators/require-permission.decorator';
import { ChatService } from '../chat/chat.service';
import { SendMessageDto } from '../chat/dto/chat.dto';
import {
  CancelVideoVisitDto,
  ConclusionDto,
  NewMedicationDto,
  RequestVideoVisitDto,
  ScheduleVideoVisitDto,
  VisitDayDto,
  VisitScheduleDto,
} from './dto/video-visit.dto';
import {
  VisitScheduleService,
  type DateException,
  type VisitSchedule,
} from './visit-schedule.service';
import { DiagnosesService } from './diagnoses.service';
import { VideoVisitsService } from './video-visits.service';
import {
  DAILY_CAPACITY,
  VISIT_PRICES,
  videoVisitsEnabled,
} from './video-visits.config';
import { RequestCurrency } from '@/common/decorators/request-currency.decorator';
import { formatMoney, type Currency } from '@/common/utils/currency.util';

/**
 * ვიდეო ვიზიტი — ერთჯერადი შეხვედრა ექიმთან.
 *
 * ჩატისგან სრულიად ცალკეა: ჩატი პაკეტში შედის, ვიდეო ვიზიტი კი
 * ცალკე იყიდება და დღეში შეზღუდული რაოდენობით ტარდება.
 */
@ApiTags('video-visits')
@Controller('video-visits')
export class VideoVisitsController {
  constructor(
    private readonly visits: VideoVisitsService,
    private readonly chat: ChatService,
  ) {}

  /**
   * სერვისი ჩართულია თუ არა.
   *
   * საიტიც და აპლიკაციაც ამას ეკითხებიან, სანამ ჯავშნის ღილაკს
   * დახატავდნენ — ერთი ცვლადი ორივეს მართავს.
   */
  @Get('config')
  @Public()
  @ApiOperation({ summary: 'ონლაინ ვიზიტი ხელმისაწვდომია თუ არა' })
  config() {
    return { enabled: videoVisitsEnabled() };
  }

  @Get('offer')
  @ApiOperation({ summary: 'ფასი, დღეების ტევადობა და მოქმედი უფლებები' })
  async offer(@CurrentUser('id') userId: string, @RequestCurrency() currency: Currency) {
    const [days, credits, pricing] = await Promise.all([
      this.visits.availability(),
      this.visits.credits(userId),
      this.visits.priceFor(userId),
    ]);

    const free = credits.filter((credit) => credit.coverPercent >= 100).length;

    // საჩვენებელი ფასი მომხმარებლის ვალუტაში; ფასდაკლების პროცენტი იგივეა
    const base = VISIT_PRICES[currency];
    const amountMinor = Math.round((base * (100 - pricing.coverPercent)) / 100);

    return {
      currency,
      /** ჩვეულებრივი ფასი */
      basePrice: formatMoney(base, currency),
      baseAmountMinor: base,
      /** რა დახვდება მშობელს ახლა — ფასდაკლება უკვე გათვალისწინებულია */
      amountMinor,
      price: formatMoney(amountMinor, currency),
      /** რამდენი პროცენტი ეფარება მოქმედი უფლებით */
      coverPercent: pricing.coverPercent,
      dailyCapacity: DAILY_CAPACITY,
      days,
      /** უფასო ვიზიტების ნაშთი — პრომო კოდიდან */
      freeCredits: free,
    };
  }

  /**
   * ჯავშანი უფასო უფლებით.
   *
   * ცალკე მისამართია და არა გადახდის ნაწილი: აქ ბანკი საერთოდ არ
   * მონაწილეობს და პასუხი მაშინვე ბრუნდება.
   */
  @Post('free')
  @ApiOperation({ summary: 'ჯავშანი უფასო უფლებით — პრომო კოდიდან' })
  bookFree(@Body() dto: RequestVideoVisitDto, @CurrentUser('id') userId: string) {
    return this.visits.bookWithCredit({
      parentId: userId,
      date: new Date(dto.date),
      childId: dto.childId,
      reason: dto.reason,
    });
  }

  @Get()
  @ApiOperation({ summary: 'ჩემი ვიდეო ჯავშნები' })
  mine(@CurrentUser('id') userId: string) {
    return this.visits.listForParent(userId);
  }

  @Post(':id/join')
  @ApiOperation({ summary: 'ჩართვა — მშობლის მხრიდან' })
  join(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') userId: string) {
    return this.visits.joinAsParent(id, userId);
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'ჯავშნის გაუქმება — ჯავშანი სრულად რჩება' })
  cancelMine(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') userId: string) {
    return this.visits.cancelByParent(id, userId);
  }

  @Post(':id/token')
  @ApiOperation({ summary: 'ტოკენის განახლება — ზარი შუაში არ უნდა გაწყდეს' })
  renewToken(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.visits.renewToken(id, user.id, user.role);
  }

  @Get('conclusions')
  @ApiOperation({ summary: 'ექიმის დასკვნები — თარიღების მიხედვით' })
  conclusions(@CurrentUser('id') userId: string) {
    return this.visits.conclusionsFor(userId);
  }

  @Get(':id/conclusion.pdf')
  @Header('Content-Type', 'application/pdf')
  @Header('Content-Disposition', 'inline; filename="askdrteo-conclusion.pdf"')
  @ApiOperation({ summary: 'დასკვნა PDF-ად' })
  async conclusionPdf(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const pdf = await this.visits.conclusionPdf(id, user.id, user.role);
    return new StreamableFile(pdf);
  }

  @Get(':id/presence')
  @ApiOperation({ summary: 'ვინ არის ოთახში ახლა' })
  presence(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.visits.presence(id, user.id, user.role);
  }

  /**
   * ვიზიტის ჩატი.
   *
   * ჩვეულებრივი ჩატისგან ცალკეა, რადგან ის პაკეტის ფუნქციაა; ვიდეო
   * ვიზიტი კი ცალკე გადახდილია და პაკეტზე არ უნდა იყოს დამოკიდებული.
   */
  @Get(':id/messages')
  async messages(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const conversationId = await this.visits.conversationFor(id, user.id, user.role);
    return this.chat.messages(conversationId, user.id, user.role);
  }

  @Post(':id/messages')
  async send(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const conversationId = await this.visits.conversationFor(id, user.id, user.role);
    return this.chat.send(conversationId, dto, user.id, user.role);
  }
}

@ApiTags('admin/video-visits')
@Controller('admin/video-visits')
export class AdminVideoVisitsController {
  constructor(
    private readonly visits: VideoVisitsService,
    private readonly chat: ChatService,
    private readonly diagnoses: DiagnosesService,
    private readonly scheduleRules: VisitScheduleService,
  ) {}

  /**
   * დიაგნოზის შეთავაზება პირველივე ასოებზე.
   *
   * ცნობარი თავად ივსება: ექიმის ერთხელ ჩაწერილი დიაგნოზი აქვე რჩება.
   */
  @Get('diagnoses')
  @RequirePermission('video_visit.view')
  @ApiOperation({ summary: 'დიაგნოზების შეთავაზება' })
  suggestDiagnoses(@Query('q') q = '') {
    return this.diagnoses.suggest(q);
  }

  /** დანიშნულების შეთავაზება — დოზები ბავშვის წონაზეა დათვლილი. */
  @Get('diagnoses/prescription')
  @RequirePermission('video_visit.view')
  @ApiOperation({ summary: 'რეკომენდებული მედიკამენტები და დოზები' })
  suggestPrescription(
    @Query('diagnosis') diagnosis: string,
    @Query('weightKg') weightKg: string,
    @Query('ageMonths') ageMonths: string,
  ) {
    return this.diagnoses.suggestPrescription(
      diagnosis ?? '',
      Number(weightKg),
      Number(ageMonths),
    );
  }

  /** ექიმის დამატებული პრეპარატი — დოზირებით, გადასამოწმებლად. */
  @Post('medications')
  @RequirePermission('video_visit.view')
  @ApiOperation({ summary: 'ახალი პრეპარატი ექიმის დოზირებით' })
  addMedication(@Body() dto: NewMedicationDto, @CurrentUser() user: AuthenticatedUser) {
    // პრეპარატს პერსონალი ამატებს; დოზირება ისედაც პედიატრის
    // დადასტურებას ელოდება, სანამ კალკულატორში გამოჩნდება
    if (user.role === UserRole.PARENT) {
      throw new ForbiddenException('ეს პერსონალის უფლებაა');
    }

    return this.diagnoses.addMedication({ ...dto, doctorId: user.id });
  }

  @Get()
  @RequirePermission('video_visit.view')
  @ApiOperation({ summary: 'დღის რიგი' })
  queue(@Query('date') date?: string) {
    return this.visits.queue(date);
  }

  /** განრიგი: რომელ დღეებში, რამდენი ჯავშანი და რა საათებში. */
  @Get('schedule-settings')
  @RequirePermission('video_visit.schedule')
  @ApiOperation({ summary: 'ვიდეო ვიზიტების განრიგი' })
  getScheduleSettings() {
    return this.scheduleRules.get();
  }

  @Put('schedule-settings')
  @RequirePermission('admin.manage')
  @ApiOperation({ summary: 'განრიგის შეცვლა — მხოლოდ ადმინი' })
  saveScheduleSettings(@Body() dto: VisitScheduleDto) {
    return this.scheduleRules.save(dto as unknown as VisitSchedule);
  }

  @Get('schedule-calendar')
  @RequirePermission('video_visit.schedule')
  @ApiOperation({ summary: 'თვის კალენდარი — წესები და დაჯავშნილი ადგილები' })
  scheduleCalendar(@Query('month') month?: string) {
    return this.visits.calendar(month);
  }

  @Put('schedule-settings/day')
  @RequirePermission('admin.manage')
  @ApiOperation({ summary: 'ერთი დღის წესი კალენდრიდან' })
  saveScheduleDay(@Body() dto: VisitDayDto) {
    return this.scheduleRules.setDay(dto as unknown as DateException);
  }

  @Delete('schedule-settings/day/:date')
  @RequirePermission('admin.manage')
  @ApiOperation({ summary: 'დღე კვირის დღის ჩვეულ წესს უბრუნდება' })
  clearScheduleDay(@Param('date') date: string) {
    return this.scheduleRules.clearDay(date);
  }

  @Patch(':id/schedule')
  @RequirePermission('video_visit.schedule')
  @ApiOperation({ summary: 'ზუსტი საათის დანიშვნა — მშობელს SMS მიდის' })
  schedule(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ScheduleVideoVisitDto) {
    return this.visits.schedule(id, dto);
  }

  /** შეხვედრას მხოლოდ Super Admin ატარებს — შემოწმება სერვისშია. */
  @Post(':id/join')
  @RequirePermission('video_visit.view')
  @ApiOperation({ summary: 'ჩართვა — ექიმის მხრიდან' })
  join(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.visits.joinAsStaff(id, user.id, user.role);
  }

  @Get(':id')
  @RequirePermission('video_visit.view')
  @ApiOperation({ summary: 'ვიზიტის დეტალები — ზარის ოთახისთვის' })
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.visits.detail(id);
  }

  @Get(':id/presence')
  @RequirePermission('video_visit.view')
  presence(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.visits.presence(id, user.id, user.role);
  }

  @Get(':id/messages')
  @RequirePermission('video_visit.view')
  async messages(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const conversationId = await this.visits.conversationFor(id, user.id, user.role);
    return this.chat.messages(conversationId, user.id, user.role);
  }

  @Post(':id/messages')
  @RequirePermission('video_visit.view')
  async send(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const conversationId = await this.visits.conversationFor(id, user.id, user.role);
    return this.chat.send(conversationId, dto, user.id, user.role);
  }

  /**
   * დასკვნა — ზარის დროსაც და მის შემდეგაც.
   *
   * წერა პერსონალის უფლებაა: ადმინიც და ოპერატორიც ნიშნავენ
   * დანიშნულებას. ვიდეო ზარში ჩართვა კი მხოლოდ ექიმს შეუძლია.
   */
  @Patch(':id/conclusion')
  @RequirePermission('video_visit.view')
  @ApiOperation({ summary: 'დიაგნოზი და დანიშნულება' })
  conclusion(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConclusionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.visits.saveConclusion(id, dto, user.role);
  }

  @Get(':id/conclusion.pdf')
  @RequirePermission('video_visit.view')
  @Header('Content-Type', 'application/pdf')
  @Header('Content-Disposition', 'inline; filename="askdrteo-conclusion.pdf"')
  async conclusionPdf(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const pdf = await this.visits.conclusionPdf(id, user.id, user.role);
    return new StreamableFile(pdf);
  }

  @Patch(':id/cancel')
  @RequirePermission('video_visit.schedule')
  @ApiOperation({ summary: 'ვიზიტის გაუქმება — მშობელს SMS მიდის' })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelVideoVisitDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.visits.cancel(id, dto, user.role);
  }

  @Patch(':id/finish')
  @RequirePermission('video_visit.schedule')
  finish(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.visits.finish(id, user.role);
  }
}
